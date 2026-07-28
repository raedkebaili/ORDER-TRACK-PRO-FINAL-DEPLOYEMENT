// ═══════════════════════════════════════════════════════════════════════════
// OrderTrack Pro — Electron Main Process
// Shell natif Windows autour du serveur Next.js
// ═══════════════════════════════════════════════════════════════════════════
const { app, BrowserWindow, Menu, Tray, dialog, shell, globalShortcut, ipcMain } = require("electron");
const { spawn, execSync } = require("child_process");
const path = require("path");
const fs = require("fs");
const http = require("http");

// ── Configuration ───────────────────────────────────────────────────────
const APP_NAME = "OrderTrack Pro";
const SERVER_PORT = 3000;
const SERVER_URL = `http://localhost:${SERVER_PORT}`;
const HEALTH_URL = `${SERVER_URL}/api/health`;

// Chemins
const ROOT_DIR = path.resolve(__dirname, "..");
const ENV_FILE = path.join(ROOT_DIR, ".env");
const ICON_PATH = path.join(__dirname, "icon.ico");

// ── État global ─────────────────────────────────────────────────────────
let mainWindow = null;
let tray = null;
let serverProcess = null;
let isQuitting = false;
let serverReady = false;

// Single instance lock — empêche les doubles lancements
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

// ── Fonctions utilitaires ───────────────────────────────────────────────

/** Vérifie si le serveur Next.js répond */
function checkHealth() {
  return new Promise((resolve) => {
    const req = http.get(HEALTH_URL, { timeout: 3000 }, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => { req.destroy(); resolve(false); });
  });
}

/** Attend que le serveur soit prêt (max 60s) */
async function waitForServer(maxWaitMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    const ok = await checkHealth();
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

/** Tente de démarrer PostgreSQL si le service est arrêté */
function ensurePostgresRunning() {
  try {
    execSync(
      'powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-Service -Name \'postgresql*\' -ErrorAction SilentlyContinue | Where-Object Status -ne \'Running\' | Start-Service -ErrorAction SilentlyContinue"',
      { stdio: "ignore", timeout: 15000 }
    );
  } catch {
    // Best-effort — PostgreSQL peut être géré autrement
  }
}

/** Démarre le serveur Next.js en production */
function startNextServer() {
  if (serverProcess) return;

  // Construire le chemin vers npm/node
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";

  serverProcess = spawn(npmCmd, ["run", "start"], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(SERVER_PORT),
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
    shell: false,
  });

  serverProcess.stdout?.on("data", (data) => {
    const msg = data.toString().trim();
    if (msg) console.log("[Next.js]", msg);
  });

  serverProcess.stderr?.on("data", (data) => {
    const msg = data.toString().trim();
    if (msg) console.error("[Next.js]", msg);
  });

  serverProcess.on("exit", (code) => {
    console.log(`[Next.js] Process exited (code ${code})`);
    serverProcess = null;
    if (!isQuitting) {
      // Le serveur a planté — informer l'utilisateur
      dialog.showErrorBox(
        "OrderTrack Pro — Erreur serveur",
        "Le serveur a cessé de fonctionner.\nRedémarrez l'application."
      );
    }
  });
}

/** Arrête le serveur Next.js proprement */
function stopNextServer() {
  if (!serverProcess) return;
  try {
    if (process.platform === "win32") {
      // Sous Windows, kill l'arbre de processus complet
      execSync(`taskkill /pid ${serverProcess.pid} /T /F`, { stdio: "ignore" });
    } else {
      serverProcess.kill("SIGTERM");
    }
  } catch {
    // Ignore
  }
  serverProcess = null;
}

// ── Fenêtre principale ──────────────────────────────────────────────────

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: APP_NAME,
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Masquer la barre de menu par défaut
  mainWindow.setMenuBarVisibility(false);

  mainWindow.on("ready-to-show", () => {
    mainWindow.show();
    mainWindow.focus();
  });

  // Réduire au tray au lieu de fermer
  mainWindow.on("close", (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  // Ouvrir les liens externes dans le navigateur par défaut
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http")) shell.openExternal(url);
    return { action: "deny" };
  });
}

// ── Tray (zone de notification) ─────────────────────────────────────────

function createTray() {
  if (!fs.existsSync(ICON_PATH)) return;
  tray = new Tray(ICON_PATH);
  tray.setToolTip(APP_NAME);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Ouvrir OrderTrack Pro",
      click: () => {
        if (mainWindow) { mainWindow.show(); mainWindow.focus(); }
      },
    },
    {
      label: "Ouvrir dans le navigateur",
      click: () => shell.openExternal(SERVER_URL),
    },
    { type: "separator" },
    {
      label: "Quitter",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  tray.on("double-click", () => {
    if (mainWindow) { mainWindow.show(); mainWindow.focus(); }
  });
}

// ── Menu de l'application ───────────────────────────────────────────────

function createAppMenu() {
  const menuTemplate = [
    {
      label: "Fichier",
      submenu: [
        {
          label: "Nouvelle Commande",
          accelerator: "F2",
          click: () => sendShortcut("new-order"),
        },
        { type: "separator" },
        {
          label: "Quitter",
          accelerator: "Alt+F4",
          click: () => { isQuitting = true; app.quit(); },
        },
      ],
    },
    {
      label: "Navigation",
      submenu: [
        { label: "Tableau de bord", accelerator: "F6", click: () => sendShortcut("dashboard") },
        { label: "Commandes", accelerator: "F7", click: () => sendShortcut("orders") },
        { label: "Production", accelerator: "F8", click: () => sendShortcut("production") },
        { label: "Expédition", accelerator: "F9", click: () => sendShortcut("expedition") },
        { type: "separator" },
        { label: "Actualiser", accelerator: "F5", click: () => sendShortcut("refresh") },
        { label: "Recherche", accelerator: "F3", click: () => sendShortcut("search") },
      ],
    },
    {
      label: "Affichage",
      submenu: [
        { label: "Mode sombre", accelerator: "Ctrl+D", click: () => sendShortcut("toggle-dark") },
        { label: "Notifications", accelerator: "Ctrl+N", click: () => sendShortcut("notifications") },
        { type: "separator" },
        { label: "Zoom +", role: "zoomIn" },
        { label: "Zoom -", role: "zoomOut" },
        { label: "Zoom 100%", role: "resetZoom" },
        { type: "separator" },
        { label: "Plein écran", role: "togglefullscreen" },
      ],
    },
    {
      label: "Aide",
      submenu: [
        {
          label: `À propos de ${APP_NAME}`,
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: "info",
              title: `À propos de ${APP_NAME}`,
              message: APP_NAME,
              detail: `Version ${app.getVersion()}\nGestionnaire de Commandes\nKACEM GROUP\n\n© 2026 — Tous droits réservés`,
            });
          },
        },
        { type: "separator" },
        { label: "Outils développeur", role: "toggleDevTools", visible: false },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));
}

/** Envoie un raccourci vers le renderer */
function sendShortcut(action) {
  if (mainWindow && mainWindow.webContents) {
    mainWindow.webContents.send("shortcut", action);
  }
}

// ── IPC Handlers ────────────────────────────────────────────────────────

ipcMain.on("window:minimize", () => mainWindow?.minimize());
ipcMain.on("window:maximize", () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize();
  else mainWindow?.maximize();
});
ipcMain.on("window:close", () => mainWindow?.close());
ipcMain.on("notify", (_, { title, body }) => {
  if (Tray && tray) {
    tray.displayBalloon({ title, content: body, iconType: "info" });
  }
});

// ── Démarrage ───────────────────────────────────────────────────────────

app.on("second-instance", () => {
  // Un deuxième lancement a été tenté — montrer la fenêtre existante
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  // Splash / écran de chargement
  const splash = new BrowserWindow({
    width: 450,
    height: 320,
    frame: false,
    resizable: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    webPreferences: { contextIsolation: true },
  });
  splash.loadFile(path.join(__dirname, "splash.html"));
  splash.center();
  splash.show();

  console.log(`[${APP_NAME}] Démarrage...`);

  // 1. S'assurer que PostgreSQL tourne
  ensurePostgresRunning();

  // 2. Vérifier si le serveur tourne déjà (multi-instances)
  const alreadyRunning = await checkHealth();

  if (!alreadyRunning) {
    // 3. Démarrer le serveur Next.js
    startNextServer();
  }

  // 4. Attendre que le serveur soit prêt
  const ready = await waitForServer(60000);

  if (!ready) {
    splash.destroy();
    dialog.showErrorBox(
      "OrderTrack Pro — Erreur de démarrage",
      "Le serveur n'a pas pu démarrer dans le temps imparti.\n\nVérifiez :\n• Que PostgreSQL est installé et démarré\n• Que le port 3000 n'est pas déjà utilisé\n• Que l'installation est complète (lancez setup.bat)"
    );
    isQuitting = true;
    app.quit();
    return;
  }

  serverReady = true;

  // 5. Créer l'interface
  createAppMenu();
  createTray();
  createMainWindow();

  // 6. Charger l'application
  mainWindow.loadURL(SERVER_URL);
  splash.destroy();
});

app.on("activate", () => {
  if (!mainWindow) createMainWindow();
  else { mainWindow.show(); mainWindow.focus(); }
});

app.on("before-quit", () => {
  isQuitting = true;
});

app.on("will-quit", () => {
  stopNextServer();
  if (tray) tray.destroy();
});

app.on("window-all-closed", () => {
  // Ne pas quitter — le tray garde l'app active
  if (process.platform !== "darwin" && isQuitting) {
    app.quit();
  }
});

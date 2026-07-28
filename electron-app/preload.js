// ═══════════════════════════════════════════════════════════════════════════
// OrderTrack Pro — Preload Script (Context Bridge)
// Expose un API sécurisée au renderer via window.electronAPI
// ═══════════════════════════════════════════════════════════════════════════
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  platform: process.platform,
  isElectron: true,

  // Contrôles de fenêtre
  minimize: () => ipcRenderer.send("window:minimize"),
  maximize: () => ipcRenderer.send("window:maximize"),
  close: () => ipcRenderer.send("window:close"),

  // Notifications Windows natives
  notify: (title, body) => ipcRenderer.send("notify", { title, body }),

  // Raccourcis clavier envoyés depuis le menu Electron
  onShortcut: (callback) => {
    const handler = (_, action) => callback(action);
    ipcRenderer.on("shortcut", handler);
    return () => ipcRenderer.removeListener("shortcut", handler);
  },
});

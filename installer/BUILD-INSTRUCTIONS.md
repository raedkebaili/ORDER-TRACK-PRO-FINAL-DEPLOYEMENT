# 🏗️ Instructions de Build — OrderTrack Pro

## Prérequis sur la machine de BUILD (pas chez l'utilisateur final)

1. **Node.js 18+** — https://nodejs.org
2. **PostgreSQL 14+** — https://www.postgresql.org (pour les tests)
3. **Inno Setup 6+** — https://jrsoftware.org/isinfo.php (pour créer le Setup.exe)
4. **Electron** (optionnel) — seulement si vous voulez un `.exe` Electron autonome

## Étape 1 : Construire l'application Next.js

```powershell
cd C:\chemin\vers\ORDER-TRACK-FINAL-1

# Installer les dépendances
npm install

# Construire le build de production
npm run build
```

Vérifier que le dossier `.next` a été créé avec un fichier `BUILD_ID`.

## Étape 2 : Créer le Setup.exe avec Inno Setup

```powershell
# Depuis le dossier du projet
cd installer

# Compiler le Setup
"C:\Program Files (x86)\Inno Setup 6\ISCC.exe" ordertrack-setup.iss
```

Le fichier `OrderTrack-Pro-Setup-1.0.0.exe` sera créé dans le dossier `dist/`.

## Étape 3 : Distribuer

Copier `dist/OrderTrack-Pro-Setup-1.0.0.exe` sur une clé USB ou un partage réseau.

L'utilisateur final double-clique sur le Setup.exe.
Le script `setup.bat` intégré installe automatiquement Node.js + PostgreSQL si nécessaire.

## Architecture déployée

```
C:\Program Files\OrderTrack Pro\
├── .env                    ← Configuration locale
├── .next\                  ← Build Next.js pré-compilé
├── src\                    ← Code source
├── node_modules\           ← Installé par setup.bat
├── electron-app\           ← Shell Electron (optionnel)
├── setup.bat               ← Installation automatique
├── start-ordertrack.bat    ← Lanceur principal
└── backups\                ← Dossier de sauvegardes
```

## Mode réseau (multi-postes)

1. Installer OrderTrack Pro sur le **serveur** (poste principal)
2. Lancer `start-ordertrack.bat` sur le serveur
3. Sur les **postes clients**, ouvrir un navigateur à :
   ```
   http://IP-DU-SERVEUR:3000
   ```
4. Tous les utilisateurs partagent la même base PostgreSQL

## Démarrage automatique (service Windows)

Pour que le serveur démarre avec Windows, cochez l'option
"Lancer au démarrage de Windows" pendant l'installation.
Ou créez manuellement un raccourci de `start-ordertrack.bat`
dans le dossier `shell:startup`.

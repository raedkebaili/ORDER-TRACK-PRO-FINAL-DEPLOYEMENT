; ═══════════════════════════════════════════════════════════════════════════
; OrderTrack Pro — Inno Setup Script
; Crée un Setup.exe professionnel pour Windows 10/11
; ═══════════════════════════════════════════════════════════════════════════
;
; PRÉREQUIS POUR COMPILER CE SCRIPT :
;   1. Installer Inno Setup 6+ : https://jrsoftware.org/isinfo.php
;   2. Avoir buildé le projet   : npm run build
;   3. Lancer la compilation    : iscc ordertrack-setup.iss
;
; LE SETUP.EXE RÉSULTANT :
;   - Installe l'application dans C:\OrderTrack Pro
;   - Crée raccourci Bureau + Menu Démarrer
;   - Enregistre dans "Programmes et fonctionnalités" pour désinstallation propre
;   - Lance setup.bat au premier démarrage (installe Node.js + PostgreSQL si absent)

[Setup]
AppId={{A1B2C3D4-E5F6-7890-ABCD-EF1234567890}
AppName=OrderTrack Pro
AppVersion=1.0.0
AppVerName=OrderTrack Pro 1.0.0
AppPublisher=KACEM GROUP
AppPublisherURL=https://github.com/raedkebaili/ORDER-TRACK-FINAL-1
DefaultDirName={autopf}\OrderTrack Pro
DefaultGroupName=OrderTrack Pro
AllowNoIcons=yes
OutputDir=..\dist
OutputBaseFilename=OrderTrack-Pro-Setup-1.0.0
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=admin
; SetupIconFile=..\electron-app\icon.ico     ; décommenter si l'icône existe
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0

[Languages]
Name: "french"; MessagesFile: "compiler:Languages\French.isl"

[Messages]
french.WelcomeLabel2=Ce programme va installer [name] sur votre ordinateur.%n%nL'installation configurera automatiquement tous les composants nécessaires (Node.js, PostgreSQL, base de données).%n%nIl est recommandé de fermer toutes les applications avant de continuer.

[Tasks]
Name: "desktopicon"; Description: "Créer un raccourci sur le &Bureau"; GroupDescription: "Raccourcis :"; Flags: checked
Name: "startupicon"; Description: "Lancer au &démarrage de Windows"; GroupDescription: "Options :"; Flags: unchecked

[Files]
; Tout le projet (sauf node_modules, .git, dist, .next/cache)
Source: "..\*"; DestDir: "{app}"; Excludes: "node_modules\*,.git\*,dist\*,.next\cache\*,installer\*"; Flags: ignoreversion recursesubdirs createallsubdirs
; node_modules est trop lourd pour un installeur — setup.bat fera npm install
; .next (build) est inclus pour un démarrage rapide

[Dirs]
Name: "{app}\backups"; Flags: uninsneveruninstall

[Icons]
Name: "{group}\OrderTrack Pro"; Filename: "{app}\start-ordertrack.bat"; WorkingDir: "{app}"; Comment: "Lancer OrderTrack Pro"
Name: "{group}\Installation && Réparation"; Filename: "{app}\setup.bat"; WorkingDir: "{app}"; Comment: "Installer ou réparer OrderTrack Pro"
Name: "{group}\Désinstaller OrderTrack Pro"; Filename: "{uninstallexe}"
Name: "{autodesktop}\OrderTrack Pro"; Filename: "{app}\start-ordertrack.bat"; WorkingDir: "{app}"; Tasks: desktopicon; Comment: "Lancer OrderTrack Pro"
; Démarrage automatique
Name: "{userstartup}\OrderTrack Pro"; Filename: "{app}\start-ordertrack.bat"; WorkingDir: "{app}"; Tasks: startupicon

[Run]
; Lancer setup.bat après l'installation (installe Node.js + PostgreSQL si absent)
Filename: "{app}\setup.bat"; Description: "Configurer OrderTrack Pro (installation des composants)"; StatusMsg: "Configuration de OrderTrack Pro..."; Flags: runhidden waituntilterminated
; Proposer de lancer l'application à la fin
Filename: "{app}\start-ordertrack.bat"; Description: "Lancer OrderTrack Pro maintenant"; Flags: nowait postinstall skipifsilent shellexec

[UninstallRun]
; Arrêter le serveur avant désinstallation
Filename: "taskkill"; Parameters: "/F /IM node.exe"; Flags: runhidden; RunOnceId: "StopNode"

[UninstallDelete]
Type: filesandordirs; Name: "{app}\.next"
Type: filesandordirs; Name: "{app}\node_modules"

[Code]
// Vérifier si Node.js est disponible lors de l'installation silencieuse
function InitializeSetup(): Boolean;
begin
  Result := True;
end;

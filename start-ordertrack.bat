@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
title OrderTrack Pro

echo.
echo ============================================================
echo                    ORDERTRACK PRO
echo ============================================================
echo.

REM Si l'application repond deja, ouvrir simplement le navigateur.
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000/api/health' -TimeoutSec 2; if($r.StatusCode -eq 200){exit 0} } catch {}; exit 1" >nul 2>&1
if not errorlevel 1 (
    echo OrderTrack Pro est deja lance.
    start "" "http://localhost:3000"
    exit /b 0
)

where node >nul 2>&1
if errorlevel 1 (
    echo Installation incomplete. Lancement de setup.bat...
    call "%~dp0setup.bat"
    exit /b !errorlevel!
)

if not exist "node_modules" (
    echo Installation incomplete. Lancement de setup.bat...
    call "%~dp0setup.bat"
    exit /b !errorlevel!
)

if not exist ".next\BUILD_ID" (
    echo Build absent. Lancement de setup.bat...
    call "%~dp0setup.bat"
    exit /b !errorlevel!
)

REM Demarrer PostgreSQL si Windows l'avait arrete.
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue | Where-Object Status -ne 'Running' | Start-Service -ErrorAction SilentlyContinue" >nul 2>&1

REM Generer un JWT_SECRET aleatoire s'il n'a pas encore ete personnalise.
findstr /C:"change-this-to-a-random-secret" ".env" >nul 2>&1
if not errorlevel 1 (
    echo Generation d'une cle JWT securisee...
    for /f "delims=" %%S in ('node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"') do (
        powershell -NoProfile -ExecutionPolicy Bypass -Command "(Get-Content '.env') -replace 'change-this-to-a-random-secret-string-at-least-32-chars', '%%S' | Set-Content '.env'"
    )
    echo [OK] Cle JWT generee.
)

REM Determiner l'adresse IP du serveur pour l'affichage reseau.
set "LOCAL_IP="
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /C:"IPv4" ^| findstr /V "127.0.0.1"') do (
    if not defined LOCAL_IP for /f "tokens=1" %%B in ("%%A") do set "LOCAL_IP=%%B"
)

REM Ouvrir le navigateur des que le serveur repond (maximum environ 30 sec).
start "OrderTrack Browser" /min powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "$ok=$false;1..30|ForEach-Object{if(-not $ok){try{$r=Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000/api/health' -TimeoutSec 1;if($r.StatusCode -eq 200){Start-Process 'http://localhost:3000';$ok=$true}}catch{};if(-not $ok){Start-Sleep -Seconds 1}}}"

echo Demarrage du serveur...
echo L'application va s'ouvrir automatiquement dans votre navigateur.
echo.
echo ============================================================
echo   Adresse locale  : http://localhost:3000
if defined LOCAL_IP echo   Adresse reseau  : http://!LOCAL_IP!:3000
echo   Compte          : admin
echo   Mot de passe    : admin123
echo ============================================================
echo.
echo Les autres postes du reseau peuvent acceder a l'application
if defined LOCAL_IP echo en ouvrant : http://!LOCAL_IP!:3000
echo.
echo Ne fermez pas cette fenetre pendant l'utilisation.
echo Appuyez sur Ctrl+C pour arreter OrderTrack Pro.
echo.

REM Demarrer Next.js en mode production, ecoute sur toutes les interfaces (0.0.0.0)
call npx next start -H 0.0.0.0 -p 3000

if errorlevel 1 (
    echo.
    echo Le serveur n'a pas pu demarrer. Relancez setup.bat pour reparer l'installation.
    pause
)
exit /b %errorlevel%

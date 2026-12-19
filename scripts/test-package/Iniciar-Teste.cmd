@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"
tasklist /FI "IMAGENAME eq lucent.exe" /NH 2>nul | findstr /I /C:"lucent.exe" >nul
if not errorlevel 1 (
  echo Feche o Lucent atual pelo menu da bandeja antes de iniciar o teste.
  pause
  exit /b 1
)
set "LUCENT_TEST_PROFILE=%~dp0perfil-teste"
if not exist "%~dp0perfil-local.txt" goto profile_ready
set /p "LUCENT_TEST_PROFILE="<"%~dp0perfil-local.txt"
powershell.exe -NoProfile -NonInteractive -Command "$p=$env:LUCENT_TEST_PROFILE; if ([string]::IsNullOrWhiteSpace($p) -or $p.IndexOf([char]34) -ge 0 -or -not [IO.Path]::IsPathRooted($p) -or -not (Test-Path -LiteralPath (Join-Path $p 'Roaming\lucent\lucent.db') -PathType Leaf)) { exit 1 }"
if errorlevel 1 goto failure
:profile_ready
if not exist "%LUCENT_TEST_PROFILE%\Roaming\lucent" mkdir "%LUCENT_TEST_PROFILE%\Roaming\lucent"
if not exist "%LUCENT_TEST_PROFILE%\Roaming\lucent" goto failure
if not exist "%LUCENT_TEST_PROFILE%\Roaming\lucent\lucent.db" copy /Y "%~dp0perfil-inicial.db" "%LUCENT_TEST_PROFILE%\Roaming\lucent\lucent.db" >nul
if not exist "%LUCENT_TEST_PROFILE%\Roaming\lucent\lucent.db" goto failure
if not exist "%~dp0target\lucent.exe" goto failure
echo Lucent de teste: dados separados, inicio com Windows e atualizacao desativados.
start "" "%~dp0target\lucent.exe"
exit /b 0
:failure
echo Nao foi possivel preparar o perfil. Extraia todo o ZIP em uma pasta gravavel.
pause
exit /b 1

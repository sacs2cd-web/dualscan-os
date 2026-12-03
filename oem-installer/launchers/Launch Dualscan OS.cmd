@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "DUALSCAN_MEDIA=%~dp0"
set "DUALSCAN_ARCH=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "DUALSCAN_ARCH=%PROCESSOR_ARCHITEW6432%"
if /I "%DUALSCAN_ARCH%"=="AMD64" goto amd64
if /I "%DUALSCAN_ARCH%"=="ARM64" goto arm64
echo This edition requires Windows x64 or ARM64.
pause
exit /b 1

:amd64
set "DUALSCAN_ARCH=amd64"
goto launch

:arm64
set "DUALSCAN_ARCH=arm64"

:launch
set "DUALSCAN_RUNTIME=%DUALSCAN_MEDIA%runtime\dualscan-windows-%DUALSCAN_ARCH%.exe"
if not exist "%DUALSCAN_RUNTIME%" goto missing
cd /d "%SystemRoot%"
"%DUALSCAN_RUNTIME%" %*
set "DUALSCAN_EXIT=%ERRORLEVEL%"
if not "%DUALSCAN_EXIT%"=="0" pause
exit /b %DUALSCAN_EXIT%

:missing
echo Dualscan runtime is missing. Extract the entire DUALSCAN_OS folder and keep the launcher beside its runtime folder.
pause
exit /b 1

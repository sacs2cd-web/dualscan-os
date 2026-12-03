@echo off
setlocal
set "DUALSCAN_MEDIA=%~dp0"
set "DUALSCAN_ARCH=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "DUALSCAN_ARCH=%PROCESSOR_ARCHITEW6432%"
if /I "%DUALSCAN_ARCH%"=="AMD64" goto launch
if /I "%DUALSCAN_ARCH%"=="ARM64" goto launch
echo This edition requires Windows x64 or ARM64.
pause
exit /b 1

:launch
cd /d "%SystemRoot%"
"%DUALSCAN_MEDIA%runtime\dualscan-windows-%DUALSCAN_ARCH%.exe" %*
set "DUALSCAN_EXIT=%ERRORLEVEL%"
if not "%DUALSCAN_EXIT%"=="0" pause
exit /b %DUALSCAN_EXIT%

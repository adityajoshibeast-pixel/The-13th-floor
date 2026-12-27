@echo off
rem  Packs the game folder with Microsoft's own GDK tool, makepkg.
rem    pack.cmd store   makes the files for Partner Center, in the folder "upload"
rem    pack.cmd test    makes a test package, installs it on this PC and starts it
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0.."
title The 13th Floor - Microsoft Store package
set "MODE=%~1"
set "APPID=PaperandPixel.The13thFloor_eaypmbjmepxsw!Game"
echo.
echo  THE 13TH FLOOR, Microsoft Store package
echo  ---------------------------------------
echo.

if exist "game\MicrosoftGame.config" goto :files_ok
echo  The game folder is missing.
echo  Right-click the zip file, choose "Extract All", and start this file from the extracted folder.
goto :stop

:files_ok
call :find makepkg.exe MK
if defined MK goto :tool_ok
echo  Microsoft's packaging tool, the GDK, is not on this PC yet.
echo  It is free and comes from Microsoft. Windows can install it now.
echo.
choice /C YN /N /M " Install it now? Press Y or N: "
if errorlevel 2 goto :stop
echo.
winget install --id Microsoft.Gaming.GDK -e
echo.
call :find makepkg.exe MK
if defined MK goto :tool_ok
echo  The tool is still not there. If the installation asked for a restart, restart the PC and start this file again.
goto :stop

:tool_ok
echo  Tool: %MK%
if /i "%MODE%"=="test" goto :test

:store
if exist upload rmdir /s /q upload
mkdir upload
echo.
echo  1 of 3   Making the list of files
"%MK%" genmap /f layout.xml /d game
if errorlevel 1 goto :failed
echo.
echo  2 of 3   Making the key. It is kept in this folder for later updates of the game
if exist store-key.lekb goto :key_ok
"%MK%" genkey /ekb store-key.lekb
if errorlevel 1 goto :failed
:key_ok
echo.
echo  3 of 3   Making the package. This takes a few minutes, please leave this window open
"%MK%" pack /f layout.xml /lk store-key.lekb /d game /pd upload /pc
if errorlevel 1 goto :failed
if not exist "upload\*.msixvc" goto :failed
echo.
echo  ---------------------------------------
echo  DONE. The folder "upload" opens now. If the lines above speak of validation FAILURES,
echo  send a screenshot of this window to Claude before you upload anything.
echo.
echo  In Partner Center choose Packages, then Upload package, and give it these files:
echo.
for %%F in (upload\*.msixvc) do echo    Package               %%~nxF
for %%F in (upload\*.ekb)    do echo    EKB file              %%~nxF
for %%F in (upload\Validator_*.xml) do echo    Submission Validator  %%~nxF
for %%F in (upload\*.zip)    do echo    Symbols               %%~nxF
echo.
echo  Leave the other files in the folder alone. Partner Center takes five files at most.
echo.
start "" explorer "%CD%\upload"
goto :stop

:test
call :find wdapp.exe WD
if not defined WD echo  wdapp.exe is missing. Please repair the GDK installation.& goto :stop
reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\AppModelUnlock" /v AllowDevelopmentWithoutDevLicense 2>nul | find "0x1" >nul
if not errorlevel 1 goto :dev_ok
echo.
echo  A test needs Windows' Developer Mode. The settings page opens now:
echo  turn on "Developer Mode", wait until it has finished, then come back here.
echo  You can turn it off again after the test.
start "" ms-settings:developers
echo.
pause
:dev_ok
if exist test rmdir /s /q test
mkdir test
echo.
echo  1 of 3   Making a test package. This takes a few minutes
"%MK%" genmap /f layout.xml /d game
if errorlevel 1 goto :failed
"%MK%" pack /f layout.xml /d game /pd test /pc
if errorlevel 1 goto :failed
if not exist "test\*.msixvc" goto :failed
echo.
echo  2 of 3   Installing it on this PC
for %%F in (test\*.msixvc) do "%WD%" install "%%~fF"
if errorlevel 1 goto :services
echo.
echo  3 of 3   Starting the game
"%WD%" launch "%APPID%"
if errorlevel 1 start "" explorer "shell:AppsFolder\%APPID%"
echo.
echo  If the game opens and runs, the package is good. It is also in the Start menu.
echo  Afterwards remove this test copy: Start menu, right-click The 13th Floor, Uninstall.
goto :stop

:services
echo.
echo  The test package could not be installed.
echo  Most often "Gaming Services" from the Microsoft Store is missing or old. Its Store page opens now:
echo  choose Get or Update, then start this file again.
start "" "ms-windows-store://pdp/?productid=9MWPM2CQNLHN"
goto :stop

:failed
echo.
echo  ---------------------------------------
echo  THIS DID NOT WORK. Please take a screenshot of this window and send it to Claude.

:stop
echo.
pause
exit /b

:find
set "%~2="
for /f "delims=" %%I in ('where %~1 2^>nul') do if not defined %~2 set "%~2=%%I"
if defined %~2 exit /b 0
for %%R in ("%GameDK%" "%ProgramFiles(x86)%\Microsoft GDK" "%ProgramFiles%\Microsoft GDK") do if not "%%~R"=="" if exist "%%~R\" for /f "delims=" %%I in ('dir /b /s /a-d "%%~R\%~1" 2^>nul') do if not defined %~2 set "%~2=%%I"
exit /b 0

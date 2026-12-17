@echo off
setlocal
pushd "%~dp0" || exit /b 1
echo.
echo     LOCAL 4X   /   Choose a game
echo.
echo     1    Dot + 6.3 Astra     Chinese / English
echo     2    Gemini Neon         Chinese / WebGL
echo     3    DeepSeek            Myriad Epoch / Chinese / Node.js 20+
echo     Q    Quit
echo.
choice /C 123Q /N /M "Press 1, 2, 3 or Q: "
if errorlevel 4 goto done
if errorlevel 3 goto deepseek
if errorlevel 2 goto neon
if errorlevel 1 goto dot
goto done
:dot
start "" "%CD%\dot-astra\index.html"
goto done
:neon
start "" "%CD%\gemini-neon\index.html"
goto done
:deepseek
where node >nul 2>nul
if errorlevel 1 goto neednode
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)"
if errorlevel 1 goto neednode
echo Keep this window open while playing. Press Ctrl+C to stop.
node "deepseek\server.mjs" --open
if not errorlevel 1 goto done
echo If the port is busy, run: node deepseek/server.mjs --open --port 8800
pause
goto done
:neednode
echo Myriad Epoch needs Node.js 20 or newer. No npm install is needed.
echo Install Node.js from https://nodejs.org/ then reopen Play.cmd.
pause
:done
popd
endlocal

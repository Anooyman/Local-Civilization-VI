@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 未找到 Node.js。请先安装 Node.js 20 或以上版本，然后重新双击本文件。
  pause
  exit /b 1
)
echo.
echo 正在启动《万境纪元》本地服务器……
echo 浏览器会自动打开 http://127.0.0.1:8791/
echo 如未自动打开，请手动复制上面的地址。按 Ctrl+C 可停止服务器。
echo.
node server.mjs --open
if errorlevel 1 (
  echo.
  echo 服务器未能启动。若端口 8791 被占用，请在此窗口运行：
  echo     node server.mjs --open --port 8800
  pause
)

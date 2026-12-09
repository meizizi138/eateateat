@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动本地预览服务器 http://127.0.0.1:8123
echo 关闭这个窗口即可停止。
start "" http://127.0.0.1:8123/index.html
py -m http.server 8123 --bind 127.0.0.1
if errorlevel 1 python -m http.server 8123 --bind 127.0.0.1

@echo off
cd /d "%~dp0"
start "" http://localhost:8080
npx --yes http-server -p 8080 -c-1 -s

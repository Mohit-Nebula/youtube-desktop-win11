@echo off
setlocal
echo ===============================================
echo   YouTube Desktop - Windows 11 EXE Builder
echo ===============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js nahi mila! Pehle https://nodejs.org se LTS install karein.
  pause
  exit /b 1
)

echo [1/3] Dependencies install ho rahi hain...
call npm install
if errorlevel 1 (
  echo [ERROR] npm install fail ho gaya.
  pause
  exit /b 1
)

echo.
echo [2/3] Checks aur unit tests run ho rahe hain...
call npm run check && call npm test
if errorlevel 1 (
  echo [ERROR] Tests fail ho gaye.
  pause
  exit /b 1
)

echo.
echo [3/3] Windows 11 EXE (Setup + Portable) build ho raha hai...
call npm run build:win11
if errorlevel 1 (
  echo [ERROR] Build fail ho gaya.
  pause
  exit /b 1
)

echo.
echo [DONE] Build complete! Aapki Windows 11 .exe files 'dist' folder me hain.
explorer dist
pause

@echo off
echo.
echo  =============================================
echo   PlateLog - Setup ^& Launch
echo  =============================================
echo.

:: Check Node is installed
node -v >nul 2>&1
IF %ERRORLEVEL% NEQ 0 (
  echo  [ERROR] Node.js is not installed.
  echo  Please download it from https://nodejs.org ^(LTS version^)
  echo  Then run this script again.
  pause
  exit /b 1
)

echo  [1/3] Node.js found:
node -v
echo.

echo  [2/3] Installing dependencies...
call npm install
IF %ERRORLEVEL% NEQ 0 (
  echo.
  echo  [ERROR] npm install failed. Please check your internet connection.
  pause
  exit /b 1
)

echo.
echo  [3/3] Starting PlateLog dev server...
echo.
echo  App will open at: http://localhost:5173
echo.
call npm run dev

pause

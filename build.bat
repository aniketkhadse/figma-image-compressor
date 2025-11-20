@echo off
echo Building Figma Image Compressor Plugin...
echo.

echo Step 1: Installing dependencies...
call npm install
if %errorlevel% neq 0 (
    echo ERROR: npm install failed
    pause
    exit /b 1
)

echo.
echo Step 2: Building TypeScript...
call npm run build
if %errorlevel% neq 0 (
    echo ERROR: Build failed
    pause
    exit /b 1
)

echo.
echo ========================================
echo SUCCESS! Plugin built successfully.
echo ========================================
echo.
echo Next steps:
echo 1. Open Figma Desktop
echo 2. Go to Plugins ^> Development ^> Import plugin from manifest
echo 3. Select the manifest.json from this folder
echo 4. Run the plugin and click "Scan Project"
echo.
pause

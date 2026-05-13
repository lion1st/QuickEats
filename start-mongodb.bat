@echo off
echo 🚀 Starting MongoDB Server...
echo.

REM Check if MongoDB is installed
where mongod >nul 2>nul
if %errorlevel% neq 0 (
    echo ❌ MongoDB is not installed or not in PATH
    echo.
    echo Download from: https://www.mongodb.com/try/download/community
    echo.
    echo After installation, add MongoDB to PATH or run mongod with full path:
    echo Example: "C:\Program Files\MongoDB\Server\7.0\bin\mongod.exe"
    echo.
    pause
    exit /b 1
)

REM Create data directory if it doesn't exist
if not exist "mongodb\data" (
    mkdir mongodb\data
    echo ✅ Created data directory: mongodb\data
)

REM Start MongoDB
echo Starting mongod...
mongod --dbpath mongodb\data --port 27017

pause
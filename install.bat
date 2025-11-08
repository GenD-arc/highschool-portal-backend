@echo off
REM High School Portal Backend - Installation Script (Windows)

echo ==================================
echo High School Portal Backend Setup
echo ==================================
echo.

REM Check if Node.js is installed
echo Checking Node.js installation...
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed. Please install Node.js 16+ first.
    pause
    exit /b 1
)

node -v
echo [OK] Node.js found
echo.

REM Check if npm is installed
where npm >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] npm is not installed. Please install npm first.
    pause
    exit /b 1
)

npm -v
echo [OK] npm found
echo.

REM Install dependencies
echo Installing dependencies...
call npm install

if %ERRORLEVEL% EQU 0 (
    echo [OK] Dependencies installed successfully
) else (
    echo [ERROR] Failed to install dependencies
    pause
    exit /b 1
)
echo.

REM Setup environment file
if not exist .env (
    echo Creating .env file from template...
    copy .env.example .env
    echo [OK] .env file created
    echo [WARNING] Please edit .env file with your database credentials
) else (
    echo [WARNING] .env file already exists. Skipping...
)
echo.

REM Create logs directory
echo Creating logs directory...
if not exist logs mkdir logs
echo [OK] Logs directory created
echo.

REM Database setup instructions
echo ==================================
echo Database Setup Instructions
echo ==================================
echo.
echo 1. Start XAMPP/WAMP and ensure MySQL is running
echo.
echo 2. Open phpMyAdmin or MySQL Workbench
echo.
echo 3. Create database: dbhighschoolportal
echo.
echo 4. Import the SQL file provided
echo.
echo 5. Update .env file with your database credentials
echo.

REM Installation complete
echo ==================================
echo Installation Complete!
echo ==================================
echo.
echo Next steps:
echo 1. Configure your .env file
echo 2. Import the database
echo 3. Run: npm run dev
echo.
echo For detailed instructions, see:
echo - README.md (Full documentation)
echo - QUICKSTART.md (Quick setup guide)
echo.
echo Happy coding! 🚀
echo.
pause

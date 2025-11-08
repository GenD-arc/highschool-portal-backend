#!/bin/bash

# High School Portal Backend - Installation Script
# This script will help you set up the backend system

echo "=================================="
echo "High School Portal Backend Setup"
echo "=================================="
echo ""

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if Node.js is installed
echo "Checking Node.js installation..."
if ! command -v node &> /dev/null; then
    echo -e "${RED}Node.js is not installed. Please install Node.js 16+ first.${NC}"
    exit 1
fi

NODE_VERSION=$(node -v)
echo -e "${GREEN}✓ Node.js found: $NODE_VERSION${NC}"

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo -e "${RED}npm is not installed. Please install npm first.${NC}"
    exit 1
fi

NPM_VERSION=$(npm -v)
echo -e "${GREEN}✓ npm found: $NPM_VERSION${NC}"

# Check if MySQL is installed
echo ""
echo "Checking MySQL installation..."
if ! command -v mysql &> /dev/null; then
    echo -e "${YELLOW}⚠ MySQL not found in PATH. Please ensure MySQL is installed and running.${NC}"
else
    MYSQL_VERSION=$(mysql --version)
    echo -e "${GREEN}✓ MySQL found: $MYSQL_VERSION${NC}"
fi

# Install dependencies
echo ""
echo "Installing dependencies..."
npm install

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Dependencies installed successfully${NC}"
else
    echo -e "${RED}✗ Failed to install dependencies${NC}"
    exit 1
fi

# Setup environment file
echo ""
if [ ! -f .env ]; then
    echo "Creating .env file from template..."
    cp .env.example .env
    echo -e "${GREEN}✓ .env file created${NC}"
    echo -e "${YELLOW}⚠ Please edit .env file with your database credentials${NC}"
else
    echo -e "${YELLOW}⚠ .env file already exists. Skipping...${NC}"
fi

# Create logs directory
echo ""
echo "Creating logs directory..."
mkdir -p logs
echo -e "${GREEN}✓ Logs directory created${NC}"

# Database setup instructions
echo ""
echo "=================================="
echo "Database Setup Instructions"
echo "=================================="
echo ""
echo "1. Login to MySQL:"
echo "   mysql -u root -p"
echo ""
echo "2. Create database:"
echo "   CREATE DATABASE dbhighschoolportal;"
echo ""
echo "3. Import the SQL file:"
echo "   mysql -u root -p dbhighschoolportal < dbhighschoolportal.sql"
echo ""
echo "4. Update .env file with your database credentials"
echo ""

# Installation complete
echo "=================================="
echo -e "${GREEN}Installation Complete!${NC}"
echo "=================================="
echo ""
echo "Next steps:"
echo "1. Configure your .env file"
echo "2. Import the database"
echo "3. Run: npm run dev"
echo ""
echo "For detailed instructions, see:"
echo "- README.md (Full documentation)"
echo "- QUICKSTART.md (Quick setup guide)"
echo ""
echo -e "${GREEN}Happy coding! 🚀${NC}"

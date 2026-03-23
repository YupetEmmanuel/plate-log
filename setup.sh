#!/bin/bash

echo ""
echo " ============================================="
echo "  PlateLog - Setup & Launch"
echo " ============================================="
echo ""

# Check Node is installed
if ! command -v node &> /dev/null; then
  echo " [ERROR] Node.js is not installed."
  echo " Please download it from https://nodejs.org (LTS version)"
  echo " Then run this script again."
  exit 1
fi

echo " [1/3] Node.js found: $(node -v)"
echo ""

echo " [2/3] Installing dependencies..."
npm install
if [ $? -ne 0 ]; then
  echo ""
  echo " [ERROR] npm install failed. Please check your internet connection."
  exit 1
fi

echo ""
echo " [3/3] Starting PlateLog dev server..."
echo ""
echo " App will open at: http://localhost:5173"
echo ""
npm run dev

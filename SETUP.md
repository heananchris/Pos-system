# SmartPOS - Local Setup Guide

This guide explains how to run SmartPOS completely offline (local).

## Prerequisites

### Required Software
1. **Node.js** (v18+) - https://nodejs.org
2. **MongoDB** - https://www.mongodb.com/try/download/community

### For macOS
```bash
# Install MongoDB via Homebrew
brew install mongodb-community
brew services start mongodb-community
```

### For Windows
1. Download MongoDB Community Server from https://www.mongodb.com/try/download/community
2. Install and run as Windows Service, OR
3. Use MongoDB Shell to connect

---

## Quick Start

### 1. Start MongoDB

**macOS:**
```bash
brew services start mongodb-community
```

**Windows (Command Prompt):**
```cmd
net start MongoDB
```

### 2. Start Backend Server

```bash
cd server
npm install
npm run dev
```
Server runs on: http://localhost:8181

### 3. Start Frontend

```bash
cd client
npm install
npm run dev
```
Frontend runs on: http://localhost:3000

---

## Configuration

### MongoDB Connection

Edit `server/.env`:
```env
# For macOS/Linux
MONGO_URI=mongodb://localhost:27017/smartpos

# For Windows (use 127.0.0.1 instead of localhost)
MONGO_URI=mongodb://127.0.0.1:27017/smartpos
```

### Change Ports

Backend - edit `server/.env`:
```env
PORT=8181
```

Frontend - edit `client/vite.config.js`:
```javascript
server: {
  port: 3000,  // Change this
  proxy: {
    '/api': {
      target: 'http://localhost:8181',  // Match backend PORT
      changeOrigin: true
    }
  }
}
```

---

## Troubleshooting

### MongoDB Connection Error
- Make sure MongoDB is running: `brew services list` (macOS) or `net start MongoDB` (Windows)
- Check the MONGO_URI in .env file

### Port Already in Use
- Find what's using the port: `lsof -i :8181` (macOS) or `netstat -ano | findstr :8181` (Windows)
- Kill the process or change the port

### Cannot Connect to Server
- Check firewall settings
- Make sure both server and client are running

---

## Running in Production (Optional)

Build the frontend:
```bash
cd client
npm run build
```

The built files will be in `client/dist`. You can serve them with the backend.

---

## Support

For issues, check:
1. MongoDB is running
2. Ports 8181 and 3000 are available
3. All dependencies are installed (`npm install` in both client and server folders)

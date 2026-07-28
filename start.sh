#!/bin/bash
cd /Users/dti/pos-system/server

# Start backend
nohup npm run dev > /tmp/backend.log 2>&1 &
sleep 3

# Start combined server
nohup node combined.js > /tmp/combined.log 2>&1 &
sleep 3

# Start cloudflared tunnel
nohup cloudflared tunnel --url http://localhost:3000 > /tmp/tunnel.log 2>&1 &
sleep 5

# Show URL
grep "https://" /tmp/tunnel.log | tail -1
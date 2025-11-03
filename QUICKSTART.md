# Quick Start Guide

## ✅ Step 1: Dependencies (COMPLETED)
Both backend and frontend dependencies are being installed via `npm install`.

## 🗄️ Step 2: Database Setup

### Option A: Using Docker (Recommended)
```bash
# Start PostgreSQL + Redis containers
docker-compose up -d

# Verify containers are running
docker ps
```

### Option B: Manual Installation
1. **Install PostgreSQL 14+ with TimescaleDB**
   ```bash
   # Windows (with Chocolatey)
   choco install postgresql timescaledb
   
   # Or download from: https://www.timescale.com/download
   ```

2. **Create Database**
   ```bash
   # Connect to PostgreSQL
   psql -U postgres
   
   # Create database
   CREATE DATABASE trading_simulator;
   \c trading_simulator
   CREATE EXTENSION IF NOT EXISTS timescaledb;
   \q
   ```

3. **Install Redis**
   ```bash
   # Windows (with Chocolatey)
   choco install redis-64
   
   # Start Redis
   redis-server
   ```

## 🔑 Step 3: Configure Environment Variables

Create `backend/.env` from the example:
```bash
cd backend
copy .env.example .env
```

**Minimum Required Configuration:**
```env
# Database (if using Docker, these are already correct)
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_DATABASE=trading_simulator

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Initial Account Settings
INITIAL_EQUITY=100000
MAX_DAILY_LOSS_PCT=5
```

**Optional: Add API Keys for Real Market Data**

For **US Stocks** (Alpaca - Recommended):
```env
ALPACA_API_KEY=your_paper_trading_key
ALPACA_API_SECRET=your_paper_trading_secret
ALPACA_BASE_URL=https://paper-api.alpaca.markets
ALPACA_DATA_URL=https://data.alpaca.markets
```
👉 Get free paper trading keys at: https://alpaca.markets

For **Crypto** (Binance - No API Key Needed):
```env
BINANCE_WS_URL=wss://data-stream.binance.vision/ws
BINANCE_API_URL=https://api.binance.com
```

For **Backfill Data** (Alpha Vantage):
```env
ALPHA_VANTAGE_API_KEY=your_free_key
```
👉 Get free key at: https://www.alphavantage.co/support/#api-key

## 🚀 Step 4: Start the Application

### Terminal 1 - Backend
```bash
cd backend
npm run start:dev
```
Backend will start on: http://localhost:3001

### Terminal 2 - Frontend
```bash
cd frontend
npm run dev
```
Frontend will start on: http://localhost:3000

## 🎯 Step 5: First Steps in the App

1. **Open Browser**: Navigate to http://localhost:3000
2. **Demo Account Created**: A demo account with $100,000 is auto-created
3. **Subscribe to Market Data**:
   - Go to Trading page
   - Subscribe to symbols (e.g., BTCUSDT for crypto)
4. **Place Your First Paper Trade**:
   - Select a symbol
   - Choose order type (Market/Limit)
   - Enter quantity
   - Submit order
5. **Monitor Positions**: Watch real-time P&L updates on Dashboard

## 🔍 Verify Everything is Working

### Check Backend Health
```bash
# Test API endpoint
curl http://localhost:3001/api/market-data/symbols

# Should return empty array initially (no symbols synced yet)
```

### Sync Symbols (First Time)
```bash
# Sync Binance crypto symbols
curl -X POST http://localhost:3001/api/market-data/symbols/sync \
  -H "Content-Type: application/json" \
  -d '{"venue":"binance"}'
```

### Subscribe to Real-Time Data
Open browser console on http://localhost:3000 and check for WebSocket connection:
```
[WebSocket] Client connected: <socket-id>
```

## 🐛 Troubleshooting

### Backend won't start
- **Error: "Cannot connect to database"**
  - Verify PostgreSQL is running: `docker ps` or check Windows Services
  - Check `.env` database credentials
  
- **Error: "Port 3001 already in use"**
  - Kill existing process or change PORT in `.env`

### Frontend won't start
- **Error: "Port 3000 already in use"**
  - Change port in `frontend/vite.config.ts`

### No market data
- **Check API keys**: Verify `.env` has correct credentials
- **Sync symbols first**: Run the sync command above
- **Subscribe via API**: 
  ```bash
  curl -X POST http://localhost:3001/api/market-data/subscribe \
    -H "Content-Type: application/json" \
    -d '{"venue":"binance","symbols":["BTCUSDT","ETHUSDT"]}'
  ```

### Database connection issues
- **TimescaleDB not installed**: 
  ```sql
  -- Connect to database and run:
  CREATE EXTENSION IF NOT EXISTS timescaledb;
  ```

## 📊 Test Trading Flow

### 1. Create Account (Auto-created on first load)
```bash
curl -X POST http://localhost:3001/api/trading/accounts \
  -H "Content-Type: application/json" \
  -d '{"accountNumber":"TEST-001","initialEquity":100000}'
```

### 2. Get Account Stats
```bash
curl http://localhost:3001/api/trading/accounts/<account-id>/stats
```

### 3. Place Market Order
```bash
curl -X POST http://localhost:3001/api/trading/orders \
  -H "Content-Type: application/json" \
  -d '{
    "accountId":"<your-account-id>",
    "symbolId":"<symbol-id>",
    "side":"buy",
    "quantity":1,
    "type":"market"
  }'
```

### 4. View Positions
```bash
curl http://localhost:3001/api/trading/positions?accountId=<account-id>
```

## 🎓 Next Steps

1. **Explore the Dashboard**: View equity, P&L, and positions
2. **Try Different Order Types**: Market, Limit, Stop, Stop-Loss
3. **Test Risk Management**: Try to exceed daily loss limit
4. **Monitor Real-Time Updates**: Watch WebSocket events in browser console
5. **Add Watchlists**: Track your favorite symbols
6. **Set Price Alerts**: Get notified on price movements

## 📚 Additional Resources

- **Full Documentation**: See `README.md`
- **API Reference**: http://localhost:3001/api (when backend is running)
- **Database Schema**: See `backend/src/database/entities/`
- **Market Data Adapters**: See `backend/src/adapters/`

## 🆘 Need Help?

- Check logs in terminal windows
- Review `README.md` for detailed architecture
- Open an issue on GitHub
- Check browser console for frontend errors
- Check terminal for backend errors

---

**Remember: This is PAPER TRADING ONLY - No real money involved! 💰📈**

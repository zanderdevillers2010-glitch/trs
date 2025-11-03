# Trading Simulator - Paper Trading Platform

A full-stack paper trading simulator with real-time market data, comprehensive risk management, and a modern web interface. Built for educational purposes to practice trading strategies without risking real capital.

## 🚀 Features

### Core MVP
- ✅ **Real-time Market Data**: Live quotes and mini-charts (1m/5m candles)
- ✅ **Paper Trading**: Market, Limit, Stop, and Stop-Loss/Take-Profit orders
- ✅ **Position Management**: Track positions with real-time P&L (realized/unrealized)
- ✅ **Account Management**: Equity tracking, buying power, and cash management
- ✅ **Watchlists & Alerts**: Price crosses, % moves, and volume spikes
- ✅ **Historical Data**: Backfill and intraday history for charts
- ✅ **Risk Management**: Max daily loss, max position size, trading windows, daily reset

### Market Data Sources
- **US Stocks**: Alpaca (Paper Trading + IEX real-time data)
- **Crypto**: Binance, Coinbase, Kraken (WebSocket streams)
- **FX**: OANDA Practice API
- **Additional**: Finnhub, Twelve Data, Alpha Vantage for backfill

## 📋 Architecture

### Backend (NestJS)
```
backend/
├── src/
│   ├── adapters/           # Market data adapters (Alpaca, Binance, etc.)
│   ├── broker/             # Paper broker engine (order fills, P&L)
│   ├── database/           # TypeORM entities (PostgreSQL + TimescaleDB)
│   ├── market-data/        # Market data service & controllers
│   ├── trading/            # Trading service & controllers
│   ├── websocket/          # WebSocket gateway for real-time updates
│   ├── app.module.ts
│   └── main.ts
├── package.json
└── tsconfig.json
```

### Frontend (React + Vite)
```
frontend/
├── src/
│   ├── components/         # Reusable UI components
│   ├── pages/              # Dashboard, Trading, Positions, Orders
│   ├── store/              # Zustand state management
│   ├── lib/                # API client & utilities
│   ├── App.tsx
│   └── main.tsx
├── package.json
└── vite.config.ts
```

### Database Schema
- **symbols**: Symbol metadata (venue, asset type, tick/lot size)
- **candles**: OHLCV bars with TimescaleDB hypertables
- **ticks**: Real-time trade data
- **accounts**: Account equity, cash, buying power, risk rules
- **orders**: Order lifecycle (new → pending → filled/cancelled)
- **fills**: Fill execution details (price, quantity, commission)
- **positions**: Position tracking (quantity, avg price, P&L)
- **watchlists**: User watchlists
- **alerts**: Price alerts and notifications

## 🛠️ Setup Instructions

### Prerequisites
- **Node.js** 18+ and npm
- **PostgreSQL** 14+ with TimescaleDB extension
- **Redis** (for pub/sub and caching)

### 1. Database Setup

```bash
# Install PostgreSQL and TimescaleDB
# On Windows with Chocolatey:
choco install postgresql timescaledb

# Create database
psql -U postgres
CREATE DATABASE trading_simulator;
\c trading_simulator
CREATE EXTENSION IF NOT EXISTS timescaledb;
\q
```

### 2. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env with your API keys and database credentials
# Required: DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD, DB_DATABASE
# Optional: ALPACA_API_KEY, BINANCE_WS_URL, etc.

# Run database migrations (auto-sync in development)
npm run start:dev
```

The backend will start on `http://localhost:3001`

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

The frontend will start on `http://localhost:3000`

### 4. Redis Setup (Optional but Recommended)

```bash
# On Windows with Chocolatey:
choco install redis-64

# Start Redis
redis-server
```

## 🔑 API Keys Setup

### Alpaca (US Stocks - Recommended)
1. Sign up at [alpaca.markets](https://alpaca.markets)
2. Get Paper Trading API keys
3. Add to `.env`:
   ```
   ALPACA_API_KEY=your_key
   ALPACA_API_SECRET=your_secret
   ALPACA_BASE_URL=https://paper-api.alpaca.markets
   ALPACA_DATA_URL=https://data.alpaca.markets
   ```

### Binance (Crypto - No API Key Required)
- WebSocket streams are public
- Set in `.env`:
  ```
  BINANCE_WS_URL=wss://data-stream.binance.vision/ws
  BINANCE_API_URL=https://api.binance.com
  ```

### Alpha Vantage (Backfill)
1. Get free API key at [alphavantage.co](https://www.alphavantage.co/support/#api-key)
2. Add to `.env`:
   ```
   ALPHA_VANTAGE_API_KEY=your_key
   ```

## 📡 API Endpoints

### Trading
- `POST /api/trading/accounts` - Create account
- `GET /api/trading/accounts/:id/stats` - Get account stats
- `POST /api/trading/orders` - Place order
- `GET /api/trading/orders?accountId=...` - Get orders
- `DELETE /api/trading/orders/:id` - Cancel order
- `GET /api/trading/positions?accountId=...` - Get positions

### Market Data
- `GET /api/market-data/symbols?venue=...&assetType=...` - Get symbols
- `POST /api/market-data/subscribe` - Subscribe to real-time data
- `GET /api/market-data/candles/:symbolId?timeframe=...&from=...&to=...` - Get historical candles
- `POST /api/market-data/symbols/sync` - Sync symbols from venue

### WebSocket Events
- `tick` - Real-time trade data
- `candle` - Completed candles
- `order` - Order updates
- `position` - Position updates
- `risk` - Risk alerts

## 🎯 Usage

### 1. Initialize Account
The app automatically creates a demo account with $100,000 starting equity on first load.

### 2. Subscribe to Market Data
```typescript
// Via API
await api.subscribe('binance', ['BTCUSDT', 'ETHUSDT']);

// Via WebSocket
socket.emit('subscribe', {
  venue: 'binance',
  symbols: ['BTCUSDT', 'ETHUSDT']
});
```

### 3. Place Orders
```typescript
await api.createOrder({
  accountId: 'your-account-id',
  symbolId: 'symbol-uuid',
  side: 'buy',
  quantity: 1,
  type: 'market',
  // Optional for limit orders:
  limitPrice: 50000,
  // Optional for stop orders:
  stopPrice: 49000,
  takeProfitPrice: 52000,
  stopLossPrice: 48000,
});
```

### 4. Monitor Positions
Real-time P&L updates via WebSocket as market prices change.

## 🔒 Risk Management

### Trading Rules (Configurable per Account)
- **Max Daily Loss %**: Locks account if daily loss exceeds threshold (default: 5%)
- **Max Position Size**: Maximum quantity per symbol (default: 1000)
- **Max Notional per Symbol**: Maximum dollar value per position (default: $100,000)
- **Trading Window**: Only allow trades during specific hours (default: 09:30-16:00)
- **Daily Reset**: Resets daily loss counter at midnight

### Paper Broker Features
- **Slippage Simulation**: 0.05% default slippage on market orders
- **Fill Logic**:
  - Market orders: Fill at next tick with slippage
  - Limit orders: Fill when price crosses limit
  - Stop orders: Trigger and fill at market when stop price hit
  - Stop-limit: Trigger at stop, then behave like limit order
- **Commission**: Configurable (default: $0 for paper trading)
- **Partial Fills**: Supported for large orders

## 🚧 Roadmap (Pro Features)

- [ ] **Level 2 Order Book**: Real-time depth visualization
- [ ] **Strategy Sandbox**: JavaScript/Python strategy backtesting
- [ ] **Risk Dashboard**: Exposure by symbol/sector, VaR calculations
- [ ] **Trade Journal**: Automatic trade stats, screenshots, and notes
- [ ] **Advanced Charts**: TradingView integration
- [ ] **Multi-timeframe Analysis**: 1m, 5m, 15m, 30m, 1h, 4h, 1d
- [ ] **Technical Indicators**: Moving averages, RSI, MACD, Bollinger Bands
- [ ] **News Feed**: Real-time market news integration
- [ ] **Social Features**: Share trades, leaderboards

## 🧪 Testing

```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

## 📝 Development Notes

### Adding New Market Data Adapters
1. Implement `IMarketDataAdapter` interface in `backend/src/adapters/`
2. Register adapter in `MarketDataService.initializeAdapters()`
3. Add venue enum to `Symbol` entity
4. Configure credentials in `.env`

### Database Migrations
```bash
# Generate migration
npm run typeorm migration:generate -- -n MigrationName

# Run migrations
npm run typeorm migration:run
```

### WebSocket Testing
Use a WebSocket client like [Postman](https://www.postman.com/) or [websocat](https://github.com/vi/websocat):
```bash
websocat ws://localhost:3001
{"event":"subscribe","data":{"venue":"binance","symbols":["BTCUSDT"]}}
```

## ⚠️ Disclaimer

**This is a paper trading simulator for educational purposes only.**

- No real money is involved
- Not investment advice
- Market data may be delayed or simulated
- Past performance does not guarantee future results
- Always do your own research before trading with real capital

## 📄 License

MIT License - See LICENSE file for details

## 🤝 Contributing

Contributions welcome! Please open an issue or submit a pull request.

## 📧 Support

For questions or issues, please open a GitHub issue.

---

**Built with:** NestJS, React, TypeScript, PostgreSQL, TimescaleDB, Redis, Socket.IO, TailwindCSS

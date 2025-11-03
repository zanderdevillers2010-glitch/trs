#!/bin/bash
# API Testing Script for Trading Simulator

BASE_URL="http://localhost:3001/api"

echo "🧪 Testing Trading Simulator API"
echo "================================="

# Test 1: Health Check
echo -e "\n1️⃣ Testing API Health..."
curl -s "$BASE_URL/market-data/symbols" | head -c 100
echo ""

# Test 2: Create Account
echo -e "\n2️⃣ Creating Demo Account..."
ACCOUNT_RESPONSE=$(curl -s -X POST "$BASE_URL/trading/accounts" \
  -H "Content-Type: application/json" \
  -d '{"accountNumber":"TEST-'$(date +%s)'","initialEquity":100000}')
echo "$ACCOUNT_RESPONSE" | head -c 200
ACCOUNT_ID=$(echo "$ACCOUNT_RESPONSE" | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
echo -e "\nAccount ID: $ACCOUNT_ID"

# Test 3: Sync Symbols
echo -e "\n3️⃣ Syncing Binance Symbols..."
curl -s -X POST "$BASE_URL/market-data/symbols/sync" \
  -H "Content-Type: application/json" \
  -d '{"venue":"binance"}' | head -c 100
echo ""

# Test 4: Get Symbols
echo -e "\n4️⃣ Fetching Available Symbols..."
SYMBOLS_RESPONSE=$(curl -s "$BASE_URL/market-data/symbols?venue=binance&assetType=crypto")
echo "$SYMBOLS_RESPONSE" | head -c 300
SYMBOL_ID=$(echo "$SYMBOLS_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
echo -e "\nFirst Symbol ID: $SYMBOL_ID"

# Test 5: Subscribe to Market Data
echo -e "\n5️⃣ Subscribing to Market Data..."
curl -s -X POST "$BASE_URL/market-data/subscribe" \
  -H "Content-Type: application/json" \
  -d '{"venue":"binance","symbols":["BTCUSDT","ETHUSDT"]}' | head -c 100
echo ""

# Test 6: Get Account Stats
if [ ! -z "$ACCOUNT_ID" ]; then
  echo -e "\n6️⃣ Getting Account Stats..."
  curl -s "$BASE_URL/trading/accounts/$ACCOUNT_ID/stats" | head -c 300
  echo ""
fi

# Test 7: Place Order (if we have account and symbol)
if [ ! -z "$ACCOUNT_ID" ] && [ ! -z "$SYMBOL_ID" ]; then
  echo -e "\n7️⃣ Placing Test Market Order..."
  curl -s -X POST "$BASE_URL/trading/orders" \
    -H "Content-Type: application/json" \
    -d "{
      \"accountId\":\"$ACCOUNT_ID\",
      \"symbolId\":\"$SYMBOL_ID\",
      \"side\":\"buy\",
      \"quantity\":0.001,
      \"type\":\"market\"
    }" | head -c 300
  echo ""
fi

# Test 8: Get Positions
if [ ! -z "$ACCOUNT_ID" ]; then
  echo -e "\n8️⃣ Getting Positions..."
  curl -s "$BASE_URL/trading/positions?accountId=$ACCOUNT_ID" | head -c 300
  echo ""
fi

# Test 9: Get Orders
if [ ! -z "$ACCOUNT_ID" ]; then
  echo -e "\n9️⃣ Getting Orders..."
  curl -s "$BASE_URL/trading/orders?accountId=$ACCOUNT_ID" | head -c 300
  echo ""
fi

echo -e "\n✅ API Tests Complete!"
echo "================================="

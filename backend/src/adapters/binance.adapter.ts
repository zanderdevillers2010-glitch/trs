import WebSocket from 'ws';
import axios from 'axios';
import { IMarketDataAdapter, Tick, Candle, SymbolInfo } from './base-adapter.interface';
import { Venue, AssetType } from '../database/entities';

export class BinanceAdapter implements IMarketDataAdapter {
  venue = Venue.BINANCE;
  private ws: WebSocket | null = null;
  private connected = false;
  private wsUrl: string;
  private apiUrl: string;
  private tickCallbacks: Array<(tick: Tick) => void> = [];
  private candleCallbacks: Array<(candle: Candle) => void> = [];
  private subscribedSymbols: Set<string> = new Set();
  private pingInterval: NodeJS.Timeout | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;

  constructor(wsUrl: string, apiUrl: string) {
    this.wsUrl = wsUrl;
    this.apiUrl = apiUrl;
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);

      this.ws.on('open', () => {
        console.log('[Binance] WebSocket connected');
        this.connected = true;
        this.reconnectAttempts = 0;
        this.startPingInterval();
        resolve();
      });

      this.ws.on('message', (data: Buffer) => {
        try {
          const msg = JSON.parse(data.toString());
          
          if (msg.e === 'aggTrade') {
            this.handleAggTrade(msg);
          } else if (msg.e === 'kline') {
            this.handleKline(msg);
          }
        } catch (error) {
          console.error('[Binance] Message parse error:', error);
        }
      });

      this.ws.on('error', (error) => {
        console.error('[Binance] WebSocket error:', error);
        reject(error);
      });

      this.ws.on('close', () => {
        console.log('[Binance] WebSocket closed');
        this.connected = false;
        this.stopPingInterval();
        this.attemptReconnect();
      });

      this.ws.on('pong', () => {
        // Connection is alive
      });
    });
  }

  private startPingInterval(): void {
    // Binance requires ping every 3 minutes, we'll do it every minute
    this.pingInterval = setInterval(() => {
      if (this.ws && this.connected) {
        this.ws.ping();
      }
    }, 60000);
  }

  private stopPingInterval(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[Binance] Max reconnect attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    console.log(`[Binance] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

    setTimeout(async () => {
      try {
        await this.connect();
        if (this.subscribedSymbols.size > 0) {
          await this.subscribe(Array.from(this.subscribedSymbols));
        }
      } catch (error) {
        console.error('[Binance] Reconnect failed:', error);
      }
    }, delay);
  }

  async disconnect(): Promise<void> {
    this.stopPingInterval();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.connected = false;
    }
  }

  async subscribe(symbols: string[]): Promise<void> {
    if (!this.connected || !this.ws) {
      throw new Error('Not connected to Binance');
    }

    // Binance uses lowercase symbols
    const streams = symbols.flatMap(symbol => {
      const lowerSymbol = symbol.toLowerCase();
      this.subscribedSymbols.add(symbol);
      return [
        `${lowerSymbol}@aggTrade`,
        `${lowerSymbol}@kline_1m`,
      ];
    });

    this.ws.send(JSON.stringify({
      method: 'SUBSCRIBE',
      params: streams,
      id: Date.now(),
    }));

    console.log(`[Binance] Subscribed to: ${symbols.join(', ')}`);
  }

  async unsubscribe(symbols: string[]): Promise<void> {
    if (!this.connected || !this.ws) return;

    const streams = symbols.flatMap(symbol => {
      const lowerSymbol = symbol.toLowerCase();
      this.subscribedSymbols.delete(symbol);
      return [
        `${lowerSymbol}@aggTrade`,
        `${lowerSymbol}@kline_1m`,
      ];
    });

    this.ws.send(JSON.stringify({
      method: 'UNSUBSCRIBE',
      params: streams,
      id: Date.now(),
    }));

    console.log(`[Binance] Unsubscribed from: ${symbols.join(', ')}`);
  }

  async getSymbols(assetType?: AssetType): Promise<SymbolInfo[]> {
    try {
      const response = await axios.get(`${this.apiUrl}/api/v3/exchangeInfo`);
      
      return response.data.symbols
        .filter((s: any) => s.status === 'TRADING')
        .map((s: any) => ({
          symbol: s.symbol,
          venue: Venue.BINANCE,
          assetType: AssetType.CRYPTO,
          name: `${s.baseAsset}/${s.quoteAsset}`,
          active: true,
          tickSize: parseFloat(s.filters.find((f: any) => f.filterType === 'PRICE_FILTER')?.tickSize || '0.01'),
          lotSize: parseFloat(s.filters.find((f: any) => f.filterType === 'LOT_SIZE')?.stepSize || '1'),
          minNotional: parseFloat(s.filters.find((f: any) => f.filterType === 'MIN_NOTIONAL')?.minNotional || '0'),
        }));
    } catch (error) {
      console.error('[Binance] Error fetching symbols:', error);
      return [];
    }
  }

  async getCandles(symbol: string, timeframe: string, from: Date, to: Date): Promise<Candle[]> {
    try {
      const response = await axios.get(`${this.apiUrl}/api/v3/klines`, {
        params: {
          symbol: symbol.toUpperCase(),
          interval: this.convertTimeframe(timeframe),
          startTime: from.getTime(),
          endTime: to.getTime(),
          limit: 1000,
        },
      });

      return response.data.map((k: any) => ({
        symbol,
        timestamp: new Date(k[0]),
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
        volume: parseFloat(k[5]),
        timeframe,
      }));
    } catch (error) {
      console.error(`[Binance] Error fetching candles for ${symbol}:`, error);
      return [];
    }
  }

  private convertTimeframe(tf: string): string {
    const map: Record<string, string> = {
      '1m': '1m',
      '5m': '5m',
      '15m': '15m',
      '30m': '30m',
      '1h': '1h',
      '4h': '4h',
      '1d': '1d',
    };
    return map[tf] || '1m';
  }

  private handleAggTrade(msg: any): void {
    const tick: Tick = {
      symbol: msg.s,
      timestamp: new Date(msg.T),
      price: parseFloat(msg.p),
      size: parseFloat(msg.q),
      side: msg.m ? 'sell' : 'buy', // m = buyer is maker (sell side)
    };

    this.tickCallbacks.forEach(cb => cb(tick));
  }

  private handleKline(msg: any): void {
    const k = msg.k;
    
    // Only emit completed candles
    if (!k.x) return;

    const candle: Candle = {
      symbol: msg.s,
      timestamp: new Date(k.t),
      open: parseFloat(k.o),
      high: parseFloat(k.h),
      low: parseFloat(k.l),
      close: parseFloat(k.c),
      volume: parseFloat(k.v),
      timeframe: '1m',
    };

    this.candleCallbacks.forEach(cb => cb(candle));
  }

  onTick(callback: (tick: Tick) => void): void {
    this.tickCallbacks.push(callback);
  }

  onCandle(callback: (candle: Candle) => void): void {
    this.candleCallbacks.push(callback);
  }

  isConnected(): boolean {
    return this.connected;
  }
}

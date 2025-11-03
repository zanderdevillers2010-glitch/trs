import WebSocket from 'ws';
import axios from 'axios';
import { IMarketDataAdapter, Tick, Candle, SymbolInfo } from './base-adapter.interface';
import { Venue, AssetType } from '../database/entities';

export class AlpacaAdapter implements IMarketDataAdapter {
  venue = Venue.ALPACA;
  private ws: WebSocket | null = null;
  private connected = false;
  private apiKey: string;
  private apiSecret: string;
  private dataUrl: string;
  private wsUrl = 'wss://stream.data.alpaca.markets/v2/iex';
  private tickCallbacks: Array<(tick: Tick) => void> = [];
  private candleCallbacks: Array<(candle: Candle) => void> = [];
  private subscribedSymbols: Set<string> = new Set();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;

  constructor(apiKey: string, apiSecret: string, dataUrl: string) {
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
    this.dataUrl = dataUrl;
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);

      this.ws.on('open', () => {
        console.log('[Alpaca] WebSocket connected');
        // Authenticate
        this.ws?.send(JSON.stringify({
          action: 'auth',
          key: this.apiKey,
          secret: this.apiSecret,
        }));
      });

      this.ws.on('message', (data: Buffer) => {
        try {
          const messages = JSON.parse(data.toString());
          if (!Array.isArray(messages)) return;

          for (const msg of messages) {
            if (msg.T === 'success' && msg.msg === 'authenticated') {
              console.log('[Alpaca] Authenticated successfully');
              this.connected = true;
              this.reconnectAttempts = 0;
              resolve();
            } else if (msg.T === 't') {
              // Trade message
              this.handleTrade(msg);
            } else if (msg.T === 'b') {
              // Bar (candle) message
              this.handleBar(msg);
            } else if (msg.T === 'error') {
              console.error('[Alpaca] Error:', msg.msg);
            }
          }
        } catch (error) {
          console.error('[Alpaca] Message parse error:', error);
        }
      });

      this.ws.on('error', (error) => {
        console.error('[Alpaca] WebSocket error:', error);
        reject(error);
      });

      this.ws.on('close', () => {
        console.log('[Alpaca] WebSocket closed');
        this.connected = false;
        this.attemptReconnect();
      });

      // Timeout if not authenticated within 10 seconds
      setTimeout(() => {
        if (!this.connected) {
          reject(new Error('Alpaca authentication timeout'));
        }
      }, 10000);
    });
  }

  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[Alpaca] Max reconnect attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    console.log(`[Alpaca] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

    setTimeout(async () => {
      try {
        await this.connect();
        // Re-subscribe to previous symbols
        if (this.subscribedSymbols.size > 0) {
          await this.subscribe(Array.from(this.subscribedSymbols));
        }
      } catch (error) {
        console.error('[Alpaca] Reconnect failed:', error);
      }
    }, delay);
  }

  async disconnect(): Promise<void> {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.connected = false;
    }
  }

  async subscribe(symbols: string[]): Promise<void> {
    if (!this.connected || !this.ws) {
      throw new Error('Not connected to Alpaca');
    }

    symbols.forEach(s => this.subscribedSymbols.add(s));

    // Subscribe to trades and bars (1-minute candles)
    this.ws.send(JSON.stringify({
      action: 'subscribe',
      trades: symbols,
      bars: symbols,
    }));

    console.log(`[Alpaca] Subscribed to: ${symbols.join(', ')}`);
  }

  async unsubscribe(symbols: string[]): Promise<void> {
    if (!this.connected || !this.ws) return;

    symbols.forEach(s => this.subscribedSymbols.delete(s));

    this.ws.send(JSON.stringify({
      action: 'unsubscribe',
      trades: symbols,
      bars: symbols,
    }));

    console.log(`[Alpaca] Unsubscribed from: ${symbols.join(', ')}`);
  }

  async getSymbols(assetType?: AssetType): Promise<SymbolInfo[]> {
    try {
      const response = await axios.get(`${this.dataUrl}/v2/assets`, {
        headers: {
          'APCA-API-KEY-ID': this.apiKey,
          'APCA-API-SECRET-KEY': this.apiSecret,
        },
        params: {
          status: 'active',
          asset_class: 'us_equity',
        },
      });

      return response.data.map((asset: any) => ({
        symbol: asset.symbol,
        venue: Venue.ALPACA,
        assetType: AssetType.EQUITY,
        name: asset.name,
        active: asset.tradable,
        tickSize: 0.01,
        lotSize: 1,
      }));
    } catch (error) {
      console.error('[Alpaca] Error fetching symbols:', error);
      return [];
    }
  }

  async getCandles(symbol: string, timeframe: string, from: Date, to: Date): Promise<Candle[]> {
    try {
      const response = await axios.get(
        `${this.dataUrl}/v2/stocks/${symbol}/bars`,
        {
          headers: {
            'APCA-API-KEY-ID': this.apiKey,
            'APCA-API-SECRET-KEY': this.apiSecret,
          },
          params: {
            timeframe: this.convertTimeframe(timeframe),
            start: from.toISOString(),
            end: to.toISOString(),
            limit: 10000,
          },
        }
      );

      if (!response.data.bars) return [];

      return response.data.bars.map((bar: any) => ({
        symbol,
        timestamp: new Date(bar.t),
        open: parseFloat(bar.o),
        high: parseFloat(bar.h),
        low: parseFloat(bar.l),
        close: parseFloat(bar.c),
        volume: parseFloat(bar.v),
        timeframe,
      }));
    } catch (error) {
      console.error(`[Alpaca] Error fetching candles for ${symbol}:`, error);
      return [];
    }
  }

  private convertTimeframe(tf: string): string {
    const map: Record<string, string> = {
      '1m': '1Min',
      '5m': '5Min',
      '15m': '15Min',
      '30m': '30Min',
      '1h': '1Hour',
      '4h': '4Hour',
      '1d': '1Day',
    };
    return map[tf] || '1Min';
  }

  private handleTrade(msg: any): void {
    const tick: Tick = {
      symbol: msg.S,
      timestamp: new Date(msg.t),
      price: parseFloat(msg.p),
      size: parseFloat(msg.s),
      side: 'unknown',
    };

    this.tickCallbacks.forEach(cb => cb(tick));
  }

  private handleBar(msg: any): void {
    const candle: Candle = {
      symbol: msg.S,
      timestamp: new Date(msg.t),
      open: parseFloat(msg.o),
      high: parseFloat(msg.h),
      low: parseFloat(msg.l),
      close: parseFloat(msg.c),
      volume: parseFloat(msg.v),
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

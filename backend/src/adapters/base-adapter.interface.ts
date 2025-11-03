import { Venue, AssetType } from '../database/entities';

export interface Tick {
  symbol: string;
  timestamp: Date;
  price: number;
  size: number;
  side?: 'buy' | 'sell' | 'unknown';
}

export interface Candle {
  symbol: string;
  timestamp: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  timeframe: string;
}

export interface SymbolInfo {
  symbol: string;
  venue: Venue;
  assetType: AssetType;
  name?: string;
  tickSize?: number;
  lotSize?: number;
  minNotional?: number;
  active: boolean;
}

export interface IMarketDataAdapter {
  venue: Venue;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  subscribe(symbols: string[]): Promise<void>;
  unsubscribe(symbols: string[]): Promise<void>;
  getSymbols(assetType?: AssetType): Promise<SymbolInfo[]>;
  getCandles(symbol: string, timeframe: string, from: Date, to: Date): Promise<Candle[]>;
  onTick(callback: (tick: Tick) => void): void;
  onCandle(callback: (candle: Candle) => void): void;
  isConnected(): boolean;
}

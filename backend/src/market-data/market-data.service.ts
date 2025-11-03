import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Symbol, Candle, Tick, Venue, AssetType, Timeframe } from '../database/entities';
import { IMarketDataAdapter, Tick as TickData, Candle as CandleData } from '../adapters/base-adapter.interface';
import { AlpacaAdapter } from '../adapters/alpaca.adapter';
import { BinanceAdapter } from '../adapters/binance.adapter';

@Injectable()
export class MarketDataService implements OnModuleInit, OnModuleDestroy {
  private adapters: Map<Venue, IMarketDataAdapter> = new Map();
  private tickCallbacks: Array<(tick: TickData) => void> = [];
  private candleCallbacks: Array<(candle: CandleData) => void> = [];

  constructor(
    @InjectRepository(Symbol)
    private symbolRepo: Repository<Symbol>,
    @InjectRepository(Candle)
    private candleRepo: Repository<Candle>,
    @InjectRepository(Tick)
    private tickRepo: Repository<Tick>,
    private config: ConfigService,
  ) {}

  async onModuleInit() {
    await this.initializeAdapters();
  }

  async onModuleDestroy() {
    await this.disconnectAll();
  }

  private async initializeAdapters() {
    // Initialize Alpaca
    const alpacaKey = this.config.get('ALPACA_API_KEY');
    const alpacaSecret = this.config.get('ALPACA_API_SECRET');
    const alpacaDataUrl = this.config.get('ALPACA_DATA_URL');

    if (alpacaKey && alpacaSecret) {
      const alpaca = new AlpacaAdapter(alpacaKey, alpacaSecret, alpacaDataUrl);
      alpaca.onTick((tick) => this.handleTick(tick));
      alpaca.onCandle((candle) => this.handleCandle(candle));
      this.adapters.set(Venue.ALPACA, alpaca);
      console.log('[MarketData] Alpaca adapter initialized');
    }

    // Initialize Binance
    const binanceWsUrl = this.config.get('BINANCE_WS_URL');
    const binanceApiUrl = this.config.get('BINANCE_API_URL');

    if (binanceWsUrl && binanceApiUrl) {
      const binance = new BinanceAdapter(binanceWsUrl, binanceApiUrl);
      binance.onTick((tick) => this.handleTick(tick));
      binance.onCandle((candle) => this.handleCandle(candle));
      this.adapters.set(Venue.BINANCE, binance);
      console.log('[MarketData] Binance adapter initialized');
    }

    // Add more adapters as needed (Coinbase, OANDA, etc.)
  }

  async connectAdapter(venue: Venue): Promise<void> {
    const adapter = this.adapters.get(venue);
    if (!adapter) {
      throw new Error(`Adapter for ${venue} not found`);
    }

    if (!adapter.isConnected()) {
      await adapter.connect();
      console.log(`[MarketData] Connected to ${venue}`);
    }
  }

  async disconnectAdapter(venue: Venue): Promise<void> {
    const adapter = this.adapters.get(venue);
    if (adapter && adapter.isConnected()) {
      await adapter.disconnect();
      console.log(`[MarketData] Disconnected from ${venue}`);
    }
  }

  async disconnectAll(): Promise<void> {
    for (const [venue, adapter] of this.adapters) {
      if (adapter.isConnected()) {
        await adapter.disconnect();
      }
    }
  }

  async subscribe(venue: Venue, symbols: string[]): Promise<void> {
    const adapter = this.adapters.get(venue);
    if (!adapter) {
      throw new Error(`Adapter for ${venue} not found`);
    }

    if (!adapter.isConnected()) {
      await adapter.connect();
    }

    await adapter.subscribe(symbols);
  }

  async unsubscribe(venue: Venue, symbols: string[]): Promise<void> {
    const adapter = this.adapters.get(venue);
    if (adapter && adapter.isConnected()) {
      await adapter.unsubscribe(symbols);
    }
  }

  async getSymbols(venue?: Venue, assetType?: AssetType): Promise<Symbol[]> {
    if (venue) {
      return this.symbolRepo.find({
        where: { venue, assetType, active: true },
      });
    }

    return this.symbolRepo.find({
      where: { assetType, active: true },
    });
  }

  async syncSymbols(venue: Venue): Promise<void> {
    const adapter = this.adapters.get(venue);
    if (!adapter) {
      throw new Error(`Adapter for ${venue} not found`);
    }

    const symbols = await adapter.getSymbols();
    
    for (const symbolInfo of symbols) {
      await this.symbolRepo.upsert(
        {
          symbol: symbolInfo.symbol,
          venue: symbolInfo.venue,
          assetType: symbolInfo.assetType,
          name: symbolInfo.name,
          tickSize: symbolInfo.tickSize,
          lotSize: symbolInfo.lotSize,
          minNotional: symbolInfo.minNotional,
          active: symbolInfo.active,
        },
        ['venue', 'symbol'],
      );
    }

    console.log(`[MarketData] Synced ${symbols.length} symbols from ${venue}`);
  }

  async getCandles(
    symbolId: string,
    timeframe: Timeframe,
    from: Date,
    to: Date,
  ): Promise<Candle[]> {
    return this.candleRepo.find({
      where: {
        symbolId,
        timeframe,
        timestamp: {
          $gte: from,
          $lte: to,
        } as any,
      },
      order: { timestamp: 'ASC' },
    });
  }

  async backfillCandles(
    symbolId: string,
    timeframe: string,
    from: Date,
    to: Date,
  ): Promise<void> {
    const symbol = await this.symbolRepo.findOne({ where: { id: symbolId } });
    if (!symbol) {
      throw new Error('Symbol not found');
    }

    const adapter = this.adapters.get(symbol.venue);
    if (!adapter) {
      throw new Error(`Adapter for ${symbol.venue} not found`);
    }

    const candles = await adapter.getCandles(symbol.symbol, timeframe, from, to);

    for (const candleData of candles) {
      await this.candleRepo.upsert(
        {
          symbolId: symbol.id,
          timestamp: candleData.timestamp,
          timeframe: timeframe as Timeframe,
          open: candleData.open,
          high: candleData.high,
          low: candleData.low,
          close: candleData.close,
          volume: candleData.volume,
        },
        ['symbolId', 'timeframe', 'timestamp'],
      );
    }

    console.log(
      `[MarketData] Backfilled ${candles.length} candles for ${symbol.symbol}`,
    );
  }

  private async handleTick(tickData: TickData): Promise<void> {
    // Find symbol
    const symbol = await this.symbolRepo.findOne({
      where: { symbol: tickData.symbol },
    });

    if (!symbol) return;

    // Save tick to database (optional, can be memory-only for performance)
    // Uncomment if you want to persist all ticks
    /*
    await this.tickRepo.save({
      symbolId: symbol.id,
      timestamp: tickData.timestamp,
      price: tickData.price,
      size: tickData.size,
      side: tickData.side as any,
    });
    */

    // Broadcast to callbacks
    this.tickCallbacks.forEach((cb) => cb(tickData));
  }

  private async handleCandle(candleData: CandleData): Promise<void> {
    const symbol = await this.symbolRepo.findOne({
      where: { symbol: candleData.symbol },
    });

    if (!symbol) return;

    // Save candle
    await this.candleRepo.upsert(
      {
        symbolId: symbol.id,
        timestamp: candleData.timestamp,
        timeframe: candleData.timeframe as Timeframe,
        open: candleData.open,
        high: candleData.high,
        low: candleData.low,
        close: candleData.close,
        volume: candleData.volume,
      },
      ['symbolId', 'timeframe', 'timestamp'],
    );

    // Broadcast to callbacks
    this.candleCallbacks.forEach((cb) => cb(candleData));
  }

  onTick(callback: (tick: TickData) => void): void {
    this.tickCallbacks.push(callback);
  }

  onCandle(callback: (candle: CandleData) => void): void {
    this.candleCallbacks.push(callback);
  }
}

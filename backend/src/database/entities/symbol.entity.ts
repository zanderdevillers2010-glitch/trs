import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

export enum AssetType {
  EQUITY = 'equity',
  CRYPTO = 'crypto',
  FX = 'fx',
  FUTURES = 'futures',
}

export enum Venue {
  ALPACA = 'alpaca',
  BINANCE = 'binance',
  COINBASE = 'coinbase',
  KRAKEN = 'kraken',
  OANDA = 'oanda',
  FINNHUB = 'finnhub',
  TWELVE_DATA = 'twelve_data',
}

@Entity('symbols')
@Index(['venue', 'symbol'], { unique: true })
export class Symbol {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 50 })
  @Index()
  symbol: string;

  @Column({ type: 'enum', enum: Venue })
  venue: Venue;

  @Column({ type: 'enum', enum: AssetType })
  assetType: AssetType;

  @Column({ type: 'varchar', length: 200, nullable: true })
  name: string;

  @Column({ type: 'decimal', precision: 20, scale: 8, default: 0.01 })
  tickSize: number;

  @Column({ type: 'decimal', precision: 20, scale: 8, default: 1 })
  lotSize: number;

  @Column({ type: 'decimal', precision: 20, scale: 8, nullable: true })
  minNotional: number;

  @Column({ type: 'boolean', default: true })
  active: boolean;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

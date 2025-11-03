import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export interface TradingRules {
  maxDailyLossPct: number;
  maxPositionSize: number;
  maxNotionalPerSymbol: number;
  tradingWindowStart: string; // HH:mm format
  tradingWindowEnd: string;
  allowedAssetTypes: string[];
}

@Entity('accounts')
export class Account {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  accountNumber: string;

  @Column({ type: 'decimal', precision: 20, scale: 2 })
  equity: number;

  @Column({ type: 'decimal', precision: 20, scale: 2 })
  cash: number;

  @Column({ type: 'decimal', precision: 20, scale: 2 })
  buyingPower: number;

  @Column({ type: 'decimal', precision: 20, scale: 2, default: 0 })
  dayLoss: number;

  @Column({ type: 'decimal', precision: 20, scale: 2, default: 0 })
  dayStartEquity: number;

  @Column({ type: 'boolean', default: false })
  lockedOut: boolean;

  @Column({ type: 'varchar', nullable: true })
  lockoutReason: string | null;

  @Column({ type: 'jsonb' })
  rules: TradingRules;

  @Column({ type: 'date', nullable: true })
  lastResetDate: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

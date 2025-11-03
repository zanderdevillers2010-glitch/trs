import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm';
import { Account } from './account.entity';
import { Symbol } from './symbol.entity';

export enum OrderSide {
  BUY = 'buy',
  SELL = 'sell',
}

export enum OrderType {
  MARKET = 'market',
  LIMIT = 'limit',
  STOP = 'stop',
  STOP_LIMIT = 'stop_limit',
}

export enum OrderStatus {
  NEW = 'new',
  PENDING = 'pending',
  PARTIALLY_FILLED = 'partially_filled',
  FILLED = 'filled',
  CANCELLED = 'cancelled',
  REJECTED = 'rejected',
  EXPIRED = 'expired',
}

export enum TimeInForce {
  DAY = 'day',
  GTC = 'gtc',
  IOC = 'ioc',
  FOK = 'fok',
}

@Entity('orders')
@Index(['accountId', 'status'])
@Index(['symbolId', 'status'])
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  accountId: string;

  @ManyToOne(() => Account)
  @JoinColumn({ name: 'accountId' })
  account: Account;

  @Column({ type: 'uuid' })
  symbolId: string;

  @ManyToOne(() => Symbol)
  @JoinColumn({ name: 'symbolId' })
  symbol: Symbol;

  @Column({ type: 'enum', enum: OrderSide })
  side: OrderSide;

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  quantity: number;

  @Column({ type: 'decimal', precision: 20, scale: 8, default: 0 })
  filledQuantity: number;

  @Column({ type: 'enum', enum: OrderType })
  type: OrderType;

  @Column({ type: 'decimal', precision: 20, scale: 8, nullable: true })
  limitPrice: number;

  @Column({ type: 'decimal', precision: 20, scale: 8, nullable: true })
  stopPrice: number;

  @Column({ type: 'decimal', precision: 20, scale: 8, nullable: true })
  takeProfitPrice: number;

  @Column({ type: 'decimal', precision: 20, scale: 8, nullable: true })
  stopLossPrice: number;

  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.NEW })
  @Index()
  status: OrderStatus;

  @Column({ type: 'enum', enum: TimeInForce, default: TimeInForce.DAY })
  timeInForce: TimeInForce;

  @Column({ type: 'decimal', precision: 20, scale: 8, nullable: true })
  avgFillPrice: number;

  @Column({ type: 'varchar', length: 500, nullable: true })
  rejectionReason: string;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  filledAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

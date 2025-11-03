import { Entity, Column, PrimaryGeneratedColumn, Index, ManyToOne, JoinColumn } from 'typeorm';
import { Symbol } from './symbol.entity';

export enum TickSide {
  BUY = 'buy',
  SELL = 'sell',
  UNKNOWN = 'unknown',
}

@Entity('ticks')
@Index(['symbolId', 'timestamp'])
export class Tick {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  symbolId: string;

  @ManyToOne(() => Symbol)
  @JoinColumn({ name: 'symbolId' })
  symbol: Symbol;

  @Column({ type: 'timestamptz' })
  @Index()
  timestamp: Date;

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  price: number;

  @Column({ type: 'decimal', precision: 30, scale: 8 })
  size: number;

  @Column({ type: 'enum', enum: TickSide, default: TickSide.UNKNOWN })
  side: TickSide;

  @Column({ type: 'varchar', length: 100, nullable: true })
  tradeId: string;
}

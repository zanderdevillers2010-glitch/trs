import { Entity, Column, PrimaryGeneratedColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm';
import { Account } from './account.entity';
import { Symbol } from './symbol.entity';

@Entity('positions')
@Index(['accountId', 'symbolId'], { unique: true })
export class Position {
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

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  quantity: number;

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  avgPrice: number;

  @Column({ type: 'decimal', precision: 20, scale: 2, default: 0 })
  unrealizedPnl: number;

  @Column({ type: 'decimal', precision: 20, scale: 2, default: 0 })
  realizedPnl: number;

  @Column({ type: 'decimal', precision: 20, scale: 8, nullable: true })
  currentPrice: number;

  @Column({ type: 'decimal', precision: 20, scale: 2, default: 0 })
  totalCost: number;

  @UpdateDateColumn()
  updatedAt: Date;
}

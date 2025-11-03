import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm';
import { Order } from './order.entity';

export enum Liquidity {
  MAKER = 'maker',
  TAKER = 'taker',
}

@Entity('fills')
@Index(['orderId', 'timestamp'])
export class Fill {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  orderId: string;

  @ManyToOne(() => Order)
  @JoinColumn({ name: 'orderId' })
  order: Order;

  @Column({ type: 'timestamptz' })
  @Index()
  timestamp: Date;

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  price: number;

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  quantity: number;

  @Column({ type: 'enum', enum: Liquidity, default: Liquidity.TAKER })
  liquidity: Liquidity;

  @Column({ type: 'decimal', precision: 20, scale: 8, default: 0 })
  commission: number;

  @CreateDateColumn()
  createdAt: Date;
}

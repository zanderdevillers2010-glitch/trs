import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Order,
  OrderStatus,
  OrderType,
  OrderSide,
  Fill,
  Position,
  Account,
  Symbol,
  Liquidity,
} from '../database/entities';
import { Tick } from '../adapters/base-adapter.interface';

export interface CreateOrderDto {
  accountId: string;
  symbolId: string;
  side: OrderSide;
  quantity: number;
  type: OrderType;
  limitPrice?: number;
  stopPrice?: number;
  takeProfitPrice?: number;
  stopLossPrice?: number;
}

@Injectable()
export class PaperBrokerService {
  private slippageBps = 5; // 0.05% slippage
  private commissionPerShare = 0.0; // Free for paper trading
  private latencyMs = 50; // Simulated latency

  constructor(
    @InjectRepository(Order)
    private orderRepo: Repository<Order>,
    @InjectRepository(Fill)
    private fillRepo: Repository<Fill>,
    @InjectRepository(Position)
    private positionRepo: Repository<Position>,
    @InjectRepository(Account)
    private accountRepo: Repository<Account>,
    @InjectRepository(Symbol)
    private symbolRepo: Repository<Symbol>,
  ) {}

  async createOrder(dto: CreateOrderDto): Promise<Order> {
    // Validate account
    const account = await this.accountRepo.findOne({
      where: { id: dto.accountId },
    });

    if (!account) {
      throw new Error('Account not found');
    }

    // Check if account is locked out
    if (account.lockedOut) {
      throw new Error(`Account locked: ${account.lockoutReason}`);
    }

    // Validate symbol
    const symbol = await this.symbolRepo.findOne({
      where: { id: dto.symbolId },
    });

    if (!symbol || !symbol.active) {
      throw new Error('Symbol not found or inactive');
    }

    // Risk checks
    await this.performRiskChecks(account, symbol, dto);

    // Create order
    const order = this.orderRepo.create({
      ...dto,
      status: OrderStatus.NEW,
      filledQuantity: 0,
      submittedAt: new Date(),
    });

    await this.orderRepo.save(order);

    // For market orders, attempt immediate fill
    if (dto.type === OrderType.MARKET) {
      // Will be filled on next tick
      order.status = OrderStatus.PENDING;
      await this.orderRepo.save(order);
    }

    return order;
  }

  private async performRiskChecks(
    account: Account,
    symbol: Symbol,
    dto: CreateOrderDto,
  ): Promise<void> {
    const rules = account.rules;

    // Check max position size
    const currentPosition = await this.positionRepo.findOne({
      where: { accountId: account.id, symbolId: symbol.id },
    });

    const currentQty = currentPosition?.quantity || 0;
    const newQty = dto.side === OrderSide.BUY 
      ? currentQty + dto.quantity 
      : currentQty - dto.quantity;

    if (Math.abs(newQty) > rules.maxPositionSize) {
      throw new Error(
        `Position size ${Math.abs(newQty)} exceeds max ${rules.maxPositionSize}`,
      );
    }

    // Check max notional per symbol
    const estimatedPrice = dto.limitPrice || 0; // Will use market price in real scenario
    const notional = dto.quantity * estimatedPrice;

    if (notional > rules.maxNotionalPerSymbol) {
      throw new Error(
        `Notional ${notional} exceeds max ${rules.maxNotionalPerSymbol}`,
      );
    }

    // Check trading window
    const now = new Date();
    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    
    if (
      currentTime < rules.tradingWindowStart ||
      currentTime > rules.tradingWindowEnd
    ) {
      throw new Error(
        `Trading outside allowed window ${rules.tradingWindowStart}-${rules.tradingWindowEnd}`,
      );
    }

    // Check buying power for buys
    if (dto.side === OrderSide.BUY) {
      const requiredCash = notional * 1.1; // Add 10% buffer
      if (account.buyingPower < requiredCash) {
        throw new Error(
          `Insufficient buying power. Required: ${requiredCash}, Available: ${account.buyingPower}`,
        );
      }
    }
  }

  async processTick(tick: Tick): Promise<void> {
    // Find symbol
    const symbol = await this.symbolRepo.findOne({
      where: { symbol: tick.symbol },
    });

    if (!symbol) return;

    // Find pending orders for this symbol
    const pendingOrders = await this.orderRepo.find({
      where: {
        symbolId: symbol.id,
        status: OrderStatus.PENDING,
      },
      relations: ['account'],
    });

    for (const order of pendingOrders) {
      await this.attemptFill(order, tick, symbol);
    }

    // Update positions with current price
    await this.updatePositionPrices(symbol.id, tick.price);
  }

  private async attemptFill(
    order: Order,
    tick: Tick,
    symbol: Symbol,
  ): Promise<void> {
    let fillPrice: number | null = null;

    switch (order.type) {
      case OrderType.MARKET:
        // Fill at tick price with slippage
        fillPrice = this.applySlippage(tick.price, order.side);
        break;

      case OrderType.LIMIT:
        // Fill if price crosses limit
        if (order.side === OrderSide.BUY && tick.price <= order.limitPrice!) {
          fillPrice = order.limitPrice!;
        } else if (order.side === OrderSide.SELL && tick.price >= order.limitPrice!) {
          fillPrice = order.limitPrice!;
        }
        break;

      case OrderType.STOP:
        // Trigger and fill at market if stop price crossed
        if (order.side === OrderSide.BUY && tick.price >= order.stopPrice!) {
          fillPrice = this.applySlippage(tick.price, order.side);
        } else if (order.side === OrderSide.SELL && tick.price <= order.stopPrice!) {
          fillPrice = this.applySlippage(tick.price, order.side);
        }
        break;

      case OrderType.STOP_LIMIT:
        // Trigger at stop, then behave like limit
        if (order.side === OrderSide.BUY && tick.price >= order.stopPrice!) {
          if (tick.price <= order.limitPrice!) {
            fillPrice = order.limitPrice!;
          }
        } else if (order.side === OrderSide.SELL && tick.price <= order.stopPrice!) {
          if (tick.price >= order.limitPrice!) {
            fillPrice = order.limitPrice!;
          }
        }
        break;
    }

    if (fillPrice !== null) {
      await this.executeFill(order, fillPrice, order.quantity - order.filledQuantity);
    }
  }

  private applySlippage(price: number, side: OrderSide): number {
    const slippageMultiplier = 1 + (this.slippageBps / 10000);
    return side === OrderSide.BUY
      ? price * slippageMultiplier
      : price / slippageMultiplier;
  }

  private async executeFill(
    order: Order,
    price: number,
    quantity: number,
  ): Promise<void> {
    // Create fill
    const fill = this.fillRepo.create({
      orderId: order.id,
      timestamp: new Date(),
      price,
      quantity,
      liquidity: Liquidity.TAKER,
      commission: quantity * this.commissionPerShare,
    });

    await this.fillRepo.save(fill);

    // Update order
    order.filledQuantity += quantity;
    order.avgFillPrice = await this.calculateAvgFillPrice(order.id);
    
    if (order.filledQuantity >= order.quantity) {
      order.status = OrderStatus.FILLED;
      order.filledAt = new Date();
    } else {
      order.status = OrderStatus.PARTIALLY_FILLED;
    }

    await this.orderRepo.save(order);

    // Update position
    await this.updatePosition(order, fill);

    // Update account
    await this.updateAccount(order, fill);
  }

  private async calculateAvgFillPrice(orderId: string): Promise<number> {
    const fills = await this.fillRepo.find({ where: { orderId } });
    
    const totalValue = fills.reduce((sum, f) => sum + f.price * f.quantity, 0);
    const totalQty = fills.reduce((sum, f) => sum + f.quantity, 0);
    
    return totalQty > 0 ? totalValue / totalQty : 0;
  }

  private async updatePosition(order: Order, fill: Fill): Promise<void> {
    let position = await this.positionRepo.findOne({
      where: {
        accountId: order.accountId,
        symbolId: order.symbolId,
      },
    });

    if (!position) {
      position = this.positionRepo.create({
        accountId: order.accountId,
        symbolId: order.symbolId,
        quantity: 0,
        avgPrice: 0,
        unrealizedPnl: 0,
        realizedPnl: 0,
        totalCost: 0,
      });
    }

    const fillValue = fill.price * fill.quantity;
    const sideMultiplier = order.side === OrderSide.BUY ? 1 : -1;

    if (position.quantity === 0) {
      // Opening new position
      position.quantity = fill.quantity * sideMultiplier;
      position.avgPrice = fill.price;
      position.totalCost = fillValue;
    } else if (
      (position.quantity > 0 && order.side === OrderSide.BUY) ||
      (position.quantity < 0 && order.side === OrderSide.SELL)
    ) {
      // Adding to position
      const newTotalCost = position.totalCost + fillValue;
      const newQty = position.quantity + fill.quantity * sideMultiplier;
      position.avgPrice = newTotalCost / Math.abs(newQty);
      position.quantity = newQty;
      position.totalCost = newTotalCost;
    } else {
      // Reducing or closing position
      const closingQty = Math.min(Math.abs(position.quantity), fill.quantity);
      const pnl = (fill.price - position.avgPrice) * closingQty * (position.quantity > 0 ? 1 : -1);
      
      position.realizedPnl += pnl;
      position.quantity += fill.quantity * sideMultiplier;
      
      if (position.quantity === 0) {
        position.avgPrice = 0;
        position.totalCost = 0;
      }
    }

    position.currentPrice = fill.price;
    await this.positionRepo.save(position);
  }

  private async updateAccount(order: Order, fill: Fill): Promise<void> {
    const account = await this.accountRepo.findOne({
      where: { id: order.accountId },
    });

    if (!account) return;

    const fillValue = fill.price * fill.quantity;
    const commission = fill.commission;

    if (order.side === OrderSide.BUY) {
      account.cash -= fillValue + commission;
      account.buyingPower -= fillValue + commission;
    } else {
      account.cash += fillValue - commission;
      account.buyingPower += fillValue - commission;
    }

    // Update equity (will be recalculated with position values)
    const positions = await this.positionRepo.find({
      where: { accountId: account.id },
    });

    const positionValue = positions.reduce(
      (sum, p) => sum + (p.currentPrice || 0) * p.quantity,
      0,
    );

    account.equity = account.cash + positionValue;

    // Check day loss
    if (account.dayStartEquity > 0) {
      const dayPnl = account.equity - account.dayStartEquity;
      const dayLossPct = (dayPnl / account.dayStartEquity) * 100;

      if (dayLossPct <= -account.rules.maxDailyLossPct) {
        account.lockedOut = true;
        account.lockoutReason = `Max daily loss of ${account.rules.maxDailyLossPct}% exceeded`;
      }
    }

    await this.accountRepo.save(account);
  }

  private async updatePositionPrices(
    symbolId: string,
    currentPrice: number,
  ): Promise<void> {
    const positions = await this.positionRepo.find({
      where: { symbolId },
    });

    for (const position of positions) {
      position.currentPrice = currentPrice;
      position.unrealizedPnl =
        (currentPrice - position.avgPrice) * position.quantity;
      await this.positionRepo.save(position);
    }
  }

  async cancelOrder(orderId: string): Promise<Order> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });

    if (!order) {
      throw new Error('Order not found');
    }

    if (
      order.status === OrderStatus.FILLED ||
      order.status === OrderStatus.CANCELLED
    ) {
      throw new Error(`Cannot cancel order with status ${order.status}`);
    }

    order.status = OrderStatus.CANCELLED;
    order.cancelledAt = new Date();

    return this.orderRepo.save(order);
  }

  async getOrders(accountId: string): Promise<Order[]> {
    return this.orderRepo.find({
      where: { accountId },
      relations: ['symbol'],
      order: { createdAt: 'DESC' },
    });
  }

  async getPositions(accountId: string): Promise<Position[]> {
    return this.positionRepo.find({
      where: { accountId },
      relations: ['symbol'],
    });
  }

  async getAccount(accountId: string): Promise<Account | null> {
    return this.accountRepo.findOne({ where: { id: accountId } });
  }
}

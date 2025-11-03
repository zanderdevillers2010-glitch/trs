import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Account, TradingRules } from '../database/entities';
import { PaperBrokerService } from '../broker/paper-broker.service';
import { MarketDataService } from '../market-data/market-data.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TradingService implements OnModuleInit {
  constructor(
    @InjectRepository(Account)
    private accountRepo: Repository<Account>,
    private brokerService: PaperBrokerService,
    private marketDataService: MarketDataService,
    private config: ConfigService,
  ) {}

  async onModuleInit() {
    // Wire up tick processing
    this.marketDataService.onTick(async (tick) => {
      await this.brokerService.processTick(tick);
    });
  }

  async createAccount(accountNumber: string, initialEquity?: number): Promise<Account> {
    const equity = initialEquity || parseFloat(this.config.get('INITIAL_EQUITY', '100000'));

    const defaultRules: TradingRules = {
      maxDailyLossPct: parseFloat(this.config.get('MAX_DAILY_LOSS_PCT', '5')),
      maxPositionSize: parseFloat(this.config.get('MAX_POSITION_SIZE', '1000')),
      maxNotionalPerSymbol: parseFloat(this.config.get('MAX_NOTIONAL_PER_SYMBOL', '100000')),
      tradingWindowStart: this.config.get('TRADING_WINDOW_START', '09:30'),
      tradingWindowEnd: this.config.get('TRADING_WINDOW_END', '16:00'),
      allowedAssetTypes: ['equity', 'crypto', 'fx'],
    };

    const account = this.accountRepo.create({
      accountNumber,
      equity,
      cash: equity,
      buyingPower: equity * 2, // 2x leverage for paper trading
      dayStartEquity: equity,
      lockedOut: false,
      rules: defaultRules,
      lastResetDate: new Date(),
    });

    return this.accountRepo.save(account);
  }

  async updateAccountRules(accountId: string, rules: Partial<TradingRules>): Promise<Account> {
    const account = await this.accountRepo.findOne({ where: { id: accountId } });
    
    if (!account) {
      throw new Error('Account not found');
    }

    account.rules = { ...account.rules, ...rules };
    return this.accountRepo.save(account);
  }

  async resetAccount(accountId: string): Promise<Account> {
    const account = await this.accountRepo.findOne({ where: { id: accountId } });
    
    if (!account) {
      throw new Error('Account not found');
    }

    const initialEquity = parseFloat(this.config.get('INITIAL_EQUITY', '100000'));

    account.equity = initialEquity;
    account.cash = initialEquity;
    account.buyingPower = initialEquity * 2;
    account.dayStartEquity = initialEquity;
    account.dayLoss = 0;
    account.lockedOut = false;
    account.lockoutReason = null;
    account.lastResetDate = new Date();

    return this.accountRepo.save(account);
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleDailyReset() {
    console.log('[Trading] Running daily reset...');
    
    const accounts = await this.accountRepo.find();

    for (const account of accounts) {
      account.dayStartEquity = account.equity;
      account.dayLoss = 0;
      account.lockedOut = false;
      account.lockoutReason = null;
      account.lastResetDate = new Date();
      await this.accountRepo.save(account);
    }

    console.log(`[Trading] Reset ${accounts.length} accounts`);
  }

  async getAccountStats(accountId: string): Promise<any> {
    const account = await this.brokerService.getAccount(accountId);
    const positions = await this.brokerService.getPositions(accountId);
    const orders = await this.brokerService.getOrders(accountId);

    if (!account) {
      throw new Error('Account not found');
    }

    const totalPositionValue = positions.reduce(
      (sum, p) => sum + (p.currentPrice || 0) * p.quantity,
      0,
    );

    const totalUnrealizedPnl = positions.reduce((sum, p) => sum + p.unrealizedPnl, 0);
    const totalRealizedPnl = positions.reduce((sum, p) => sum + p.realizedPnl, 0);

    const dayPnl = account.equity - account.dayStartEquity;
    const dayPnlPct = account.dayStartEquity > 0 
      ? (dayPnl / account.dayStartEquity) * 100 
      : 0;

    const filledOrders = orders.filter(o => o.status === 'filled');
    const winningTrades = filledOrders.filter(o => {
      // Simplified - would need to track per-trade P&L
      return true;
    }).length;

    return {
      account: {
        id: account.id,
        accountNumber: account.accountNumber,
        equity: account.equity,
        cash: account.cash,
        buyingPower: account.buyingPower,
        lockedOut: account.lockedOut,
        lockoutReason: account.lockoutReason,
      },
      stats: {
        totalPositionValue,
        totalUnrealizedPnl,
        totalRealizedPnl,
        dayPnl,
        dayPnlPct,
        dayStartEquity: account.dayStartEquity,
        positionCount: positions.length,
        orderCount: orders.length,
        filledOrderCount: filledOrders.length,
      },
      positions: positions.map(p => ({
        id: p.id,
        symbol: p.symbol,
        quantity: p.quantity,
        avgPrice: p.avgPrice,
        currentPrice: p.currentPrice,
        unrealizedPnl: p.unrealizedPnl,
        realizedPnl: p.realizedPnl,
        totalCost: p.totalCost,
      })),
      recentOrders: orders.slice(0, 10),
    };
  }
}

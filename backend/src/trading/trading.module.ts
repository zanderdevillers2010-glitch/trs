import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order, Fill, Position, Account, Symbol, Watchlist, Alert } from '../database/entities';
import { TradingController } from './trading.controller';
import { TradingService } from './trading.service';
import { BrokerModule } from '../broker/broker.module';
import { MarketDataModule } from '../market-data/market-data.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, Fill, Position, Account, Symbol, Watchlist, Alert]),
    BrokerModule,
    MarketDataModule,
  ],
  controllers: [TradingController],
  providers: [TradingService],
  exports: [TradingService],
})
export class TradingModule {}

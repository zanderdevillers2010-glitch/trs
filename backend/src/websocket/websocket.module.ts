import { Module } from '@nestjs/common';
import { TradingGateway } from './trading.gateway';
import { MarketDataModule } from '../market-data/market-data.module';
import { BrokerModule } from '../broker/broker.module';

@Module({
  imports: [MarketDataModule, BrokerModule],
  providers: [TradingGateway],
})
export class WebSocketModule {}

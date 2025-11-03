import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import * as entities from './database/entities';
import { MarketDataModule } from './market-data/market-data.module';
import { BrokerModule } from './broker/broker.module';
import { TradingModule } from './trading/trading.module';
import { WebSocketModule } from './websocket/websocket.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('DB_HOST'),
        port: config.get<number>('DB_PORT'),
        username: config.get<string>('DB_USERNAME'),
        password: config.get<string>('DB_PASSWORD'),
        database: config.get<string>('DB_DATABASE'),
        entities: [
          entities.Symbol,
          entities.Candle,
          entities.Tick,
          entities.Account,
          entities.Order,
          entities.Fill,
          entities.Position,
          entities.Watchlist,
          entities.Alert,
        ],
        synchronize: config.get('NODE_ENV') === 'development', // Only in dev!
        logging: config.get('NODE_ENV') === 'development',
      }),
    }),
    ScheduleModule.forRoot(),
    MarketDataModule,
    BrokerModule,
    TradingModule,
    WebSocketModule,
  ],
})
export class AppModule {}

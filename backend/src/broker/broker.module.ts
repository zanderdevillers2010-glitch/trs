import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order, Fill, Position, Account, Symbol } from '../database/entities';
import { PaperBrokerService } from './paper-broker.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, Fill, Position, Account, Symbol]),
  ],
  providers: [PaperBrokerService],
  exports: [PaperBrokerService],
})
export class BrokerModule {}

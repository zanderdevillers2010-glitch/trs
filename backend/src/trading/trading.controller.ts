import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { TradingService } from './trading.service';
import { PaperBrokerService, CreateOrderDto } from '../broker/paper-broker.service';
import { OrderSide, OrderType, TradingRules } from '../database/entities';

@Controller('trading')
export class TradingController {
  constructor(
    private tradingService: TradingService,
    private brokerService: PaperBrokerService,
  ) {}

  // Account Management
  @Post('accounts')
  async createAccount(
    @Body('accountNumber') accountNumber: string,
    @Body('initialEquity') initialEquity?: number,
  ) {
    return this.tradingService.createAccount(accountNumber, initialEquity);
  }

  @Get('accounts/:accountId')
  async getAccount(@Param('accountId') accountId: string) {
    return this.brokerService.getAccount(accountId);
  }

  @Get('accounts/:accountId/stats')
  async getAccountStats(@Param('accountId') accountId: string) {
    return this.tradingService.getAccountStats(accountId);
  }

  @Put('accounts/:accountId/rules')
  async updateRules(
    @Param('accountId') accountId: string,
    @Body() rules: Partial<TradingRules>,
  ) {
    return this.tradingService.updateAccountRules(accountId, rules);
  }

  @Post('accounts/:accountId/reset')
  async resetAccount(@Param('accountId') accountId: string) {
    return this.tradingService.resetAccount(accountId);
  }

  // Order Management
  @Post('orders')
  async createOrder(@Body() dto: CreateOrderDto) {
    return this.brokerService.createOrder(dto);
  }

  @Get('orders')
  async getOrders(@Query('accountId') accountId: string) {
    return this.brokerService.getOrders(accountId);
  }

  @Delete('orders/:orderId')
  async cancelOrder(@Param('orderId') orderId: string) {
    return this.brokerService.cancelOrder(orderId);
  }

  // Position Management
  @Get('positions')
  async getPositions(@Query('accountId') accountId: string) {
    return this.brokerService.getPositions(accountId);
  }
}

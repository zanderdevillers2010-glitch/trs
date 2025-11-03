import { Controller, Get, Post, Query, Param, Body } from '@nestjs/common';
import { MarketDataService } from './market-data.service';
import { Venue, AssetType, Timeframe } from '../database/entities';

@Controller('market-data')
export class MarketDataController {
  constructor(private marketDataService: MarketDataService) {}

  @Get('symbols')
  async getSymbols(
    @Query('venue') venue?: Venue,
    @Query('assetType') assetType?: AssetType,
  ) {
    return this.marketDataService.getSymbols(venue, assetType);
  }

  @Post('symbols/sync')
  async syncSymbols(@Body('venue') venue: Venue) {
    await this.marketDataService.syncSymbols(venue);
    return { message: `Symbols synced for ${venue}` };
  }

  @Post('subscribe')
  async subscribe(
    @Body('venue') venue: Venue,
    @Body('symbols') symbols: string[],
  ) {
    await this.marketDataService.subscribe(venue, symbols);
    return { message: `Subscribed to ${symbols.length} symbols on ${venue}` };
  }

  @Post('unsubscribe')
  async unsubscribe(
    @Body('venue') venue: Venue,
    @Body('symbols') symbols: string[],
  ) {
    await this.marketDataService.unsubscribe(venue, symbols);
    return { message: `Unsubscribed from ${symbols.length} symbols on ${venue}` };
  }

  @Get('candles/:symbolId')
  async getCandles(
    @Param('symbolId') symbolId: string,
    @Query('timeframe') timeframe: Timeframe,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.marketDataService.getCandles(
      symbolId,
      timeframe,
      new Date(from),
      new Date(to),
    );
  }

  @Post('candles/backfill')
  async backfillCandles(
    @Body('symbolId') symbolId: string,
    @Body('timeframe') timeframe: string,
    @Body('from') from: string,
    @Body('to') to: string,
  ) {
    await this.marketDataService.backfillCandles(
      symbolId,
      timeframe,
      new Date(from),
      new Date(to),
    );
    return { message: 'Backfill completed' };
  }
}

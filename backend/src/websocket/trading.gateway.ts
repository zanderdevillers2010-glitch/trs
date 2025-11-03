import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { MarketDataService } from '../market-data/market-data.service';
import { Venue } from '../database/entities';

interface SubscriptionRequest {
  venue: Venue;
  symbols: string[];
}

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class TradingGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private clientSubscriptions: Map<string, Set<string>> = new Map();

  constructor(private marketDataService: MarketDataService) {}

  afterInit(server: Server) {
    console.log('[WebSocket] Gateway initialized');

    // Wire up market data to WebSocket broadcasts
    this.marketDataService.onTick((tick) => {
      this.server.emit('tick', tick);
    });

    this.marketDataService.onCandle((candle) => {
      this.server.emit('candle', candle);
    });
  }

  handleConnection(client: Socket) {
    console.log(`[WebSocket] Client connected: ${client.id}`);
    this.clientSubscriptions.set(client.id, new Set());
  }

  handleDisconnect(client: Socket) {
    console.log(`[WebSocket] Client disconnected: ${client.id}`);
    this.clientSubscriptions.delete(client.id);
  }

  @SubscribeMessage('subscribe')
  async handleSubscribe(
    @MessageBody() data: SubscriptionRequest,
    @ConnectedSocket() client: Socket,
  ) {
    try {
      const { venue, symbols } = data;
      
      await this.marketDataService.subscribe(venue, symbols);

      const clientSubs = this.clientSubscriptions.get(client.id);
      symbols.forEach(s => clientSubs?.add(`${venue}:${s}`));

      client.emit('subscribed', { venue, symbols });
      console.log(`[WebSocket] Client ${client.id} subscribed to ${symbols.length} symbols on ${venue}`);
    } catch (error) {
      client.emit('error', { message: error.message });
    }
  }

  @SubscribeMessage('unsubscribe')
  async handleUnsubscribe(
    @MessageBody() data: SubscriptionRequest,
    @ConnectedSocket() client: Socket,
  ) {
    try {
      const { venue, symbols } = data;
      
      await this.marketDataService.unsubscribe(venue, symbols);

      const clientSubs = this.clientSubscriptions.get(client.id);
      symbols.forEach(s => clientSubs?.delete(`${venue}:${s}`));

      client.emit('unsubscribed', { venue, symbols });
      console.log(`[WebSocket] Client ${client.id} unsubscribed from ${symbols.length} symbols on ${venue}`);
    } catch (error) {
      client.emit('error', { message: error.message });
    }
  }

  // Broadcast order updates
  broadcastOrderUpdate(accountId: string, order: any) {
    this.server.emit('order', { accountId, order });
  }

  // Broadcast position updates
  broadcastPositionUpdate(accountId: string, position: any) {
    this.server.emit('position', { accountId, position });
  }

  // Broadcast risk alerts
  broadcastRiskAlert(accountId: string, alert: any) {
    this.server.emit('risk', { accountId, alert });
  }
}

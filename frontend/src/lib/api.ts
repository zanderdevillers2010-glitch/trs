import axios from 'axios';

const client = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

export const api = {
  // Account
  createAccount: async (accountNumber: string, initialEquity: number) => {
    const { data } = await client.post('/trading/accounts', { accountNumber, initialEquity });
    return data;
  },

  getAccount: async (accountId: string) => {
    const { data } = await client.get(`/trading/accounts/${accountId}`);
    return data;
  },

  getAccountStats: async (accountId: string) => {
    const { data } = await client.get(`/trading/accounts/${accountId}/stats`);
    return data;
  },

  resetAccount: async (accountId: string) => {
    const { data } = await client.post(`/trading/accounts/${accountId}/reset`);
    return data;
  },

  // Orders
  createOrder: async (order: any) => {
    const { data } = await client.post('/trading/orders', order);
    return data;
  },

  getOrders: async (accountId: string) => {
    const { data } = await client.get('/trading/orders', { params: { accountId } });
    return data;
  },

  cancelOrder: async (orderId: string) => {
    const { data } = await client.delete(`/trading/orders/${orderId}`);
    return data;
  },

  // Positions
  getPositions: async (accountId: string) => {
    const { data } = await client.get('/trading/positions', { params: { accountId } });
    return data;
  },

  // Market Data
  getSymbols: async (venue?: string, assetType?: string) => {
    const { data } = await client.get('/market-data/symbols', { params: { venue, assetType } });
    return data;
  },

  syncSymbols: async (venue: string) => {
    const { data } = await client.post('/market-data/symbols/sync', { venue });
    return data;
  },

  subscribe: async (venue: string, symbols: string[]) => {
    const { data } = await client.post('/market-data/subscribe', { venue, symbols });
    return data;
  },

  unsubscribe: async (venue: string, symbols: string[]) => {
    const { data } = await client.post('/market-data/unsubscribe', { venue, symbols });
    return data;
  },

  getCandles: async (symbolId: string, timeframe: string, from: string, to: string) => {
    const { data } = await client.get(`/market-data/candles/${symbolId}`, {
      params: { timeframe, from, to },
    });
    return data;
  },
};

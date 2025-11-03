import { create } from 'zustand';

interface Tick {
  symbol: string;
  timestamp: Date;
  price: number;
  size: number;
  side?: 'buy' | 'sell' | 'unknown';
}

interface Quote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  timestamp: Date;
}

interface MarketDataStore {
  quotes: Map<string, Quote>;
  subscribedSymbols: Set<string>;
  updateQuote: (symbol: string, tick: Tick) => void;
  subscribe: (symbol: string) => void;
  unsubscribe: (symbol: string) => void;
}

export const useMarketDataStore = create<MarketDataStore>((set) => ({
  quotes: new Map(),
  subscribedSymbols: new Set(),
  
  updateQuote: (symbol, tick) =>
    set((state) => {
      const quotes = new Map(state.quotes);
      const existing = quotes.get(symbol);
      
      const change = existing ? tick.price - existing.price : 0;
      const changePercent = existing && existing.price > 0 
        ? (change / existing.price) * 100 
        : 0;

      quotes.set(symbol, {
        symbol,
        price: tick.price,
        change,
        changePercent,
        timestamp: tick.timestamp,
      });

      return { quotes };
    }),

  subscribe: (symbol) =>
    set((state) => ({
      subscribedSymbols: new Set(state.subscribedSymbols).add(symbol),
    })),

  unsubscribe: (symbol) =>
    set((state) => {
      const subscribedSymbols = new Set(state.subscribedSymbols);
      subscribedSymbols.delete(symbol);
      return { subscribedSymbols };
    }),
}));

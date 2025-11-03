import { create } from 'zustand';

interface Account {
  id: string;
  accountNumber: string;
  equity: number;
  cash: number;
  buyingPower: number;
  lockedOut: boolean;
  lockoutReason?: string;
}

interface AccountStore {
  account: Account | null;
  setAccount: (account: Account) => void;
  updateAccount: (updates: Partial<Account>) => void;
}

export const useAccountStore = create<AccountStore>((set) => ({
  account: null,
  setAccount: (account) => set({ account }),
  updateAccount: (updates) =>
    set((state) => ({
      account: state.account ? { ...state.account, ...updates } : null,
    })),
}));

export type TransactionDirection = 'in' | 'out';

export type WalletFilter = 'all' | 'in' | 'out';

export type WalletTab = 'home' | 'yield';

export interface StarTransaction {
  id: string;
  direction: TransactionDirection;
  title: string;
  subtitle: string;
  amount: number;
  createdAt: string; // ISO string
  counterparty?: string;
}

export interface TelegramUserProfile {
  id: number | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  photoUrl: string | null;
  isTelegramEnv: boolean;
}

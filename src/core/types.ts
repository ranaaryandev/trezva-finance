export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD';

export type AccountType = 'cash' | 'bank' | 'savings' | 'credit' | 'wallet' | 'custom';

export type CategoryKind = 'expense' | 'income';

export type TransactionType = 'expense' | 'income';

export type PersonDirection =
  | 'spent_on_them'
  | 'they_spent_on_me'
  | 'lent'
  | 'borrowed'
  | 'pocket_money';

export type RecurringKind = 'bill' | 'subscription' | 'salary' | 'payment';
export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export interface UserProfile {
  displayName: string;
  currency: CurrencyCode;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  initialBalancePaise: number;
  adjustmentPaise: number;
  currency: CurrencyCode;
  archived: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  isDefault: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amountPaise: number;
  currency: CurrencyCode;
  categoryId: string;
  accountId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  description: string;
  notes: string;
  tags: string[];
  receiptDataUrl?: string;
  receiptName?: string;
  recurringId?: string;
  createdAt: string;
}

export interface Transfer {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amountPaise: number;
  date: string;
  notes: string;
  createdAt: string;
}

export interface Budget {
  id: string;
  categoryId: string; // '__ALL__' or Category.id
  month: string;      // YYYY-MM or '__RECURRING_MONTHLY__'
  limitPaise: number;
}

export interface RecurringRule {
  id: string;
  name: string;
  kind: RecurringKind;
  txType: TransactionType;
  amountPaise: number;
  categoryId: string;
  accountId: string;
  frequency: RecurringFrequency;
  intervalDays: number;
  nextDueDate: string;
  active: boolean;
  processedOccurrences: string[];
}

export interface GoalContribution {
  id: string;
  amountPaise: number;
  date: string;
  note: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetPaise: number;
  savedPaise: number;
  targetDate: string;
  accountId: string;
  contributions: GoalContribution[];
  createdAt: string;
}

export interface PersonEntry {
  id: string;
  who: string;
  dir: PersonDirection;
  amountPaise: number;
  accountId: string;
  note: string;
  date: string;
}

export interface CigaretteLog {
  id: string;
  count: number;
  costPaise: number;
  accountId: string;
  date: string;
}

export interface NetWorthItem {
  id: string;
  name: string;
  kind: 'asset' | 'liability';
  category: string;
  valuePaise: number;
  notes: string;
  updatedAt: string;
}

export interface NoSpendChallenge {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  completedDates: string[];
  notes: string;
}

export interface TransactionTemplate {
  id: string;
  name: string;
  type: TransactionType;
  amountPaise: number;
  categoryId: string;
  accountId: string;
  description: string;
  tags: string[];
}

export interface AppSettings {
  theme: 'auto' | 'light' | 'dark';
  currencyDecimals: 'auto' | 'whole' | 'minor';
  cigDailyLimit: number;
  autoLockMinutes: 0 | 5 | 15 | 30;
  exchangeRatesToInr: Record<CurrencyCode, number>;
  notifications: {
    enabled: boolean;
    budgetAlerts: boolean;
    recurringAlerts: boolean;
    goalAlerts: boolean;
  };
}

export interface TrezvaVault {
  version: 2;
  profile: UserProfile;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  transfers: Transfer[];
  budgets: Budget[];
  recurring: RecurringRule[];
  goals: SavingsGoal[];
  people: PersonEntry[];
  cigarettes: CigaretteLog[];
  netWorthItems: NetWorthItem[];
  challenges: NoSpendChallenge[];
  templates: TransactionTemplate[];
  settings: AppSettings;
}

export interface EncryptedEnvelope {
  v: number;
  s: string;
  iv: string;
  ct: string;
}

import { DEFAULT_EXCHANGE_RATES_TO_INR, toMinorUnits } from './money';
import { addDays, getLocalDateStr, getLocalMonthStr } from './dates';
import type { Account, Category, CurrencyCode, TrezvaVault } from './types';

export const VAULT_SCHEMA_VERSION = 2;

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now().toString(36)}_${hex}`;
}

export const DEFAULT_CATEGORIES: Category[] = [
  // Expenses (12)
  { id: 'cat_exp_food', name: 'Food', kind: 'expense', icon: 'utensils', color: '#E07A2F', isDefault: true },
  { id: 'cat_exp_transport', name: 'Transport', kind: 'expense', icon: 'car', color: '#3B82F6', isDefault: true },
  { id: 'cat_exp_shopping', name: 'Shopping', kind: 'expense', icon: 'shopping-bag', color: '#EC4899', isDefault: true },
  { id: 'cat_exp_entertainment', name: 'Entertainment', kind: 'expense', icon: 'film', color: '#8B5CF6', isDefault: true },
  { id: 'cat_exp_education', name: 'Education', kind: 'expense', icon: 'graduation-cap', color: '#0EA5E9', isDefault: true },
  { id: 'cat_exp_health', name: 'Health', kind: 'expense', icon: 'heart-pulse', color: '#10B981', isDefault: true },
  { id: 'cat_exp_bills', name: 'Bills', kind: 'expense', icon: 'receipt', color: '#F59E0B', isDefault: true },
  { id: 'cat_exp_rent', name: 'Rent', kind: 'expense', icon: 'home', color: '#6366F1', isDefault: true },
  { id: 'cat_exp_travel', name: 'Travel', kind: 'expense', icon: 'plane', color: '#06B6D4', isDefault: true },
  { id: 'cat_exp_personal', name: 'Personal care', kind: 'expense', icon: 'sparkles', color: '#D946EF', isDefault: true },
  { id: 'cat_exp_subscriptions', name: 'Subscriptions', kind: 'expense', icon: 'repeat', color: '#F97316', isDefault: true },
  { id: 'cat_exp_other', name: 'Other', kind: 'expense', icon: 'tag', color: '#64748B', isDefault: true },
  // Income (7)
  { id: 'cat_inc_salary', name: 'Salary', kind: 'income', icon: 'briefcase', color: '#18875C', isDefault: true },
  { id: 'cat_inc_freelancing', name: 'Freelancing', kind: 'income', icon: 'laptop', color: '#059669', isDefault: true },
  { id: 'cat_inc_business', name: 'Business', kind: 'income', icon: 'building', color: '#0D9488', isDefault: true },
  { id: 'cat_inc_allowance', name: 'Allowance', kind: 'income', icon: 'wallet', color: '#2563EB', isDefault: true },
  { id: 'cat_inc_investments', name: 'Investments', kind: 'income', icon: 'trending-up', color: '#7C3AED', isDefault: true },
  { id: 'cat_inc_gifts', name: 'Gifts', kind: 'income', icon: 'gift', color: '#DB2777', isDefault: true },
  { id: 'cat_inc_other', name: 'Other', kind: 'income', icon: 'circle-dot', color: '#64748B', isDefault: true }
];

export function createDefaultAccounts(currency: CurrencyCode = 'INR'): Account[] {
  const now = getLocalDateStr();
  return [
    {
      id: 'acc_cash',
      name: 'Cash Wallet',
      type: 'cash',
      initialBalancePaise: 0,
      adjustmentPaise: 0,
      currency,
      archived: false,
      createdAt: now
    },
    {
      id: 'acc_bank',
      name: 'Primary Bank',
      type: 'bank',
      initialBalancePaise: 0,
      adjustmentPaise: 0,
      currency,
      archived: false,
      createdAt: now
    }
  ];
}

export function createEmptyVault(
  displayName: string = 'Personal Ledger',
  currency: CurrencyCode = 'INR'
): TrezvaVault {
  return {
    version: VAULT_SCHEMA_VERSION,
    profile: {
      displayName: displayName.trim() || 'Personal Ledger',
      currency,
      onboardingCompleted: false,
      createdAt: getLocalDateStr()
    },
    accounts: createDefaultAccounts(currency),
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    transactions: [],
    transfers: [],
    budgets: [],
    recurring: [],
    goals: [],
    people: [],
    cigarettes: [],
    netWorthItems: [],
    challenges: [],
    templates: [],
    settings: {
      theme: 'auto',
      currencyDecimals: 'auto',
      cigDailyLimit: 0,
      autoLockMinutes: 15,
      exchangeRatesToInr: { ...DEFAULT_EXCHANGE_RATES_TO_INR },
      notifications: {
        enabled: false,
        budgetAlerts: true,
        recurringAlerts: true,
        goalAlerts: true
      }
    }
  };
}

/**
 * Isolated guest/demo dataset — loaded ONLY when the user explicitly selects Guest Demo Mode.
 * Never persisted to a real user's encrypted vault unless they choose to keep/export it.
 */
export function createGuestDemoVault(): TrezvaVault {
  const today = getLocalDateStr();
  const thisMonth = getLocalMonthStr();
  const prevMonthDate = addDays(`${thisMonth}-01`, -15);
  const prevMonth = prevMonthDate.slice(0, 7);

  const vault = createEmptyVault('Guest Demo', 'INR');
  vault.profile.onboardingCompleted = true;
  vault.accounts = [
    { id: 'acc_cash', name: 'Cash Wallet', type: 'cash', initialBalancePaise: toMinorUnits(4500), adjustmentPaise: 0, currency: 'INR', archived: false, createdAt: today },
    { id: 'acc_bank', name: 'HDFC Savings', type: 'bank', initialBalancePaise: toMinorUnits(42000), adjustmentPaise: 0, currency: 'INR', archived: false, createdAt: today },
    { id: 'acc_upi', name: 'UPI Wallet', type: 'wallet', initialBalancePaise: toMinorUnits(3500), adjustmentPaise: 0, currency: 'INR', archived: false, createdAt: today }
  ];

  vault.transactions = [
    { id: 'tx_demo_1', type: 'income', amountPaise: toMinorUnits(75000), currency: 'INR', categoryId: 'cat_inc_salary', accountId: 'acc_bank', date: `${thisMonth}-01`, time: '09:30', description: 'Monthly Salary', notes: 'Direct deposit', tags: ['salary'], createdAt: today },
    { id: 'tx_demo_2', type: 'expense', amountPaise: toMinorUnits(16500), currency: 'INR', categoryId: 'cat_exp_rent', accountId: 'acc_bank', date: `${thisMonth}-02`, time: '10:15', description: 'Apartment Rent', notes: '', tags: ['housing'], createdAt: today },
    { id: 'tx_demo_3', type: 'expense', amountPaise: toMinorUnits(2450), currency: 'INR', categoryId: 'cat_exp_food', accountId: 'acc_upi', date: addDays(today, -2), time: '20:10', description: 'Weekly Groceries', notes: 'Fresh produce & staples', tags: ['groceries'], createdAt: today },
    { id: 'tx_demo_4', type: 'expense', amountPaise: toMinorUnits(680), currency: 'INR', categoryId: 'cat_exp_transport', accountId: 'acc_cash', date: addDays(today, -1), time: '18:20', description: 'Metro & Auto', notes: '', tags: ['commute'], createdAt: today },
    { id: 'tx_demo_5', type: 'expense', amountPaise: toMinorUnits(649), currency: 'INR', categoryId: 'cat_exp_subscriptions', accountId: 'acc_bank', date: `${thisMonth}-05`, time: '08:00', description: 'Streaming Plan', notes: '', tags: ['media'], createdAt: today },
    { id: 'tx_demo_6', type: 'income', amountPaise: toMinorUnits(12000), currency: 'INR', categoryId: 'cat_inc_freelancing', accountId: 'acc_bank', date: addDays(today, -4), time: '16:40', description: 'UI Consulting Sprint', notes: 'Invoice #104', tags: ['freelance'], createdAt: today },
    { id: 'tx_demo_7', type: 'income', amountPaise: toMinorUnits(72000), currency: 'INR', categoryId: 'cat_inc_salary', accountId: 'acc_bank', date: `${prevMonth}-01`, time: '09:30', description: 'Previous Salary', notes: '', tags: ['salary'], createdAt: today },
    { id: 'tx_demo_8', type: 'expense', amountPaise: toMinorUnits(16500), currency: 'INR', categoryId: 'cat_exp_rent', accountId: 'acc_bank', date: `${prevMonth}-02`, time: '10:00', description: 'Apartment Rent', notes: '', tags: ['housing'], createdAt: today },
    { id: 'tx_demo_9', type: 'expense', amountPaise: toMinorUnits(4200), currency: 'INR', categoryId: 'cat_exp_food', accountId: 'acc_upi', date: `${prevMonth}-14`, time: '19:30', description: 'Groceries & Dining', notes: '', tags: [], createdAt: today }
  ];

  vault.transfers = [
    { id: 'tr_demo_1', fromAccountId: 'acc_bank', toAccountId: 'acc_upi', amountPaise: toMinorUnits(5000), date: `${thisMonth}-03`, notes: 'Monthly UPI top-up', createdAt: today }
  ];

  vault.budgets = [
    { id: 'bud_demo_all', categoryId: '__ALL__', month: thisMonth, limitPaise: toMinorUnits(35000) },
    { id: 'bud_demo_food', categoryId: 'cat_exp_food', month: thisMonth, limitPaise: toMinorUnits(8000) }
  ];

  vault.recurring = [
    {
      id: 'rec_demo_1',
      name: 'Broadband Fiber',
      kind: 'bill',
      txType: 'expense',
      amountPaise: toMinorUnits(999),
      categoryId: 'cat_exp_bills',
      accountId: 'acc_bank',
      frequency: 'monthly',
      intervalDays: 30,
      nextDueDate: today,
      active: true,
      processedOccurrences: []
    },
    {
      id: 'rec_demo_2',
      name: 'Cloud Backup',
      kind: 'subscription',
      txType: 'expense',
      amountPaise: toMinorUnits(199),
      categoryId: 'cat_exp_subscriptions',
      accountId: 'acc_bank',
      frequency: 'monthly',
      intervalDays: 30,
      nextDueDate: addDays(today, 5),
      active: true,
      processedOccurrences: []
    }
  ];

  vault.goals = [
    {
      id: 'goal_demo_1',
      name: 'Emergency Fund (6 Months)',
      targetPaise: toMinorUnits(200000),
      savedPaise: toMinorUnits(85000),
      targetDate: addDays(today, 240),
      accountId: 'acc_bank',
      contributions: [
        { id: 'gc_1', amountPaise: toMinorUnits(85000), date: `${prevMonth}-20`, note: 'Initial reserve' }
      ],
      createdAt: today
    }
  ];

  vault.people = [
    { id: 'ppl_demo_1', who: 'Aarav', dir: 'spent_on_them', amountPaise: toMinorUnits(650), accountId: 'acc_upi', note: 'Dinner split', date: addDays(today, -3) },
    { id: 'ppl_demo_2', who: 'Meera', dir: 'lent', amountPaise: toMinorUnits(1500), accountId: 'acc_cash', note: 'Train ticket', date: addDays(today, -5) }
  ];

  vault.netWorthItems = [
    { id: 'nw_demo_1', name: 'Index Mutual Fund (Estimate)', kind: 'asset', category: 'Investments', valuePaise: toMinorUnits(145000), notes: 'Manual quarterly estimate', updatedAt: today },
    { id: 'nw_demo_2', name: 'Education Loan Remaining', kind: 'liability', category: 'Loans', valuePaise: toMinorUnits(60000), notes: 'Manual estimate', updatedAt: today }
  ];

  vault.challenges = [
    { id: 'ch_demo_1', name: 'Zero Food Delivery Week', startDate: addDays(today, -3), endDate: addDays(today, 3), completedDates: [addDays(today, -3), addDays(today, -2)], notes: 'Cook at home' }
  ];

  vault.templates = [
    { id: 'tpl_demo_1', name: 'Morning Coffee', type: 'expense', amountPaise: toMinorUnits(150), categoryId: 'cat_exp_food', accountId: 'acc_upi', description: 'Coffee', tags: ['daily'] }
  ];

  return vault;
}

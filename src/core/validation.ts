import {
  DEFAULT_CATEGORIES,
  VAULT_SCHEMA_VERSION,
  createEmptyVault,
  generateId
} from './defaults';
import { getLocalDateStr, getLocalMonthStr, isValidDateStr, isValidMonthStr } from './dates';
import { DEFAULT_EXCHANGE_RATES_TO_INR, toMinorUnits } from './money';
import type {
  CurrencyCode,
  PersonDirection,
  RecurringFrequency,
  RecurringKind,
  TrezvaVault
} from './types';

const VALID_CURRENCIES: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];
const VALID_ACCOUNT_TYPES = ['cash', 'bank', 'savings', 'credit', 'wallet', 'custom'] as const;
const VALID_PERSON_DIRS: PersonDirection[] = [
  'spent_on_them',
  'they_spent_on_me',
  'lent',
  'borrowed',
  'pocket_money'
];
const VALID_REC_KINDS: RecurringKind[] = ['bill', 'subscription', 'salary', 'payment'];
const VALID_REC_FREQS: RecurringFrequency[] = ['daily', 'weekly', 'monthly', 'yearly', 'custom'];

function cleanStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function isPositiveInt(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val > 0;
}

function isNonNegativeInt(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 0;
}

/**
 * Migrate legacy single-file v1 vault into v2 integer-paise TrezvaVault.
 */
export function migrateLegacyV1ToV2(v1: Record<string, unknown>): TrezvaVault {
  const vault = createEmptyVault('Personal Ledger', 'INR');
  vault.profile.onboardingCompleted = true;

  const catByName = new Map<string, string>();
  for (const c of vault.categories) {
    if (c.kind === 'expense') catByName.set(c.name.toLowerCase(), c.id);
  }
  const mapLegacyCat = (name: unknown, type: 'expense' | 'income'): string => {
    if (type === 'income') return 'cat_inc_other';
    if (typeof name === 'string') {
      if (name === 'Fun') return 'cat_exp_entertainment';
      const found = catByName.get(name.trim().toLowerCase());
      if (found) return found;
    }
    return 'cat_exp_other';
  };

  if (Array.isArray(v1.e)) {
    for (const item of v1.e) {
      if (!item || typeof item !== 'object') throw new Error('Corrupt legacy v1 expense item.');
      const rec = item as Record<string, unknown>;
      const amt = Number(rec.a);
      const t = rec.t === 'i' ? 'income' : rec.t === 'e' ? 'expense' : null;
      if (!t || !Number.isFinite(amt) || amt <= 0 || !isValidDateStr(rec.d)) {
        throw new Error('Invalid legacy v1 expense record.');
      }
      vault.transactions.push({
        id: cleanStr(rec.id, 60) || generateId('tx'),
        type: t,
        amountPaise: toMinorUnits(amt),
        currency: 'INR',
        categoryId: mapLegacyCat(rec.c, t),
        accountId: 'acc_cash',
        date: rec.d,
        time: '12:00',
        description: cleanStr(rec.n, 200) || (typeof rec.c === 'string' ? rec.c : 'Transaction'),
        notes: '',
        tags: [],
        createdAt: rec.d
      });
    }
  }

  if (Array.isArray(v1.p)) {
    for (const item of v1.p) {
      if (!item || typeof item !== 'object') throw new Error('Corrupt legacy v1 people item.');
      const rec = item as Record<string, unknown>;
      const amt = Number(rec.a);
      const who = cleanStr(rec.who, 100);
      const dir = rec.dir as PersonDirection;
      if (!who || !VALID_PERSON_DIRS.includes(dir) || !Number.isFinite(amt) || amt <= 0 || !isValidDateStr(rec.d)) {
        throw new Error('Invalid legacy v1 people record.');
      }
      vault.people.push({
        id: cleanStr(rec.id, 60) || generateId('ppl'),
        who,
        dir,
        amountPaise: toMinorUnits(amt),
        accountId: 'acc_cash',
        note: cleanStr(rec.n, 300),
        date: rec.d
      });
    }
  }

  if (Array.isArray(v1.c)) {
    for (const item of v1.c) {
      if (!item || typeof item !== 'object') throw new Error('Corrupt legacy v1 cigarette item.');
      const rec = item as Record<string, unknown>;
      const count = Number(rec.n);
      const cost = Number(rec.a);
      if (!Number.isInteger(count) || count < 1 || !Number.isFinite(cost) || cost < 0 || !isValidDateStr(rec.d)) {
        throw new Error('Invalid legacy v1 cigarette record.');
      }
      vault.cigarettes.push({
        id: cleanStr(rec.id, 60) || generateId('cig'),
        count,
        costPaise: toMinorUnits(cost),
        accountId: 'acc_cash',
        date: rec.d
      });
    }
  }

  const oVal = Number(v1.o || 0);
  if (Number.isFinite(oVal) && oVal !== 0) {
    vault.accounts[0].adjustmentPaise = toMinorUnits(oVal);
  }

  const curMonth = getLocalMonthStr();
  if (Array.isArray(v1.budgets)) {
    for (const item of v1.budgets) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const limit = Number(rec.limit);
      if (!Number.isFinite(limit) || limit <= 0) continue;
      const catId = rec.category === '__ALL__' ? '__ALL__' : mapLegacyCat(rec.category, 'expense');
      if (!vault.budgets.some((b) => b.categoryId === catId && b.month === curMonth)) {
        vault.budgets.push({
          id: cleanStr(rec.id, 60) || generateId('bud'),
          categoryId: catId,
          month: curMonth,
          limitPaise: toMinorUnits(limit)
        });
      }
    }
  }

  if (Array.isArray(v1.recurring)) {
    for (const item of v1.recurring) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const name = cleanStr(rec.name, 120);
      const amt = Number(rec.amount);
      const txType = rec.type === 'i' ? 'income' : 'expense';
      const freq = VALID_REC_FREQS.includes(rec.frequency as RecurringFrequency)
        ? (rec.frequency as RecurringFrequency)
        : 'monthly';
      if (!name || !Number.isFinite(amt) || amt <= 0 || !isValidDateStr(rec.nextDueDate)) continue;
      vault.recurring.push({
        id: cleanStr(rec.id, 60) || generateId('rec'),
        name,
        kind: rec.kind === 'Subscription' ? 'subscription' : rec.kind === 'Bill' ? 'bill' : rec.kind === 'Regular income' ? 'salary' : 'payment',
        txType,
        amountPaise: toMinorUnits(amt),
        categoryId: mapLegacyCat(rec.category, txType),
        accountId: 'acc_cash',
        frequency: freq,
        intervalDays: 30,
        nextDueDate: rec.nextDueDate,
        active: true,
        processedOccurrences: Array.isArray(rec.processedOccurrences)
          ? rec.processedOccurrences.filter(isValidDateStr)
          : []
      });
    }
  }

  if (v1.settings && typeof v1.settings === 'object') {
    const s = v1.settings as Record<string, unknown>;
    if (s.theme === 'light' || s.theme === 'dark' || s.theme === 'auto') {
      vault.settings.theme = s.theme;
    }
    if (typeof s.cigDailyLimit === 'number' && Number.isInteger(s.cigDailyLimit) && s.cigDailyLimit >= 0) {
      vault.settings.cigDailyLimit = s.cigDailyLimit;
    }
    if (s.currencyDecimals === 'whole') vault.settings.currencyDecimals = 'whole';
    if (s.currencyDecimals === 'paise') vault.settings.currencyDecimals = 'minor';
  }

  return vault;
}

export function validateAndNormalizeVault(raw: unknown): TrezvaVault {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid vault root structure.');
  }
  const obj = raw as Record<string, unknown>;

  if (obj.version === 1) {
    return migrateLegacyV1ToV2(obj);
  }
  if (obj.version !== VAULT_SCHEMA_VERSION) {
    throw new Error(`Unsupported vault version: ${String(obj.version)}`);
  }

  const out = createEmptyVault();

  // Profile
  if (obj.profile && typeof obj.profile === 'object') {
    const p = obj.profile as Record<string, unknown>;
    const cur = VALID_CURRENCIES.includes(p.currency as CurrencyCode) ? (p.currency as CurrencyCode) : 'INR';
    out.profile = {
      displayName: cleanStr(p.displayName, 80, 'Personal Ledger') || 'Personal Ledger',
      currency: cur,
      onboardingCompleted: Boolean(p.onboardingCompleted),
      createdAt: isValidDateStr(p.createdAt) ? p.createdAt : getLocalDateStr()
    };
  }

  // Accounts
  if (!Array.isArray(obj.accounts) || obj.accounts.length === 0) {
    throw new Error('Vault must contain at least one account.');
  }
  out.accounts = obj.accounts.map((a) => {
    if (!a || typeof a !== 'object') throw new Error('Invalid account record.');
    const rec = a as Record<string, unknown>;
    const id = cleanStr(rec.id, 64);
    const name = cleanStr(rec.name, 80);
    const type = rec.type as (typeof VALID_ACCOUNT_TYPES)[number];
    const currency = VALID_CURRENCIES.includes(rec.currency as CurrencyCode)
      ? (rec.currency as CurrencyCode)
      : out.profile.currency;
    if (
      !id ||
      !name ||
      !VALID_ACCOUNT_TYPES.includes(type) ||
      typeof rec.initialBalancePaise !== 'number' ||
      !Number.isInteger(rec.initialBalancePaise) ||
      typeof rec.adjustmentPaise !== 'number' ||
      !Number.isInteger(rec.adjustmentPaise)
    ) {
      throw new Error('Corrupted account entry.');
    }
    return {
      id,
      name,
      type,
      initialBalancePaise: rec.initialBalancePaise,
      adjustmentPaise: rec.adjustmentPaise,
      currency,
      archived: Boolean(rec.archived),
      createdAt: isValidDateStr(rec.createdAt) ? rec.createdAt : getLocalDateStr()
    };
  });

  // Categories
  if (Array.isArray(obj.categories) && obj.categories.length > 0) {
    out.categories = obj.categories.map((c) => {
      if (!c || typeof c !== 'object') throw new Error('Invalid category record.');
      const rec = c as Record<string, unknown>;
      const id = cleanStr(rec.id, 64);
      const name = cleanStr(rec.name, 60);
      const kind = rec.kind === 'expense' || rec.kind === 'income' ? rec.kind : null;
      if (!id || !name || !kind) throw new Error('Corrupted category entry.');
      return {
        id,
        name,
        kind,
        icon: cleanStr(rec.icon, 40, 'tag') || 'tag',
        color: /^#[0-9a-fA-F]{6}$/.test(String(rec.color)) ? String(rec.color) : '#64748B',
        isDefault: Boolean(rec.isDefault)
      };
    });
  } else {
    out.categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  }

  const accIds = new Set(out.accounts.map((a) => a.id));
  const catIds = new Set(out.categories.map((c) => c.id));
  const fallbackAcc = out.accounts[0].id;

  // Transactions
  if (!Array.isArray(obj.transactions)) throw new Error('Invalid transactions array.');
  out.transactions = obj.transactions.map((t) => {
    if (!t || typeof t !== 'object') throw new Error('Invalid transaction entry.');
    const rec = t as Record<string, unknown>;
    const id = cleanStr(rec.id, 64);
    const type = rec.type === 'expense' || rec.type === 'income' ? rec.type : null;
    const categoryId = cleanStr(rec.categoryId, 64);
    const accountId = cleanStr(rec.accountId, 64);
    if (!id || !type || !isPositiveInt(rec.amountPaise) || !isValidDateStr(rec.date)) {
      throw new Error('Corrupted transaction record.');
    }
    const rawReceipt = rec.receiptDataUrl;
    const isSafeRasterDataUrl =
      typeof rawReceipt === 'string' &&
      /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(rawReceipt);
    const receiptDataUrl = isSafeRasterDataUrl
      ? rawReceipt.slice(0, 450_000)
      : undefined;
    return {
      id,
      type,
      amountPaise: rec.amountPaise,
      currency: VALID_CURRENCIES.includes(rec.currency as CurrencyCode)
        ? (rec.currency as CurrencyCode)
        : out.profile.currency,
      categoryId: catIds.has(categoryId) ? categoryId : type === 'income' ? 'cat_inc_other' : 'cat_exp_other',
      accountId: accIds.has(accountId) ? accountId : fallbackAcc,
      date: rec.date,
      time: typeof rec.time === 'string' && /^\d{2}:\d{2}$/.test(rec.time) ? rec.time : '12:00',
      description: cleanStr(rec.description, 200),
      notes: cleanStr(rec.notes, 500),
      tags: Array.isArray(rec.tags)
        ? rec.tags.map((x) => cleanStr(x, 40)).filter(Boolean).slice(0, 12)
        : [],
      receiptDataUrl,
      receiptName: receiptDataUrl ? cleanStr(rec.receiptName, 120) : undefined,
      recurringId: cleanStr(rec.recurringId, 64) || undefined,
      createdAt: isValidDateStr(rec.createdAt) ? rec.createdAt : rec.date
    };
  });

  // Transfers
  if (Array.isArray(obj.transfers)) {
    out.transfers = obj.transfers.map((tr) => {
      if (!tr || typeof tr !== 'object') throw new Error('Invalid transfer entry.');
      const rec = tr as Record<string, unknown>;
      const id = cleanStr(rec.id, 64);
      const fromAccountId = cleanStr(rec.fromAccountId, 64);
      const toAccountId = cleanStr(rec.toAccountId, 64);
      if (
        !id ||
        !accIds.has(fromAccountId) ||
        !accIds.has(toAccountId) ||
        fromAccountId === toAccountId ||
        !isPositiveInt(rec.amountPaise) ||
        !isValidDateStr(rec.date)
      ) {
        throw new Error('Corrupted transfer record.');
      }
      return {
        id,
        fromAccountId,
        toAccountId,
        amountPaise: rec.amountPaise,
        date: rec.date,
        notes: cleanStr(rec.notes, 300),
        createdAt: isValidDateStr(rec.createdAt) ? rec.createdAt : rec.date
      };
    });
  }

  // Budgets
  if (Array.isArray(obj.budgets)) {
    const seen = new Set<string>();
    out.budgets = obj.budgets
      .map((b) => {
        if (!b || typeof b !== 'object') throw new Error('Invalid budget entry.');
        const rec = b as Record<string, unknown>;
        const id = cleanStr(rec.id, 64);
        const categoryId = cleanStr(rec.categoryId, 64);
        const month = cleanStr(rec.month, 32);
        if (
          !id ||
          (categoryId !== '__ALL__' && !catIds.has(categoryId)) ||
          !isValidMonthStr(month) ||
          !isPositiveInt(rec.limitPaise)
        ) {
          throw new Error('Corrupted budget entry.');
        }
        const key = `${month}:${categoryId}`;
        if (seen.has(key)) throw new Error('Duplicate budget for same month and category.');
        seen.add(key);
        return { id, categoryId, month, limitPaise: rec.limitPaise };
      });
  }

  // Recurring rules
  if (Array.isArray(obj.recurring)) {
    out.recurring = obj.recurring.map((r) => {
      if (!r || typeof r !== 'object') throw new Error('Invalid recurring rule.');
      const rec = r as Record<string, unknown>;
      const id = cleanStr(rec.id, 64);
      const name = cleanStr(rec.name, 120);
      const kind = VALID_REC_KINDS.includes(rec.kind as RecurringKind) ? (rec.kind as RecurringKind) : 'payment';
      const txType = rec.txType === 'income' || rec.txType === 'expense' ? rec.txType : null;
      const frequency = rec.frequency as RecurringFrequency;
      if (
        !id ||
        !name ||
        !txType ||
        !isPositiveInt(rec.amountPaise) ||
        !VALID_REC_FREQS.includes(frequency) ||
        !isValidDateStr(rec.nextDueDate)
      ) {
        throw new Error('Corrupted recurring rule.');
      }
      return {
        id,
        name,
        kind,
        txType,
        amountPaise: rec.amountPaise,
        categoryId: catIds.has(String(rec.categoryId)) ? String(rec.categoryId) : txType === 'income' ? 'cat_inc_other' : 'cat_exp_other',
        accountId: accIds.has(String(rec.accountId)) ? String(rec.accountId) : fallbackAcc,
        frequency,
        intervalDays: isPositiveInt(rec.intervalDays) ? rec.intervalDays : 30,
        nextDueDate: rec.nextDueDate,
        active: rec.active !== false,
        processedOccurrences: Array.isArray(rec.processedOccurrences)
          ? Array.from(new Set(rec.processedOccurrences.filter(isValidDateStr))).slice(-100)
          : []
      };
    });
  }

  // Savings Goals
  if (Array.isArray(obj.goals)) {
    out.goals = obj.goals.map((g) => {
      if (!g || typeof g !== 'object') throw new Error('Invalid savings goal.');
      const rec = g as Record<string, unknown>;
      const id = cleanStr(rec.id, 64);
      const name = cleanStr(rec.name, 100);
      if (!id || !name || !isPositiveInt(rec.targetPaise) || !isNonNegativeInt(rec.savedPaise) || !isValidDateStr(rec.targetDate)) {
        throw new Error('Corrupted savings goal.');
      }
      const contributions = Array.isArray(rec.contributions)
        ? rec.contributions
            .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
            .map((c) => ({
              id: cleanStr(c.id, 64) || generateId('gc'),
              amountPaise: isPositiveInt(c.amountPaise) ? c.amountPaise : 0,
              date: isValidDateStr(c.date) ? c.date : getLocalDateStr(),
              note: cleanStr(c.note, 200)
            }))
            .filter((c) => c.amountPaise > 0)
        : [];
      return {
        id,
        name,
        targetPaise: rec.targetPaise,
        savedPaise: rec.savedPaise,
        targetDate: rec.targetDate,
        accountId: accIds.has(String(rec.accountId)) ? String(rec.accountId) : fallbackAcc,
        contributions,
        createdAt: isValidDateStr(rec.createdAt) ? rec.createdAt : getLocalDateStr()
      };
    });
  }

  // People entries
  if (Array.isArray(obj.people)) {
    out.people = obj.people.map((p) => {
      if (!p || typeof p !== 'object') throw new Error('Invalid people entry.');
      const rec = p as Record<string, unknown>;
      const id = cleanStr(rec.id, 64);
      const who = cleanStr(rec.who, 100);
      const dir = rec.dir as PersonDirection;
      if (!id || !who || !VALID_PERSON_DIRS.includes(dir) || !isPositiveInt(rec.amountPaise) || !isValidDateStr(rec.date)) {
        throw new Error('Corrupted people entry.');
      }
      return {
        id,
        who,
        dir,
        amountPaise: rec.amountPaise,
        accountId: accIds.has(String(rec.accountId)) ? String(rec.accountId) : fallbackAcc,
        note: cleanStr(rec.note, 300),
        date: rec.date
      };
    });
  }

  // Cigarettes
  if (Array.isArray(obj.cigarettes)) {
    out.cigarettes = obj.cigarettes.map((c) => {
      if (!c || typeof c !== 'object') throw new Error('Invalid cigarette log.');
      const rec = c as Record<string, unknown>;
      const id = cleanStr(rec.id, 64);
      if (!id || !isPositiveInt(rec.count) || !isNonNegativeInt(rec.costPaise) || !isValidDateStr(rec.date)) {
        throw new Error('Corrupted cigarette log.');
      }
      return {
        id,
        count: rec.count,
        costPaise: rec.costPaise,
        accountId: accIds.has(String(rec.accountId)) ? String(rec.accountId) : fallbackAcc,
        date: rec.date
      };
    });
  }

  // Net worth manual estimates
  if (Array.isArray(obj.netWorthItems)) {
    out.netWorthItems = obj.netWorthItems.map((n) => {
      if (!n || typeof n !== 'object') throw new Error('Invalid net worth item.');
      const rec = n as Record<string, unknown>;
      const id = cleanStr(rec.id, 64);
      const name = cleanStr(rec.name, 100);
      const kind = rec.kind === 'asset' || rec.kind === 'liability' ? rec.kind : null;
      if (!id || !name || !kind || !isNonNegativeInt(rec.valuePaise)) {
        throw new Error('Corrupted net worth item.');
      }
      return {
        id,
        name,
        kind,
        category: cleanStr(rec.category, 60, 'Other') || 'Other',
        valuePaise: rec.valuePaise,
        notes: cleanStr(rec.notes, 300),
        updatedAt: isValidDateStr(rec.updatedAt) ? rec.updatedAt : getLocalDateStr()
      };
    });
  }

  // No-spend challenges
  if (Array.isArray(obj.challenges)) {
    out.challenges = obj.challenges.map((ch) => {
      if (!ch || typeof ch !== 'object') throw new Error('Invalid challenge item.');
      const rec = ch as Record<string, unknown>;
      const id = cleanStr(rec.id, 64);
      const name = cleanStr(rec.name, 100);
      if (!id || !name || !isValidDateStr(rec.startDate) || !isValidDateStr(rec.endDate)) {
        throw new Error('Corrupted challenge record.');
      }
      return {
        id,
        name,
        startDate: rec.startDate,
        endDate: rec.endDate,
        completedDates: Array.isArray(rec.completedDates)
          ? Array.from(new Set(rec.completedDates.filter(isValidDateStr)))
          : [],
        notes: cleanStr(rec.notes, 300)
      };
    });
  }

  // Templates
  if (Array.isArray(obj.templates)) {
    out.templates = obj.templates
      .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
      .map((rec) => {
        const type = rec.type === 'income' ? 'income' : 'expense';
        return {
          id: cleanStr(rec.id, 64) || generateId('tpl'),
          name: cleanStr(rec.name, 80) || 'Template',
          type,
          amountPaise: isPositiveInt(rec.amountPaise) ? rec.amountPaise : 100,
          categoryId: catIds.has(String(rec.categoryId)) ? String(rec.categoryId) : type === 'income' ? 'cat_inc_other' : 'cat_exp_other',
          accountId: accIds.has(String(rec.accountId)) ? String(rec.accountId) : fallbackAcc,
          description: cleanStr(rec.description, 160),
          tags: Array.isArray(rec.tags) ? rec.tags.map((x) => cleanStr(x, 40)).filter(Boolean) : []
        };
      });
  }

  // Settings
  if (obj.settings && typeof obj.settings === 'object') {
    const s = obj.settings as Record<string, unknown>;
    out.settings.theme = s.theme === 'light' || s.theme === 'dark' ? s.theme : 'auto';
    out.settings.currencyDecimals = s.currencyDecimals === 'whole' || s.currencyDecimals === 'minor' ? s.currencyDecimals : 'auto';
    out.settings.cigDailyLimit = isNonNegativeInt(s.cigDailyLimit) ? s.cigDailyLimit : 0;
    out.settings.autoLockMinutes = [0, 5, 15, 30].includes(Number(s.autoLockMinutes))
      ? (Number(s.autoLockMinutes) as 0 | 5 | 15 | 30)
      : 15;
    if (s.exchangeRatesToInr && typeof s.exchangeRatesToInr === 'object') {
      const rates = s.exchangeRatesToInr as Record<string, unknown>;
      for (const cur of VALID_CURRENCIES) {
        const val = Number(rates[cur]);
        out.settings.exchangeRatesToInr[cur] = cur === 'INR' ? 1 : Number.isFinite(val) && val > 0 ? val : DEFAULT_EXCHANGE_RATES_TO_INR[cur];
      }
    }
    if (s.notifications && typeof s.notifications === 'object') {
      const n = s.notifications as Record<string, unknown>;
      out.settings.notifications = {
        enabled: Boolean(n.enabled),
        budgetAlerts: n.budgetAlerts !== false,
        recurringAlerts: n.recurringAlerts !== false,
        goalAlerts: n.goalAlerts !== false
      };
    }
  }

  return out;
}

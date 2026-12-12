// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { decryptEnvelope, deriveAesKey, encryptPayload, generateSalt16 } from '../../src/core/crypto';
import { VAULT_SCHEMA_VERSION, createEmptyVault } from '../../src/core/defaults';
import { toMinorUnits } from '../../src/core/money';
import { validateAndNormalizeVault } from '../../src/core/validation';

describe('Web Crypto encryption & strict schema validation', () => {
  it('encrypts with unique 12-byte IVs and rejects wrong password', async () => {
    const salt = generateSalt16();
    const key = await deriveAesKey('strongpass', salt);
    const vault = createEmptyVault('Aryan', 'INR');

    const env1 = await encryptPayload(vault, key, salt, VAULT_SCHEMA_VERSION);
    const env2 = await encryptPayload(vault, key, salt, VAULT_SCHEMA_VERSION);
    expect(env1.iv).not.toBe(env2.iv);

    const dec = await decryptEnvelope(env1, 'strongpass');
    const normalized = validateAndNormalizeVault(dec.raw);
    expect(normalized.profile.displayName).toBe('Aryan');

    await expect(decryptEnvelope(env1, 'wrongpass')).rejects.toThrow('WRONG_PASSWORD');
  });

  it('migrates legacy v1 vault into v2 integer-paise schema', () => {
    const legacyV1 = {
      version: 1,
      e: [{ id: 'exp_1', a: 250.75, t: 'e', c: 'Food', n: 'Dinner', d: '2026-12-10' }],
      p: [{ id: 'ppl_1', who: 'Kiran', dir: 'lent', a: 500, n: 'Cab', d: '2026-12-11' }],
      c: [{ id: 'cig_1', n: 2, a: 36, d: '2026-12-12' }],
      o: 100,
      budgets: [{ id: 'b1', category: '__ALL__', limit: 5000 }],
      recurring: [],
      settings: { theme: 'dark', cigDailyLimit: 3 }
    };

    const migrated = validateAndNormalizeVault(legacyV1);
    expect(migrated.version).toBe(2);
    expect(migrated.transactions[0].amountPaise).toBe(toMinorUnits('250.75'));
    expect(migrated.people[0].amountPaise).toBe(toMinorUnits('500'));
    expect(migrated.cigarettes[0].costPaise).toBe(toMinorUnits('36'));
    expect(migrated.accounts[0].adjustmentPaise).toBe(toMinorUnits('100'));
    expect(migrated.settings.theme).toBe('dark');
    expect(migrated.settings.cigDailyLimit).toBe(3);
  });

  it('rejects malformed or invalid dates and negative transaction amounts', () => {
    expect(() =>
      validateAndNormalizeVault({
        version: 2,
        accounts: [{ id: 'a1', name: 'Cash', type: 'cash', initialBalancePaise: 0, adjustmentPaise: 0, currency: 'INR' }],
        transactions: [{ id: 't1', type: 'expense', amountPaise: -100, date: '2026-12-01' }]
      })
    ).toThrow();

    expect(() =>
      validateAndNormalizeVault({
        version: 2,
        accounts: [{ id: 'a1', name: 'Cash', type: 'cash', initialBalancePaise: 0, adjustmentPaise: 0, currency: 'INR' }],
        transactions: [{ id: 't1', type: 'expense', amountPaise: 100, date: '2026-02-30' }]
      })
    ).toThrow();
  });

  it('strips non-raster SVG receipt data URLs to prevent stored XSS', () => {
    const vault = createEmptyVault('Aryan', 'INR');
    const raw = structuredClone(vault);
    raw.transactions.push({
      id: 'tx_svg',
      type: 'expense',
      amountPaise: 100,
      currency: 'INR',
      categoryId: 'cat_exp_food',
      accountId: 'acc_cash',
      date: '2026-12-10',
      time: '12:00',
      description: 'Receipt',
      notes: '',
      tags: [],
      receiptDataUrl: 'data:image/svg+xml;base64,PHN2Zy8+',
      createdAt: '2026-12-10'
    });
    const normalized = validateAndNormalizeVault(raw);
    expect(normalized.transactions[0].receiptDataUrl).toBeUndefined();
  });
});

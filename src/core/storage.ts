import Dexie, { type Table } from 'dexie';
import type { EncryptedEnvelope } from './types';

export const LEGACY_LOCALSTORAGE_KEY = 'pfm_vault_v1';
const PRIMARY_VAULT_ID = 'primary_vault';

interface VaultRow {
  id: string;
  envelope: EncryptedEnvelope;
  updatedAt: number;
}

class TrezvaDatabase extends Dexie {
  vaults!: Table<VaultRow, string>;

  constructor() {
    super('TrezvaVaultDB');
    this.version(1).stores({
      vaults: 'id, updatedAt'
    });
  }
}

let dbInstance: TrezvaDatabase | null = null;

function getDb(): TrezvaDatabase {
  if (!dbInstance) {
    dbInstance = new TrezvaDatabase();
  }
  return dbInstance;
}

export async function isIndexedDbAvailable(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false;
  try {
    const db = getDb();
    await db.open();
    return true;
  } catch {
    return false;
  }
}

export function readLegacyLocalStorageEnvelope(): EncryptedEnvelope | null {
  try {
    const raw = window.localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw) as EncryptedEnvelope;
    if (obj && typeof obj.s === 'string' && typeof obj.iv === 'string' && typeof obj.ct === 'string') {
      return obj;
    }
    return null;
  } catch {
    return null;
  }
}

export async function readEncryptedVault(): Promise<{
  envelope: EncryptedEnvelope | null;
  source: 'indexeddb' | 'legacy_localstorage' | 'none';
}> {
  try {
    const db = getDb();
    const row = await db.vaults.get(PRIMARY_VAULT_ID);
    if (row && row.envelope) {
      return { envelope: row.envelope, source: 'indexeddb' };
    }
  } catch {
    // Fallback check below
  }

  const legacy = readLegacyLocalStorageEnvelope();
  if (legacy) {
    return { envelope: legacy, source: 'legacy_localstorage' };
  }
  return { envelope: null, source: 'none' };
}

export async function writeEncryptedVault(envelope: EncryptedEnvelope): Promise<void> {
  const db = getDb();
  await db.vaults.put({
    id: PRIMARY_VAULT_ID,
    envelope,
    updatedAt: Date.now()
  });
}

export async function clearEncryptedVault(): Promise<void> {
  try {
    const db = getDb();
    await db.vaults.delete(PRIMARY_VAULT_ID);
  } catch {
    // Ignore IDB errors during explicit reset
  }
  try {
    window.localStorage.removeItem(LEGACY_LOCALSTORAGE_KEY);
  } catch {
    // Ignore LS errors
  }
}

import { getLocalDateStr, getLocalTimeStr, isValidDateStr } from './dates';
import { generateId } from './defaults';
import { fromMinorUnits, toMinorUnits } from './money';
import type { Transaction, TrezvaVault } from './types';

function csvEscape(val: string): string {
  // Neutralize CSV/Spreadsheet formula injection (CWE-1236)
  const neutralized = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
  if (/[",\n\r]/.test(neutralized)) {
    return '"' + neutralized.replace(/"/g, '""') + '"';
  }
  return neutralized;
}

export function exportTransactionsToCsv(vault: TrezvaVault): string {
  const catMap = new Map(vault.categories.map((c) => [c.id, c.name]));
  const accMap = new Map(vault.accounts.map((a) => [a.id, a.name]));
  const headers = ['Date', 'Time', 'Type', 'Amount', 'Currency', 'Category', 'Account', 'Description', 'Tags', 'Notes'];
  const rows = [headers.join(',')];

  const sorted = vault.transactions.slice().sort((a, b) => b.date.localeCompare(a.date));
  for (const tx of sorted) {
    rows.push(
      [
        tx.date,
        tx.time,
        tx.type,
        fromMinorUnits(tx.amountPaise).toFixed(2),
        tx.currency,
        csvEscape(catMap.get(tx.categoryId) || 'Other'),
        csvEscape(accMap.get(tx.accountId) || 'Cash Wallet'),
        csvEscape(tx.description),
        csvEscape(tx.tags.join(';')),
        csvEscape(tx.notes)
      ].join(',')
    );
  }
  return rows.join('\n');
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseCsvTransactions(
  csvText: string,
  vault: TrezvaVault
): { transactions: Transaction[]; skippedCount: number } {
  if (csvText.length > 10 * 1024 * 1024) {
    throw new Error('CSV file exceeds the 10 MB safety limit.');
  }
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    throw new Error('CSV file must include a header row and at least one transaction row.');
  }

  const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idxDate = header.indexOf('date');
  const idxType = header.indexOf('type');
  const idxAmt = header.indexOf('amount');
  const idxCat = header.indexOf('category');
  const idxAcc = header.indexOf('account');
  const idxDesc = header.indexOf('description');
  const idxNotes = header.indexOf('notes');
  const idxTags = header.indexOf('tags');
  const idxTime = header.indexOf('time');

  if (idxDate === -1 || idxAmt === -1) {
    throw new Error('CSV header must include at least "Date" and "Amount" columns.');
  }

  const catByName = new Map(vault.categories.map((c) => [`${c.kind}:${c.name.toLowerCase()}`, c.id]));
  const accByName = new Map(vault.accounts.map((a) => [a.name.toLowerCase(), a.id]));
  const fallbackAcc = vault.accounts[0]?.id || 'acc_cash';

  const imported: Transaction[] = [];
  let skippedCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const dateVal = cols[idxDate] || '';
    const rawAmt = (cols[idxAmt] || '').replace(/[^\d.-]/g, '');
    const amtNum = Number(rawAmt);

    if (!isValidDateStr(dateVal) || !Number.isFinite(amtNum) || amtNum === 0) {
      skippedCount++;
      continue;
    }

    let txType: 'expense' | 'income' = 'expense';
    if (idxType !== -1) {
      const tRaw = (cols[idxType] || '').toLowerCase();
      if (tRaw === 'income' || tRaw === 'in' || tRaw === 'credit') txType = 'income';
    } else if (amtNum > 0 && idxType === -1) {
      txType = 'expense';
    }

    const amountPaise = toMinorUnits(Math.abs(amtNum));
    if (amountPaise <= 0) {
      skippedCount++;
      continue;
    }

    const catName = idxCat !== -1 ? (cols[idxCat] || '').toLowerCase() : '';
    const categoryId =
      catByName.get(`${txType}:${catName}`) ||
      (txType === 'income' ? 'cat_inc_other' : 'cat_exp_other');

    const accName = idxAcc !== -1 ? (cols[idxAcc] || '').toLowerCase() : '';
    const accountId = accByName.get(accName) || fallbackAcc;

    const timeVal = idxTime !== -1 && /^\d{2}:\d{2}$/.test(cols[idxTime] || '') ? cols[idxTime] : getLocalTimeStr();
    const description = idxDesc !== -1 ? (cols[idxDesc] || '').slice(0, 200) : '';
    const notes = idxNotes !== -1 ? (cols[idxNotes] || '').slice(0, 500) : '';
    const tags =
      idxTags !== -1 && cols[idxTags]
        ? cols[idxTags].split(/[;|]/).map((s) => s.trim()).filter(Boolean).slice(0, 10)
        : [];

    imported.push({
      id: generateId('tx'),
      type: txType,
      amountPaise,
      currency: vault.profile.currency,
      categoryId,
      accountId,
      date: dateVal,
      time: timeVal,
      description: description || 'Imported CSV entry',
      notes,
      tags,
      createdAt: getLocalDateStr()
    });
  }

  if (imported.length === 0) {
    throw new Error('No valid transactions could be parsed from this CSV file.');
  }

  return { transactions: imported, skippedCount };
}

export function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

import type { RecurringFrequency } from './types';

export function getLocalDateStr(dateObj: Date = new Date()): string {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalTimeStr(dateObj: Date = new Date()): string {
  const h = String(dateObj.getHours()).padStart(2, '0');
  const m = String(dateObj.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getLocalMonthStr(dateObj: Date = new Date()): string {
  return getLocalDateStr(dateObj).slice(0, 7);
}

export function isValidDateStr(str: unknown): str is string {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function isValidMonthStr(str: unknown): str is string {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}$/.test(str)) return false;
  const m = Number(str.slice(5, 7));
  return m >= 1 && m <= 12;
}

export function parseLocalDate(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(dateStr: string, delta: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + delta);
  return getLocalDateStr(dt);
}

export function daysBetween(startDateStr: string, endDateStr: string): number {
  const start = parseLocalDate(startDateStr);
  const end = parseLocalDate(endDateStr);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

export function getWeekRange(refDateStr: string = getLocalDateStr()): { start: string; end: string } {
  const dt = parseLocalDate(refDateStr);
  const day = dt.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const start = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + diffToMon);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  return { start: getLocalDateStr(start), end: getLocalDateStr(end) };
}

export function getMonthRange(monthStr: string): { start: string; end: string; daysInMonth: number } {
  const [y, m] = monthStr.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${monthStr}-01`,
    end: `${monthStr}-${String(lastDay).padStart(2, '0')}`,
    daysInMonth: lastDay
  };
}

export function getPrevMonthStr(monthStr: string): string {
  const [y, m] = monthStr.split('-').map(Number);
  const dt = new Date(y, m - 2, 1);
  return getLocalMonthStr(dt);
}

export function getLastNMonths(count: number, fromMonthStr: string = getLocalMonthStr()): string[] {
  const [y, m] = fromMonthStr.split('-').map(Number);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    out.push(getLocalMonthStr(new Date(y, m - 1 - i, 1)));
  }
  return out;
}

export function formatMonthLabel(monthStr: string): string {
  if (!isValidMonthStr(monthStr)) return monthStr;
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function advanceDueDate(
  dateStr: string,
  frequency: RecurringFrequency,
  intervalDays: number = 30
): string {
  const dt = parseLocalDate(dateStr);
  const y = dt.getFullYear();
  const m = dt.getMonth();
  const d = dt.getDate();

  switch (frequency) {
    case 'daily':
      return getLocalDateStr(new Date(y, m, d + 1));
    case 'weekly':
      return getLocalDateStr(new Date(y, m, d + 7));
    case 'monthly': {
      const next = new Date(y, m + 1, 1);
      const maxD = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
      return getLocalDateStr(new Date(next.getFullYear(), next.getMonth(), Math.min(d, maxD)));
    }
    case 'yearly': {
      const maxD = new Date(y + 1, m + 1, 0).getDate();
      return getLocalDateStr(new Date(y + 1, m, Math.min(d, maxD)));
    }
    case 'custom': {
      const step = Math.max(1, Math.round(intervalDays || 1));
      return getLocalDateStr(new Date(y, m, d + step));
    }
  }
}

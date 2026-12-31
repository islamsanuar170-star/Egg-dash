const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx'];

export function safeNum(value: number, fallback = 0): number {
  if (!Number.isFinite(value) || Number.isNaN(value)) return fallback;
  return value < 0 ? 0 : value;
}

export function formatShort(value: number): string {
  const n = safeNum(value);
  if (n < 1000) {
    if (n >= 100) return Math.floor(n).toString();
    if (n >= 10) return Number.isInteger(n) ? n.toString() : n.toFixed(1).replace(/\.0$/, '');
    return Number.isInteger(n) ? n.toString() : n.toFixed(1).replace(/\.0$/, '');
  }
  let tier = Math.min(SUFFIXES.length - 1, Math.floor(Math.log10(n) / 3));
  let scaled = n / Math.pow(10, tier * 3);
  let formatted = scaled >= 100 ? scaled.toFixed(0) : scaled >= 10 ? scaled.toFixed(1) : scaled.toFixed(2);
  if (Number(formatted) >= 1000 && tier < SUFFIXES.length - 1) {
    tier += 1;
    scaled = n / Math.pow(10, tier * 3);
    formatted = scaled >= 100 ? scaled.toFixed(0) : scaled >= 10 ? scaled.toFixed(1) : scaled.toFixed(2);
  }
  return `${formatted.replace(/\.?0+$/, '')}${SUFFIXES[tier]}`;
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(safeNum(seconds)));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}:${rem.toString().padStart(2, '0')}`;
  return `${rem}s`;
}

/**
 * Logarithmic movement speed curve so players always feel faster as Speed grows
 * without ever becoming uncontrollable at billions/trillions.
 */
export function computeMovementSpeed(speedStat: number): number {
  const s = safeNum(speedStat);
  const base = 10.5;
  const bonus = Math.log10(1 + s / 25) * 3.15;
  return Math.min(34, base + bonus);
}

export function generateUid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getTodayKey(ms = Date.now()): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

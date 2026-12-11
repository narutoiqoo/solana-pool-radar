export function usd(n: number | null): string {
  if (n === null) return '—';
  const a = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (a > 0 && a < 0.01) return `${sign}$${a.toPrecision(3)}`;
  return `${sign}$${a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
export const amount = (n: number | null) => (n === null ? '—' : n.toLocaleString('en-US', { maximumFractionDigits: 4 }));
export const date = (ms: number | null) => (ms === null || !Number.isFinite(new Date(ms).getTime()) ? '—' : new Date(ms).toISOString().slice(0, 10));

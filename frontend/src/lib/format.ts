const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrPrecise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export function formatInr(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—';
  return Number.isInteger(value) ? inr.format(value) : inrPrecise.format(value);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function formatPercent(fraction: number | null | undefined): string {
  if (fraction == null || Number.isNaN(fraction)) return '—';
  return `${Math.round(fraction * 100)}%`;
}

const KEY_LABELS: Record<string, string> = {
  room_pro_rata: 'Room rent pro-rata',
  co_payment: 'Co-payment',
  deductible: 'Deductible',
  non_payable_items: 'Non-payable items',
  sublimits: 'Sub-limits',
  penalties: 'Penalties',
  si_cap: 'Sum insured cap',
  lock_the_clock_premium_delta: 'Lock the Clock premium difference',
};

/** "room_pro_rata" -> "Room rent pro-rata"; unknown keys are sentence-cased. */
export function humanizeKey(key: string): string {
  if (KEY_LABELS[key]) return KEY_LABELS[key];
  const s = key.replace(/_/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

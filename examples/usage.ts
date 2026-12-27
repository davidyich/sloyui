export interface UsageItem {
  id: string;
  label: string;
  amount: number;
  accent: 'blue' | 'green' | 'yellow' | 'orange' | 'red' | 'pink' | 'purple' | 'neutral';
}

export type UsagePeriod = { id: string; label: string } & (
  | { state: 'loading' | 'error' }
  | { state: 'ready'; limit: number; items: readonly UsageItem[] }
);

/** Use whole units (for example, cents). A missing measurement is different from zero. */
export function summarizeUsage(period: UsagePeriod) {
  if (period.state !== 'ready') return { state: period.state };
  const { limit, items } = period;
  if (!Number.isSafeInteger(limit) || limit <= 0 ||
      items.some(item => !Number.isSafeInteger(item.amount) || item.amount < 0)) {
    return { state: 'error' } as const;
  }
  if (!items.length) return { state: 'empty' } as const;

  const used = items.reduce((sum, item) => sum + item.amount, 0);
  if (!Number.isSafeInteger(used)) return { state: 'error' } as const;

  // At or beyond the limit, fill the meter while retaining every category's share.
  const scale = Math.max(used, limit);
  return {
    state: 'ready',
    limit, used, balance: limit - used,
    items: items.map(item => ({
      ...item,
      share: used ? item.amount / used : 0,
      width: item.amount / scale,
    })),
  } as const;
}

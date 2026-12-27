import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { LocaleProvider } from 'sloyui';
import { UsageOverview } from '../examples/UsageOverview';
import { summarizeUsage, type UsagePeriod } from '../examples/usage';

const usage = (first: number, second: number, limit = 100) => ({
  id: 'now', label: 'Now', state: 'ready', limit,
  items: [
    { id: 'search', label: 'Search', amount: first, accent: 'blue' },
    { id: 'media', label: 'Media', amount: second, accent: 'green' },
  ],
} as const);

describe('Usage calculation', () => {
  it('distinguishes share of usage from share of the limit', () => {
    expect(summarizeUsage(usage(20, 60))).toMatchObject({
      used: 80, balance: 20, items: [{ share: 0.25, width: 0.2 }, { share: 0.75, width: 0.6 }],
    });
    expect(summarizeUsage(usage(100, 25))).toMatchObject({
      used: 125, balance: -25, items: [{ share: 0.8, width: 0.8 }, { share: 0.2, width: 0.2 }],
    });
  });

  it('keeps a measured zero distinct from an empty period', () => {
    expect(summarizeUsage(usage(0, 0))).toMatchObject({
      used: 0, balance: 100, items: [{ share: 0, width: 0 }, { share: 0, width: 0 }],
    });
    expect(summarizeUsage({ ...usage(0, 0), items: [] }).state).toBe('empty');
  });

  it('rejects invalid units, limits and unsafe totals', () => {
    for (const period of [usage(-1, 1), usage(1.5, 0), usage(NaN, 1), usage(1, 0, 0),
      usage(0, 0, Infinity), usage(Number.MAX_SAFE_INTEGER, 1)]) {
      expect(summarizeUsage(period).state).toBe('error');
    }
  });
});

describe('UsageOverview', () => {
  it('switches the whole breakdown by pointer and keyboard without losing focus', async () => {
    const user = userEvent.setup();
    const periods = [usage(20, 60), { ...usage(150, 100, 200), id: 'prev', label: 'Previous' }];
    function Example() {
      const [value, setValue] = useState('now');
      return <UsageOverview title="Requests" periods={periods} value={value} onValueChange={setValue}/>;
    }
    render(<LocaleProvider locale="en"><Example/></LocaleProvider>);
    const card = within(screen.getByRole('region', { name: 'Requests' }));
    expect(card.getByText('20 left')).toBeVisible();
    expect(card.getByText('75%')).toBeVisible();
    await user.click(card.getByRole('radio', { name: 'Previous' }));
    expect(card.getByRole('meter')).toHaveAttribute('aria-valuenow', '200');
    expect(card.getByRole('meter')).toHaveAttribute('aria-valuetext', '250 of 200');
    expect(card.getByText('Over by 50')).toBeVisible();
    expect(card.getByText('60%')).toBeVisible();
    expect(card.queryByText('75%')).toBeNull();
    await user.keyboard('{ArrowLeft}');
    expect(card.getByRole('radio', { name: 'Now' })).toHaveFocus();
    expect(card.getByRole('meter')).toHaveAttribute('aria-valuetext', '80 of 100');
  });

  it('replaces stale data while loading, empty or unavailable', () => {
    const view = (periods: UsagePeriod[]) => <UsageOverview title="Запросы" periods={periods}
      value="now" onValueChange={() => {}} formatValue={n => String(n) + ' шт.'}/>;
    const { rerender } = render(view([usage(40, 60)]));
    expect(screen.getByText('Лимит исчерпан')).toBeVisible();
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuetext', '100 шт. из 100 шт.');
    rerender(view([{ id: 'now', label: 'Сейчас', state: 'loading' }]));
    expect(screen.getByText('Загружаем данные…')).toBeVisible();
    expect(screen.queryByRole('meter')).toBeNull();
    rerender(view([{ id: 'now', label: 'Сейчас', state: 'error' }]));
    expect(screen.getByText('Данные недоступны')).toBeVisible();
    rerender(view([]));
    expect(screen.getByText('За этот период нет данных')).toBeVisible();
  });
});

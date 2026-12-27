import { useId } from 'react';
import { Card, SegmentedControl, Tag, useLocale, useTranslate } from 'sloyui';
import { summarizeUsage, type UsagePeriod } from './usage.js';
import './usage-overview.css';

interface UsageOverviewProps {
  title: string;
  periods: readonly UsagePeriod[];
  value: string;
  onValueChange: (id: string) => void;
  formatValue?: (amount: number) => string;
}

export function UsageOverview({ title, periods, value, onValueChange, formatValue }: UsageOverviewProps) {
  const heading = useId();
  const t = useTranslate();
  const locale = useLocale();
  const format = formatValue ?? new Intl.NumberFormat(locale).format;
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const period = periods.find(item => item.id === value);
  const result = period ? summarizeUsage(period) : { state: periods.length ? 'error' : 'empty' } as const;
  const messages = {
    loading: t('Загружаем данные…', 'Loading usage…'),
    error: t('Данные недоступны', 'Usage unavailable'),
    empty: t('За этот период нет данных', 'No data for this period'),
  };

  return <Card className="cap-usage" role="region" aria-labelledby={heading}>
    <div className="cap-usage-header">
      <h2 id={heading}>{title}</h2>
      {periods.length > 1 && <SegmentedControl
        label={t('Период', 'Period')}
        value={value}
        onValueChange={onValueChange}
        options={periods.map(({ id, label }) => ({ value: id, label }))}
      />}
    </div>
    <div className="cap-usage-body" aria-live="polite" aria-atomic="true">
      {result.state === 'ready' ? <>
        <div className="cap-usage-summary">
          <span><strong>{format(result.used)}</strong> {t('из', 'of')} {format(result.limit)}</span>
          <Tag color={result.balance < 0 ? 'red' : 'neutral'} interactive={false}>
            {result.balance < 0 ? `${t('Сверх лимита', 'Over by')} ${format(-result.balance)}`
              : result.balance === 0 ? t('Лимит исчерпан', 'Limit reached')
              : t(`Осталось ${format(result.balance)}`, `${format(result.balance)} left`)}
          </Tag>
        </div>
        <div className="cap-usage-meter" role="meter" aria-label={t('Использовано', 'Usage')}
          aria-valuemin={0} aria-valuemax={result.limit} aria-valuenow={Math.min(result.used, result.limit)}
          aria-valuetext={`${format(result.used)} ${t('из', 'of')} ${format(result.limit)}`}>
          {result.items.map(item => <span key={item.id} data-accent={item.accent}
            style={{ width: `${item.width * 100}%` }} />)}
        </div>
        <dl className="cap-usage-list">
          {result.items.map(item => <div key={item.id}>
            <dt><span data-accent={item.accent} />{item.label}</dt>
            <dd>{format(item.amount)}</dd>
            <dd>{percent.format(item.share)}</dd>
          </div>)}
        </dl>
      </> : <div className="cap-usage-message">{messages[result.state]}</div>}
    </div>
  </Card>;
}

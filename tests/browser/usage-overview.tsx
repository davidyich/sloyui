import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/styles/styles.css';
import '../../src/styles/fonts.css';
import { UsageOverview } from '../../examples/UsageOverview';
import type { UsagePeriod } from '../../examples/usage';

const periods: UsagePeriod[] = [
  { id: 'nov', label: 'Ноябрь', state: 'ready', limit: 1000, items: [
    { id: 'text', label: 'Работа с текстом', amount: 530, accent: 'blue' },
    { id: 'search', label: 'Поиск', amount: 375, accent: 'purple' },
    { id: 'audio', label: 'Расшифровка аудио', amount: 220, accent: 'orange' },
  ] },
  { id: 'dec', label: 'Декабрь', state: 'ready', limit: 1000, items: [
    { id: 'text', label: 'Работа с текстом', amount: 360, accent: 'blue' },
    { id: 'search', label: 'Поиск', amount: 225, accent: 'purple' },
    { id: 'audio', label: 'Расшифровка аудио', amount: 135, accent: 'orange' },
  ] },
];

const currency = new Intl.NumberFormat('ru', { style: 'currency', currency: 'USD' });
function Example() {
  const [value, setValue] = useState('dec');
  return <UsageOverview title="Расходы на ИИ" periods={periods} value={value}
    onValueChange={setValue} formatValue={cents => currency.format(cents / 100)}/>;
}

createRoot(document.querySelector('main')!).render(<Example/>);

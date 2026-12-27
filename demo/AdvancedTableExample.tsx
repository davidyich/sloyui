import { useState } from 'react';
import { Folder } from 'lucide-react';
import { DataTable, type DataTableColumn, type DataTableColumnWidths } from '../src/components/data-table';
import { Button, IconBox, Tag } from '../src/components/primitives';
import { Sparkline } from '../src/components/charts';
import { useLocale, useTranslate } from '../src/components/locale';

interface Project {
  id: string;
  name: string;
  status: 'active' | 'review' | 'done';
  tasks: number;
  trend: number[];
  owner: string;
  updated: Date;
}

const projectNames = [
  'Customer research and onboarding improvements', 'Quarterly accessibility review',
  'Design system documentation', 'Data import and reconciliation',
  'Partner reporting', 'Workspace permissions audit',
  'Localization rollout', 'Search relevance and directory filters',
];
const projects: Project[] = Array.from({ length: 40 }, (_, index) => ({
  id: `project-${index}`,
  name: `${projectNames[index % projectNames.length]}${index >= projectNames.length ? ` · ${Math.floor(index / projectNames.length) + 1}` : ''}`,
  status: (['active', 'review', 'done'] as const)[index % 3],
  tasks: 2 + index % 17,
  trend: Array.from({ length: 14 }, (_, day) => 25 + Math.sin(day * .9 + index) * 15 + ((day * 7 + index * 3) % 13)),
  owner: ['Alex', 'Robin', 'Sam', 'Taylor'][index % 4],
  updated: new Date(2026, index % 12, index % 27 + 1),
}));
const widthsKey = 'sloyui-demo:project-column-widths';

function restoreWidths(): DataTableColumnWidths {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(widthsKey) ?? '{}');
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) return stored as DataTableColumnWidths;
  } catch {
    // Storage can be unavailable in catalogue embeds.
  }
  return {};
}

export function AdvancedTableExample() {
  const t = useTranslate(), locale = useLocale();
  const [selected, setSelected] = useState<string[]>([]);
  const [pinRows, setPinRows] = useState(false);
  const [pinOwner, setPinOwner] = useState(true);
  const [widths, setWidths] = useState(restoreWidths);
  const [following, setFollowing] = useState<string[]>([]);
  const statusLabels = {
    active: t('В работе', 'In progress'),
    review: t('На проверке', 'In review'),
    done: t('Завершён', 'Done'),
  };
  const updateWidths = (next: DataTableColumnWidths) => {
    setWidths(next);
    try {
      localStorage.setItem(widthsKey, JSON.stringify(next));
    } catch {
      // The example still works for the current visit.
    }
  };
  const columns: DataTableColumn<Project>[] = [
    {
      id: 'name', header: t('Проект', 'Project'), value: row => row.name,
      width: 248, resize: { minWidth: 144, maxWidth: 424 }, pin: 'left',
      cell: row => <span className="cap-data-table-project">
        <IconBox icon={Folder} size="sm"/>
        <a href={`https://example.com/projects/${row.id}`} target="_blank" rel="noreferrer" title={row.name}>{row.name}</a>
      </span>,
      footer: rows => `${rows.length} ${t('проектов', 'projects')}`,
    },
    {
      id: 'status', header: t('Статус', 'Status'), value: row => statusLabels[row.status],
      width: 144, resize: { minWidth: 114, maxWidth: 240 },
      cell: row => <Tag size="sm" interactive={false} color={row.status === 'done' ? 'green' : row.status === 'active' ? 'blue' : undefined}>{statusLabels[row.status]}</Tag>,
    },
    {
      id: 'tasks', header: t('Задачи', 'Open tasks'), value: row => row.tasks, numeric: true,
      width: 132, resize: { minWidth: 96, maxWidth: 250 },
      footer: rows => rows.reduce((sum, row) => sum + row.tasks, 0),
    },
    {
      id: 'trend', header: t('Активность', 'Activity trend'), value: row => row.trend.at(-1),
      sortable: false, width: 184,
      cell: row => <Sparkline values={row.trend} label={`${row.name}: ${t('активность', 'activity')}`} width={144} height={28} interactive={false} animate={false} color="var(--cap-accent-solid-normal)"/>,
    },
    {
      id: 'updated', header: t('Обновлён', 'Last updated'), value: row => row.updated,
      width: 164, resize: { minWidth: 120, maxWidth: 260 },
      cell: row => new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' }).format(row.updated),
    },
    {
      id: 'watch', header: t('Подписка', 'Following'), value: row => following.includes(row.id) ? 1 : 0,
      sortable: false, width: 168,
      cell: row => {
        const watched = following.includes(row.id);
        const action = watched ? t('Отписаться', 'Unfollow') : t('Подписаться', 'Follow');
        return <Button size="xs" variant="ghost" aria-label={`${action}: ${row.name}`} aria-pressed={watched}
          onClick={() => setFollowing(current => watched ? current.filter(id => id !== row.id) : [...current, row.id])}>{action}</Button>;
      },
    },
    {
      id: 'owner', header: t('Ответственный', 'Owner'), value: row => row.owner,
      width: 152, resize: { minWidth: 116, maxWidth: 230 }, pin: pinOwner ? 'right' : undefined,
      cell: row => <Tag size="sm" interactive={false}>{row.owner}</Tag>,
    },
  ];
  return <div>
    <div className="cap-data-table-demo-actions">
      <Button size="sm" variant="secondary" onClick={() => setPinRows(!pinRows)} aria-pressed={pinRows}>{t('Закрепить первую и последнюю строки', 'Pin first and last rows')}</Button>
      <Button size="sm" variant="secondary" onClick={() => setPinOwner(!pinOwner)} aria-pressed={pinOwner}>{t('Закрепить ответственного', 'Pin owner column')}</Button>
      <Button size="sm" variant="ghost" onClick={() => updateWidths({})}>{t('Сбросить ширину столбцов', 'Reset column widths')}</Button>
    </div>
    <DataTable label={t('Каталог проектов', 'Project directory')} rows={projects} columns={columns} rowId={row => row.id}
      columnWidths={widths} onColumnWidthsChange={updateWidths}
      selectable selectedIds={selected} onSelectedIdsChange={setSelected} maxHeight={470}
      pinnedRows={pinRows ? { top: projects.slice(0, 2).map(row => row.id), bottom: projects.slice(-2).map(row => row.id) } : undefined}/>
  </div>;
}

import { ParameterSliderStory, Slider2DStory } from './ParameterControlsStory';
import { PopupSelectStory } from './PopupSelectStory';
import {catalogSnapshot} from './catalog-state';
import { FileCardExample } from './FileCardExample';
import { MarkdownEditorV2Example } from './MarkdownEditorV2Example';
import {ResizablePanelGroupStory} from './ResizableExample';
import { arcComponents } from './catalog-arc';
import type { ComponentType } from 'react';
import manifest from '../agent-manifest.json';
import registry from '../source/component-registry.json';
import * as Controls from './stories-controls';
import * as Content from './stories-content';
import * as Composition from './stories-composition';
import { ChipStory } from './stories-selection';
import { BottomSheetStory, FileTreeStory, PreviewRailStory } from './stories-revision';
import * as Feedback from './stories-feedback';
import * as Overlays from './stories-overlays';
import type { StoryProps } from './stories-controls';

export type ComponentName = Exclude<keyof typeof manifest.components, 'FloatingField'>;
export const componentGroups = ['Кнопки и действия','Поля и выбор','Объекты и контент','Навигация','Состояния','Окна и меню','Данные и графики'] as const;
export type ComponentGroup = typeof componentGroups[number];
interface CatalogRecord { group: ComponentGroup; description: string; render: ComponentType<StoryProps> }
const entry = (group: ComponentGroup, description: string, render: ComponentType<StoryProps>): CatalogRecord => ({group,description,render});
/** Every public component has one route and one focused, rendered story. */
export const componentCatalog = {
  ParameterSlider: entry('Поля и выбор','Слайдер параметра с общей заливкой, иконкой и точным значением.',ParameterSliderStory),
  Slider2D: entry('Поля и выбор','Две настраиваемые оси с прямым управлением и точными полями.',Slider2DStory),
  FileCard: entry('Объекты и контент','Файл с превью, обозначением формата и независимыми действиями.',FileCardExample),
  ResizablePanelGroup: entry('Навигация','Группа изменяемых панелей с вложенными осями и клавиатурным управлением.',ResizablePanelGroupStory),
  ...arcComponents,
  MarkdownEditorV2: entry('Объекты и контент','Контекстный редактор Markdown с форматированием выделения и меню блоков.',MarkdownEditorV2Example),
  ResizableCard: entry('Объекты и контент','Карточка с изменением размера за угол и клавиатурным управлением.',Composition.ResizableCardStory),
  BottomSheet: entry('Окна и меню','Нижняя панель с отступом, фиксированными высотами и ручкой перемещения.',BottomSheetStory),
  FileTree: entry('Навигация','Файлы и папки с клавиатурной навигацией, действиями и предпросмотром.',FileTreeStory),
  PreviewRail: entry('Навигация','Компактная шкала направлений с плавным ховером и плавающим превью.',PreviewRailStory),
  Button: entry('Кнопки и действия','Действие с понятной иерархией, размерами и состояниями.',Controls.ButtonStory),
  IconButton: entry('Кнопки и действия','Компактное действие с иконкой и доступной подписью.',Controls.IconButtonStory),
  Icon: entry('Кнопки и действия','Иконки Lucide с единым штрихом и произвольным размером.',Controls.IconStory),
  ButtonGroup: entry('Кнопки и действия','Связанные кнопки в общей рамке или с небольшим промежутком.',Controls.ButtonGroupStory),
  SplitButton: entry('Кнопки и действия','Основное действие и дополнительные команды в одной кнопке.',Controls.SplitButtonStory),
  ActionBar: entry('Кнопки и действия','Панель инструментов с навигацией по действиям стрелками.',Controls.ActionBarStory),
  FloatingActionBar: entry('Кнопки и действия','Плавающие действия с небольшим отступом от края контейнера.',Controls.FloatingActionBarStory),
  Kbd: entry('Кнопки и действия','Обозначение клавиши или сочетания клавиш.',Controls.KbdStory),
  OTPInput: entry('Поля и выбор','Цифровой код подтверждения с обычным редактированием и вставкой.',Controls.OTPInputStory),
  Input: entry('Поля и выбор','Однострочное поле с вариантами размера и стандартным поведением ввода.',Controls.InputStory),
  Textarea: entry('Поля и выбор','Многострочное поле с изменяемой высотой.',Controls.TextareaStory),
  PopupSelect: entry('Поля и выбор','Компактный выбор с поиском внутри отдельного всплывающего окна.',PopupSelectStory),
  Select: entry('Поля и выбор','Выбор одного значения в аккуратном меню с группами и поиском с клавиатуры.',Controls.SelectStory),
  Field: entry('Поля и выбор','Связывает подпись, поле, подсказку и ошибку.',Controls.FieldStory),
  Checkbox: entry('Поля и выбор','Независимый выбор с поддержкой промежуточного состояния.',Controls.CheckboxStory),
  Radio: entry('Поля и выбор','Выбор одного значения из группы.',Controls.RadioStory),
  Switch: entry('Поля и выбор','Переключатель настройки с немедленным применением.',Controls.SwitchStory),
  Slider: entry('Поля и выбор','Выбор числового значения в диапазоне.',Controls.SliderStory),
  SegmentedControl: entry('Поля и выбор','Небольшой набор взаимоисключающих вариантов.',Controls.SegmentedControlStory),
  Calendar: entry('Поля и выбор','Календарная сетка с выбором даты, ограничениями и событиями дня.',Controls.CalendarStory),
  DatePicker: entry('Поля и выбор','Выбор даты в привязанном к кнопке календаре.',Controls.DatePickerStory),
  Chip: entry('Поля и выбор','Нейтральная выбранная метка с удалением, счётчиком и действием.',ChipStory),
  Tag: entry('Объекты и контент','Универсальная метка: иконка, счётчик и действие в четырёх размерах.',Composition.TagStory),
  Counter: entry('Объекты и контент','Счётчик с разными заливками, формой и размером.',Composition.CounterStory),
  TextAction: entry('Кнопки и действия','Текстовая ссылка или действие с подсветкой области.',Composition.TextActionStory),
  ContentLayout: entry('Навигация','Панели с изменяемой шириной или высотой и настраиваемым разделителем.',Composition.ContentLayoutStory),
  IconPicker: entry('Кнопки и действия','Визуальный выбор из полной библиотеки Lucide.',Composition.IconPickerStory),
  IconBox: entry('Объекты и контент','Иконка объекта на мягкой акцентной подложке.',Content.IconBoxStory),
  Avatar: entry('Объекты и контент','Изображение человека или инициалы.',Content.AvatarStory),
  Separator: entry('Объекты и контент','Спокойный разделитель соседних групп содержимого.',Content.SeparatorStory),
  Card: entry('Объекты и контент','Контейнер с несколькими уровнями поверхности.',Content.CardStory),
  ObjectCard: entry('Объекты и контент','Карточка, целиком открывающая объект.',Content.ObjectCardStory),
  CollectionRow: entry('Объекты и контент','Компактная строка объекта с типом и дополнительными сведениями.',Content.CollectionRowStory),
  PropertyRow: entry('Объекты и контент','Пара «название — значение» для свойств объекта.',Content.PropertyRowStory),
  Table: entry('Объекты и контент','Семантическая таблица с внутренней горизонтальной прокруткой.',Content.TableStory),
  CodeBlock: entry('Объекты и контент','Блок исходного кода с подписью и прокруткой длинных строк.',Content.CodeBlockStory),
  MarkdownPreview: entry('Объекты и контент','Безопасный просмотр базового Markdown без исполнения HTML.',Content.MarkdownPreviewStory),
  MarkdownEditor: entry('Объекты и контент','Редактирование Markdown, форматирование выделения и предпросмотр.',Content.MarkdownEditorStory),
  ReorderableList: entry('Объекты и контент','Перестановка строк и карточек за ручку, кнопками или с клавиатуры.',Content.ReorderableListStory),
  ContentCard: entry('Объекты и контент','Карточка с настраиваемым составом, порядком блоков и независимыми действиями.',Content.ContentCardStory),
  TaskCard: entry('Объекты и контент','Карточка задачи с завершением, свойствами и меню действий.',Content.TaskCardStory),
  KanbanColumn: entry('Объекты и контент','Колонка карточек с заголовком и пустым состоянием.',Content.KanbanColumnStory),
  KanbanBoard: entry('Объекты и контент','Управляемая доска с перемещением карточек через меню.',Content.KanbanBoardStory),
  DailyHeader: entry('Объекты и контент','Заголовок дня с датой, номером недели и связанными типами объектов.',Content.DailyHeaderStory),
  SidebarItem: entry('Навигация','Пункт боковой навигации с активным состоянием.',Feedback.SidebarItemStory),
  Breadcrumbs: entry('Навигация','Путь от раздела к текущему объекту.',Feedback.BreadcrumbsStory),
  Accordion: entry('Навигация','Раскрывающийся блок для необязательных подробностей.',Feedback.AccordionStory),
  Tabs: entry('Навигация','Переключение связанных панелей с навигацией стрелками.',Feedback.TabsStory),
  SidebarPanel: entry('Навигация','Боковая панель с закреплёнными шапкой и нижними действиями.',Feedback.SidebarPanelStory),
  ScrollArea: entry('Навигация','Прокрутка с тенями у краёв, за которыми остаётся содержимое.',Feedback.ScrollAreaStory),
  Spinner: entry('Состояния','Индикатор неопределённого ожидания.',Feedback.SpinnerStory),
  Skeleton: entry('Состояния','Плейсхолдер, сохраняющий форму загружаемого содержимого.',Feedback.SkeletonStory),
  Progress: entry('Состояния','Измеримый прогресс операции от 0 до 100.',Feedback.ProgressStory),
  Callout: entry('Состояния','Встроенный в содержимое блок примечания.',Feedback.CalloutStory),
  EmptyState: entry('Состояния','Причина отсутствия данных и один полезный следующий шаг.',Feedback.EmptyStateStory),
  Toast: entry('Состояния','Короткое подтверждение завершённого действия.',Feedback.ToastStory),
  StatusBar: entry('Состояния','Строка текущего состояния документа или операции.',Feedback.StatusBarStory),
  Alert: entry('Состояния','Сообщение со смысловым тоном, подробностями и закрытием.',Feedback.AlertStory),
  Dialog: entry('Окна и меню','Модальное окно для одного законченного действия.',Overlays.DialogStory),
  Drawer: entry('Окна и меню','Боковое или нижнее окно для связанных настроек и свойств.',Overlays.DrawerStory),
  Tooltip: entry('Окна и меню','Подсказка при наведении и фокусе, включая сочетания клавиш.',Overlays.TooltipStory),
  CascadingMenu: entry('Окна и меню','Вложенные команды рядом с кнопкой или точкой вызова.',Overlays.CascadingMenuStory),
  Menu: entry('Окна и меню','Контекстные команды с иконками, разделителями и состояниями.',Overlays.MenuStory),
  Popover: entry('Окна и меню','Небольшая панель рядом с действием, которое её открыло.',Overlays.PopoverStory),
  CommandPalette: entry('Окна и меню','Поиск по командам с выбором результата с клавиатуры.',Overlays.CommandPaletteStory),
} satisfies Record<ComponentName,CatalogRecord>;
export const catalogueComponentNames = (Object.keys(componentCatalog) as ComponentName[]).filter(name=>!('replacement' in manifest.components[name]));
export const componentNames = catalogueComponentNames.filter(name=>manifest.components[name].status!=='archived');
export const registryGroups = manifest.registry.groups;
export const navigationGroups = registry.navigationGroups;
/** Presentation assigns every page once; detailed memberships remain filter facets. */
export function groupCatalogueComponents(names:readonly ComponentName[]) {
  const uniqueNames=[...new Set(names)];
  return navigationGroups.map(group=>({...group,components:uniqueNames.filter(name=>group.groups.includes(componentMetadata(name).primaryGroup))})).filter(group=>group.components.length>0);
}
/** Partial expansion collapses; a fully closed tree expands its visible groups. */
export function toggleCatalogueGroups(groupIds:readonly string[],expandedIds:readonly string[]) {
  return groupIds.some(id=>expandedIds.includes(id))?[]:[...groupIds];
}
export const componentStatuses = manifest.registry.statuses;
export type ComponentStatus = keyof typeof componentStatuses;
export type ComponentStatusFilter = ComponentStatus | 'all';
export function componentMetadata(name: ComponentName) { const record=manifest.components[name]; return {...record,status:catalogSnapshot().statuses[record.id]??record.status as ComponentStatus}; }
/** Archives are discoverable only through their explicit status filter. */
export function filterComponents({status='all',group='all',query=''}:{status?:ComponentStatusFilter;group?:string;query?:string}={}) {
  const term=query.trim().toLocaleLowerCase();
  return catalogueComponentNames.filter(name=>{
    const record=componentMetadata(name);
    return (status==='all'?record.status!=='archived':record.status===status)&&(group==='all'||(record.groups as string[]).includes(group))&&`${name} ${record.id} ${componentCatalog[name].description} ${record.groups.join(' ')}`.toLocaleLowerCase().includes(term);
  });
}
export const foundationPages = [
  {id:'colors',label:'Цвета и темы'},
  {id:'typography',label:'Типографика'},
  {id:'geometry',label:'Размеры и форма'},
  {id:'layers',label:'Поверхности и границы'},
  {id:'behavior',label:'Поведение'},
] as const;
export type FoundationRoute = typeof foundationPages[number]['id'];
export const overviewPages = [{id:"overview",label:"Обзор компонентов"},{id:"installation",label:"Установка"},{id:"changelog",label:"История изменений"},{id:"agents",label:"Инструкции"}] as const;
export type OverviewRoute = typeof overviewPages[number]["id"];
export type CatalogRoute = ComponentName | FoundationRoute | OverviewRoute | 'admin';
export function isComponentRoute(route: CatalogRoute): route is ComponentName { return Object.hasOwn(componentCatalog,route); }
const aliases: Record<string,CatalogRoute> = {tokens:'colors',Badge:'Tag',TypeLabel:'Tag',badge:'Tag','type-label':'Tag',typelabel:'Tag',buttons:'Button',forms:'Input',content:'ContentCard',feedback:'Alert',overlays:'Dialog',workbench:'ActionBar','content-blocks':'Calendar',patterns:'KanbanBoard',rules:'behavior'};
export function resolveRoute(hash: string): CatalogRoute {
  let value=hash.replace(/^#/,'').split('?')[0]; try { value=decodeURIComponent(value); } catch { return 'Button'; }
  if(!value)return 'overview';
  if(value==='admin')return 'admin';
  if(value.toLowerCase().replaceAll('-','')==='markdowneditor') return 'RichTextEditor';
  if(value.toLowerCase().replaceAll('-','')==='floatingfield') return 'Input';
  if (Object.hasOwn(componentCatalog,value)) return value as ComponentName;
  if (overviewPages.some(page=>page.id===value)) return value as OverviewRoute;
  if (foundationPages.some(page=>page.id===value)) return value as FoundationRoute;
  if (Object.hasOwn(aliases,value)) return aliases[value];
  return catalogueComponentNames.find(name=>name.toLowerCase()===value.toLowerCase()||name.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase()===value.toLowerCase())??'Button';
}
export function componentReference(name: ComponentName) { return manifest.components[name]; }

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { Icon, type IconSource } from './primitives.js';
import { OverlayPortal, useOverlayDismiss, useOverlayScope } from './overlay-foundations.js';
import { ScrollArea } from './workbench.js';

export interface CascadingMenuItem {
  id: string;
  label: ReactNode;
  icon?: IconSource;
  shortcut?: ReactNode;
  disabled?: boolean;
  checked?: boolean;
  checkRole?: 'checkbox' | 'radio';
  group?: string;
  presentation?: 'default' | 'swatch' | 'icon';
  accessibleLabel?: string;
  color?: string;
  swatchRole?: 'text' | 'background';
  keepOpen?: boolean;
  danger?: boolean;
  separator?: boolean;
  children?: CascadingMenuItem[];
  onSelect?: () => void;
}
export interface CascadingMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchorRef: RefObject<HTMLElement | null>;
  point?: { x: number; y: number };
  placement?: 'bottom-start' | 'right-start';
  anchorGap?: number;
  items: CascadingMenuItem[];
  label: string;
  className?: string;
  id?: string;
  translucent?: boolean;
}

type Position = {
  left: number;
  top: number;
  maxHeight: number;
  maxWidth: number;
  width?: number;
  visibility: 'visible' | 'hidden';
};
const hidden: Position = { left: 0, top: 0, maxHeight: 0, maxWidth: 0, visibility: 'hidden' };

/** A controlled menu surface; the consumer owns its trigger and context-menu event. */
export function CascadingMenu({
  open,
  onOpenChange,
  anchorRef,
  point,
  placement = 'bottom-start',
  anchorGap = 8,
  items,
  label,
  className,
  id,
  translucent = false,
}: CascadingMenuProps) {
  const root = useRef<HTMLDivElement>(null),
    panels = useRef<(HTMLDivElement | null)[]>([]);
  const [path, setPath] = useState<string[]>([]),
    [positions, setPositions] = useState<Position[]>([]);
  const scope = useOverlayScope(anchorRef, open),
    focusLevel = useRef<number | null>(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    search = useRef('');
  const pointer = useRef({ x: 0, y: 0 }),
    lastPointerMove = useRef(0),
    intent = useRef<{ x: number; y: number; level: number } | null>(null);
  const close = (restore: boolean) => {
    clearTimeout(timer.current);
    onOpenChange(false);
    if (restore) anchorRef.current?.focus({ preventScroll: true });
  };
  useOverlayDismiss(open, root, anchorRef, close);
  useEffect(() => {
    if (!open) {
      focusLevel.current = 0;
      setPath([]);
      setPositions([]);
      return;
    }
    const trackPointer = (event: PointerEvent) => {
      pointer.current = { x: event.clientX, y: event.clientY };
      lastPointerMove.current = performance.now();
    };
    document.addEventListener('pointermove', trackPointer, true);
    return () => {
      clearTimeout(timer.current);
      clearTimeout(searchTimer.current);
      search.current = '';
      document.removeEventListener('pointermove', trackPointer, true);
    };
  }, [open]);
  const levels: CascadingMenuItem[][] = [items];
  for (const id of path) {
    const item = levels.at(-1)?.find((candidate) => candidate.id === id);
    if (!item?.children?.length) break;
    levels.push(item.children);
  }
  useLayoutEffect(() => {
    if (!open) return;
    let frame = 0;
    const update = () => {
      // Client rectangles are scaled by CSS zoom. Layout sizes and fixed
      // offsets are in the portal's own CSS pixels, even for external anchors.
      const zoom = panels.current[0]?.currentCSSZoom || 1;
      const viewport = window.visualViewport,
        left = (viewport?.offsetLeft ?? 0) / zoom,
        top = (viewport?.offsetTop ?? 0) / zoom;
      const width = (viewport?.width ?? window.innerWidth) / zoom,
        height = (viewport?.height ?? window.innerHeight) / zoom,
        gutter = 8,
        gap = 8;
      const rect = anchorRef.current?.getBoundingClientRect();
      const anchor = rect && {
        left: rect.left / zoom, right: rect.right / zoom,
        top: rect.top / zoom, bottom: rect.bottom / zoom,
      };
      const target = point && { x: point.x / zoom, y: point.y / zoom };
      if (!anchor && !target) return;
      const next: Position[] = [],
        widths: number[] = [];
      const preferredWidths = levels.map((items) => {
        if (!items.length || items.some((item) => item.presentation !== 'icon')) return 256;
        const counts = new Map<string, number>();
        for (const item of items) counts.set(item.group ?? '', (counts.get(item.group ?? '') ?? 0) + 1);
        return Math.min(256, Math.max(136, Math.max(...counts.values()) * 36 + 32));
      });
      const panelLimit = Math.max(1, Math.min(256, (width - gutter * 2 - gap * (levels.length - 1)) / levels.length));
      const reserved = preferredWidths.slice(1).reduce((sum, width) => sum + Math.min(width, panelLimit) + gap, 0);
      const opensLeft = (target?.x ?? anchor!.left) > left + width / 2;
      for (let i = 0; i < levels.length; i++) {
        const panel = panels.current[i];
        if (!panel) break;
        let w = Math.min(preferredWidths[i], panelLimit);
        const scrollViewport = panel.querySelector<HTMLElement>('.cap-scroll-viewport');
        const naturalHeight =
          panel.offsetHeight + Math.max(0, (scrollViewport?.scrollHeight ?? 0) - (scrollViewport?.clientHeight ?? 0));
        let h = Math.min(naturalHeight || panel.scrollHeight, height - gutter * 2);
        let maxHeight = Math.max(0, height - gutter * 2);
        let x: number, y: number;
        if (i === 0) {
          const beside = !target && placement === 'right-start';
          const offset = Number.isFinite(anchorGap) ? Math.max(0, anchorGap) : 8;
          x = target?.x ?? anchor!.left;
          if (beside && anchor) {
            const rightStart = anchor.right + offset;
            const rightSpace = Math.max(0, left + width - gutter - rightStart);
            const leftSpace = Math.max(0, anchor.left - offset - left - gutter);
            const placeRight = rightSpace >= w || (leftSpace < w && rightSpace >= leftSpace);
            w = Math.min(w, Math.max(1, placeRight ? rightSpace : leftSpace));
            x = placeRight ? rightStart : anchor.left - offset - w;
          }
          if (opensLeft) x = Math.max(x, left + gutter + reserved);
          else x = Math.min(x, left + width - gutter - w - reserved);
          const below = target?.y ?? (beside ? anchor!.top : anchor!.bottom + offset);
          if (beside) y = below;
          else {
            const aboveEdge = target?.y ?? anchor!.top - offset;
            const availableBelow = Math.max(0, top + height - gutter - below);
            const availableAbove = Math.max(0, aboveEdge - top - gutter);
            const placeAbove = h > availableBelow && availableAbove > availableBelow;
            maxHeight = Math.min(maxHeight, placeAbove ? availableAbove : availableBelow);
            h = Math.min(h, maxHeight);
            y = placeAbove ? aboveEdge - h : below;
          }
        } else {
          const parent = panels.current[i - 1]?.querySelector<HTMLElement>(
            `[data-cascade-index="${levels[i - 1].findIndex((item) => item.id === path[i - 1])}"]`
          );
          if (!parent) break;
          const rect = parent.getBoundingClientRect(),
            parentBounds = panels.current[i - 1]!.getBoundingClientRect(),
            predictedParent = next[i - 1],
            right = predictedParent.left + widths[i - 1] + gap,
            leftSide = predictedParent.left - w - gap;
          x = right + w <= left + width - gutter || leftSide < left + gutter ? right : leftSide;
          y = next[i - 1].top + (rect.top - parentBounds.top) / zoom;
        }
        widths.push(w);
        next.push({
          left: Math.max(left + gutter, Math.min(x, left + width - w - gutter)),
          top: Math.max(top + gutter, Math.min(y, top + height - h - gutter)),
          maxHeight,
          maxWidth: panelLimit,
          width: w,
          visibility: 'visible',
        });
      }
      setPositions((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    panels.current.forEach((panel) => panel && observer?.observe(panel));
    if (anchorRef.current) observer?.observe(anchorRef.current);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      window.visualViewport?.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('scroll', schedule);
    };
  }, [open, anchorRef, point?.x, point?.y, placement, anchorGap, path, items]);
  useLayoutEffect(() => {
    if (!open || !positions[0] || focusLevel.current === null) return;
    const level = focusLevel.current;
    panels.current[level]
      ?.querySelector<HTMLButtonElement>('[role^=menuitem]:not(:disabled)')
      ?.focus({ preventScroll: true });
    focusLevel.current = null;
  }, [open, positions.length]);
  const activate = (level: number, item: CascadingMenuItem, focus = false) => {
    clearTimeout(timer.current);
    intent.current = null;
    if (item.children?.length) {
      if (focus) {
        focusLevel.current = level + 1;
        if (path[level] === item.id)
          requestAnimationFrame(() => {
            panels.current[level + 1]?.querySelector<HTMLButtonElement>('[role^=menuitem]:not(:disabled)')?.focus();
            focusLevel.current = null;
          });
      }
      setPath((old) => [...old.slice(0, level), item.id]);
    } else {
      if (!item.keepOpen) {
        close(true);
        item.onSelect?.();
      } else {
        const index = levels[level].findIndex((entry) => entry.id === item.id);
        item.onSelect?.();
        requestAnimationFrame(() => {
          const panel = panels.current[level];
          if (!panel?.isConnected) return;
          const available = Array.from(panel.querySelectorAll<HTMLButtonElement>('[role^=menuitem]:not(:disabled)'));
          const same = available.find((button) => button.dataset.cascadeId === item.id);
          const fallback = available.reduce<HTMLButtonElement | undefined>(
            (best, button) =>
              !best ||
              Math.abs(Number(button.dataset.cascadeIndex) - index) <
                Math.abs(Number(best.dataset.cascadeIndex) - index)
                ? button
                : best,
            undefined
          );
          (same ?? fallback)?.focus({ preventScroll: true });
        });
      }
    }
  };
  const hover = (level: number, item: CascadingMenuItem) => {
    if (item.disabled) return;
    const change = () => {
      intent.current = null;
      setPath((old) => (item.children?.length ? [...old.slice(0, level), item.id] : old.slice(0, level)));
    };
    if (path[level] && path[level] !== item.id && panels.current[level + 1]) {
      // Retain the current submenu while the pointer travels toward its near edge.
      const child = panels.current[level + 1]!.getBoundingClientRect(),
        origin = intent.current ?? { ...pointer.current, level };
      intent.current = origin;
      const defer = () => {
        const p = pointer.current,
          edge = child.left > origin.x ? child.left : child.right;
        const progress = edge === origin.x ? 1 : (p.x - origin.x) / (edge - origin.x);
        const upper = origin.y + (child.top - 12 - origin.y) * progress,
          lower = origin.y + (child.bottom + 12 - origin.y) * progress;
        if (
          progress >= 0 &&
          progress <= 1 &&
          p.y >= upper &&
          p.y <= lower &&
          performance.now() - lastPointerMove.current < 300
        )
          timer.current = setTimeout(defer, 50);
        else change();
      };
      clearTimeout(timer.current);
      timer.current = setTimeout(defer, 300);
    } else change();
  };
  const keyDown = (event: KeyboardEvent<HTMLDivElement>, level: number) => {
    const buttons = Array.from(
        panels.current[level]?.querySelectorAll<HTMLButtonElement>('[role^=menuitem]:not(:disabled)') ?? []
      ),
      current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const focused = document.activeElement as HTMLButtonElement | null;
    const compact = focused?.closest<HTMLElement>('[data-compact-group]');
    if (compact && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      const choices = Array.from(compact.querySelectorAll<HTMLButtonElement>('[role^=menuitem]:not(:disabled)'));
      const index = choices.indexOf(focused!),
        next = index + (event.key === 'ArrowRight' ? 1 : -1);
      if (next >= 0 && next < choices.length) {
        event.preventDefault();
        choices[next].focus();
        return;
      }
    }
    if (compact && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      const choices = Array.from(compact.querySelectorAll<HTMLButtonElement>('[role^=menuitem]:not(:disabled)'));
      const rect = focused!.getBoundingClientRect(),
        direction = event.key === 'ArrowDown' ? 1 : -1;
      const sameGroup = choices.filter((button) => {
        const candidate = button.getBoundingClientRect();
        return direction * (candidate.top - rect.top) > 1;
      });
      const nearest = (buttons: HTMLButtonElement[]) =>
        buttons.sort((a, b) => {
          const ar = a.getBoundingClientRect(),
            br = b.getBoundingClientRect();
          return (
            Math.abs(ar.top - rect.top) - Math.abs(br.top - rect.top) ||
            Math.abs(ar.left - rect.left) - Math.abs(br.left - rect.left)
          );
        })[0];
      if (sameGroup.length) {
        event.preventDefault();
        nearest(sameGroup)?.focus();
        return;
      }
      const siblings = Array.from(compact.parentElement?.children ?? []),
        position = siblings.indexOf(compact);
      const nextGroup = siblings[position + direction] as HTMLElement | undefined;
      if (nextGroup?.hasAttribute('data-compact-group')) {
        const next = Array.from(nextGroup.querySelectorAll<HTMLButtonElement>('[role^=menuitem]:not(:disabled)'));
        if (next.length) {
          event.preventDefault();
          nearest(next)?.focus();
          return;
        }
      }
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const index =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? buttons.length - 1
            : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[index]?.focus();
    } else if (event.key === 'ArrowRight') {
      const index = Number((document.activeElement as HTMLElement)?.dataset.cascadeIndex),
        item = levels[level][index];
      if (item?.children?.length) {
        event.preventDefault();
        activate(level, item, true);
      }
    } else if ((event.key === 'ArrowLeft' || event.key === 'Escape') && levels.length > 1) {
      // Pointer hover can open deeper levels without moving keyboard focus. Close
      // the deepest visible level, regardless of which ancestor holds focus.
      event.preventDefault();
      event.stopPropagation();
      const parentLevel = levels.length - 2;
      const index = levels[parentLevel].findIndex((item) => item.id === path[parentLevel]);
      focusLevel.current = null;
      setPath((old) => old.slice(0, parentLevel));
      panels.current[parentLevel]
        ?.querySelector<HTMLButtonElement>(`[data-cascade-index="${index}"]`)
        ?.focus({ preventScroll: true });
    } else if (event.key === 'Tab') close(false);
    else if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      clearTimeout(searchTimer.current);
      search.current += event.key.toLocaleLowerCase();
      const term = [...search.current].every((char) => char === search.current[0]) ? search.current[0] : search.current;
      [...buttons.slice(current + 1), ...buttons.slice(0, current + 1)]
        .find((button) =>
          (button.getAttribute('aria-label') ?? button.querySelector('.cap-cascading-label')?.textContent)
            ?.trim()
            .toLocaleLowerCase()
            .startsWith(term)
        )
        ?.focus();
      searchTimer.current = setTimeout(() => {
        search.current = '';
      }, 600);
    }
  };
  if (!open) return null;
  return (
    <OverlayPortal anchor={anchorRef} panel={root}>
      <div ref={root} className="cap-cascading-root" {...scope} data-surface={translucent ? 'glass' : 'overlay'}>
        {levels.map((levelItems, level) => (
          <div
            key={level}
            ref={(node) => {
              panels.current[level] = node;
            }}
            className={['cap-cascading-menu', className].filter(Boolean).join(' ')}
            {...scope}
            data-surface={translucent ? 'glass' : 'floating'}
            style={(positions[level] ?? hidden) as CSSProperties}
            role="menu"
            id={level === 0 ? id : undefined}
            aria-label={
              level === 0
                ? label
                : String(levels[level - 1].find((item) => item.id === path[level - 1])?.label ?? label)
            }
            onKeyDown={(event) => keyDown(event, level)}
            onPointerEnter={() => {
              if (level > 0) {
                clearTimeout(timer.current);
                intent.current = null;
              }
            }}
          >
            <ScrollArea
              label={label}
              fade
              scrollbar="auto"
              className="cap-cascading-scroll"
              viewportProps={{ tabIndex: -1, role: 'presentation' }}
            >
              {levelItems.map((item, index) => {
                if (item.group && index > 0 && levelItems[index - 1].group === item.group) return null;
                const end = item.group
                  ? levelItems.findIndex(
                      (candidate, candidateIndex) => candidateIndex > index && candidate.group !== item.group
                    )
                  : index + 1;
                const groupItems = levelItems.slice(index, end < 0 ? undefined : end);
                return (
                  <div
                    key={item.id}
                    role={item.group ? 'group' : 'none'}
                    aria-label={item.group}
                    data-compact-group={item.presentation && item.presentation !== 'default' ? '' : undefined}
                    className={
                      item.presentation && item.presentation !== 'default'
                        ? 'cap-cascading-compact-group'
                        : 'cap-cascading-group'
                    }
                  >
                    {item.group && item.presentation && item.presentation !== 'default' && (
                      <div className="cap-cascading-caption" aria-hidden="true">
                        {item.group}
                      </div>
                    )}
                    {groupItems.map((entry, offset) => (
                      <div
                        key={entry.id}
                        role="none"
                        className={
                          entry.presentation && entry.presentation !== 'default'
                            ? 'cap-cascading-compact-wrap'
                            : undefined
                        }
                      >
                        {entry.separator && <hr className="cap-menu-separator" />}
                        <button
                          type="button"
                          role={
                            entry.checked === undefined
                              ? 'menuitem'
                              : entry.checkRole === 'checkbox'
                                ? 'menuitemcheckbox'
                                : 'menuitemradio'
                          }
                          aria-checked={entry.checked}
                          className={[
                            'cap-menu-item',
                            'cap-cascading-item',
                            entry.presentation && entry.presentation !== 'default' && 'cap-cascading-compact',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          aria-label={
                            entry.accessibleLabel ??
                            (entry.presentation && entry.presentation !== 'default' && typeof entry.label === 'string'
                              ? entry.label
                              : undefined)
                          }
                          title={
                            entry.presentation && entry.presentation !== 'default'
                              ? (entry.accessibleLabel ?? (typeof entry.label === 'string' ? entry.label : undefined))
                              : undefined
                          }
                          data-presentation={entry.presentation}
                          data-swatch-role={entry.swatchRole}
                          data-accent={entry.color}
                          data-default-swatch={(entry.presentation === 'swatch' && !entry.color) || undefined}
                          data-cascade-id={entry.id}
                          data-cascade-index={index + offset}
                          data-expanded={path[level] === entry.id || undefined}
                          data-danger={entry.danger || undefined}
                          disabled={entry.disabled}
                          tabIndex={-1}
                          aria-haspopup={entry.children?.length ? 'menu' : undefined}
                          aria-expanded={entry.children?.length ? path[level] === entry.id : undefined}
                          onPointerEnter={(event) => {
                            if (event.pointerType !== 'touch') hover(level, entry);
                          }}
                          onClick={() => activate(level, entry, !!entry.children?.length)}
                        >
                          {entry.presentation === 'swatch' ? (
                            <span className="cap-cascading-swatch" aria-hidden="true">
                              {entry.swatchRole === 'text' ? 'A' : null}
                              {entry.checked && <Icon name="check" size={12} />}
                            </span>
                          ) : (
                            entry.icon && <Icon name={entry.icon} />
                          )}
                          {(!entry.presentation || entry.presentation === 'default') && (
                            <span className="cap-cascading-label">{entry.label}</span>
                          )}
                          {entry.shortcut && <span className="cap-cascading-shortcut">{entry.shortcut}</span>}
                          {entry.checked && entry.presentation !== 'swatch' && (
                            <Icon name="check" size={14} aria-hidden="true" />
                          )}
                          {!!entry.children?.length && <Icon name="chevron" size={14} aria-hidden="true" />}
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })}
            </ScrollArea>
          </div>
        ))}
      </div>
    </OverlayPortal>
  );
}

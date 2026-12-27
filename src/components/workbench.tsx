import { DisclosureChevron } from './disclosure-chevron.js';
import type { Surface } from './surface.js';
import { useTranslate } from './locale.js';
import { FeedbackIcon, feedbackColor, type FeedbackStyleProps } from './feedback.js';
import { MovingHighlight, SharedHoverForegroundContext } from './moving-highlight.js';
import {
  Children, Fragment, isValidElement, forwardRef, useCallback, useEffect, useId, useLayoutEffect, useRef, useState,
  type CSSProperties, type HTMLAttributes, type ReactNode,
} from 'react';
import { Counter, Button, Icon, IconButton, cx, type ButtonProps, type Color, type IconName, type Size } from './primitives.js';
import { Input, type InputProps } from './forms.js';
import { Menu, type MenuItem } from './overlays.js';
import { scrollFadeProgress, type ScrollFadeDirection, type ScrollFadeSize } from './scroll-fade.js';
export type { ScrollFadeDirection, ScrollFadeSize } from './scroll-fade.js';

export interface ScrollEdges { top: boolean; right: boolean; bottom: boolean; left: boolean }
export interface ScrollAreaProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  axis?: 'vertical' | 'horizontal' | 'both';
  scrollbar?: 'auto' | 'hidden';
  /** Compatibility switch. Explicit fade takes precedence. */
  shadows?: boolean;
  fade?: boolean | ScrollFadeDirection;
  /** CSS length/percentage, or pixels. Default min(12%, space-10). */
  fadeSize?: ScrollFadeSize;
  /** Scroll distance in pixels for a full fade; zero reveals immediately. */
  fadeReveal?: number;
  viewportClassName?: string;
  contentClassName?: string;
  viewportProps?: HTMLAttributes<HTMLDivElement>;
  onEdgesChange?: (edges: ScrollEdges) => void;
  /** An overlay outside the clipped viewport. Its measured height reserves scroll clearance. */
  floating?: ReactNode;
}
/** The ref points to the native scrolling viewport, not its decorative wrapper. */
export const ScrollArea = /* @__PURE__ */ forwardRef<HTMLDivElement, ScrollAreaProps>(function ScrollArea({
  label, axis = 'vertical', scrollbar = axis === 'horizontal' ? 'hidden' : 'auto', shadows = true, fade, fadeSize, fadeReveal, viewportClassName, contentClassName, viewportProps,
  onEdgesChange, floating, children, className, style, ...props
}, ref) {
  const viewport = useRef<HTMLDivElement>(null), content = useRef<HTMLDivElement>(null), floatingLayer = useRef<HTMLDivElement>(null);
  const fades = useRef<Partial<Record<keyof ScrollEdges, HTMLDivElement>>>({});
  const metrics = useRef({ rtl: false, reveal: 96 });
  const [floatingHeight, setFloatingHeight] = useState(0);
  useLayoutEffect(() => {
    const node = floatingLayer.current;
    if (!node) { setFloatingHeight(0); return; }
    const measureFloating = () => setFloatingHeight(node.getBoundingClientRect().height);
    measureFloating();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measureFloating);
    observer?.observe(node);
    return () => observer?.disconnect();
  }, [floating]);
  const notify = useRef(onEdgesChange); notify.current = onEdgesChange;
  const [edges, setEdges] = useState<ScrollEdges>({ top: false, right: false, bottom: false, left: false });
  const previous = useRef<ScrollEdges | null>(null);
  const fadeDirection: ScrollFadeDirection = fade === false ? 'none' : fade === true ? axis : fade ?? (shadows ? axis : 'none');
  const measure = useCallback((refreshContext = false) => {
    const node = viewport.current; if (!node) return;
    const vertical = axis !== 'horizontal', horizontal = axis !== 'vertical';
    if (refreshContext) {
      const computed = getComputedStyle(node);
      const tokenReveal = (parseFloat(computed.getPropertyValue('--cap-space-12')) || 48) * 2;
      const cssReveal = parseFloat(computed.getPropertyValue('--cap-scroll-fade-reveal'));
      metrics.current = { rtl: horizontal && computed.direction === 'rtl', reveal: Number.isFinite(fadeReveal) ? Math.max(0, fadeReveal!) : Number.isFinite(cssReveal) ? Math.max(0, cssReveal) : tokenReveal };
    }
    const { rtl, reveal } = metrics.current;
    const horizontalRange = Math.max(0, node.scrollWidth - node.clientWidth);
    const horizontalOffset = Math.max(0, Math.min(horizontalRange, rtl ? -node.scrollLeft : node.scrollLeft)), horizontalRemaining = horizontalRange - horizontalOffset;
    // A one-pixel tolerance avoids flicker from fractional scroll positions and zoom.
    const next = {
      top: vertical && node.scrollTop > 1,
      bottom: vertical && node.scrollHeight - node.clientHeight - node.scrollTop > 1,
      left: horizontal && (rtl ? horizontalRemaining : horizontalOffset) > 1,
      right: horizontal && (rtl ? horizontalOffset : horizontalRemaining) > 1,
    };
    const progress = scrollFadeProgress(node, axis, fadeDirection, reveal, rtl);
    // Change only the four small overlay opacities. Inherited custom properties and
    // full-viewport masks would invalidate the whole scrolling content on Windows.
    for (const edge of ['top','right','bottom','left'] as const) {
      const fadeNode = fades.current[edge], value = String(progress[edge]);
      if (fadeNode && fadeNode.style.opacity !== value) fadeNode.style.opacity = value;
    }
    if (!previous.current || Object.keys(next).some(key => next[key as keyof ScrollEdges] !== previous.current?.[key as keyof ScrollEdges])) {
      previous.current = next; setEdges(next); notify.current?.(next);
    }
  }, [axis, fadeDirection, fadeReveal]);
  useLayoutEffect(() => {
    const refresh = () => measure(true);
    refresh();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh);
    if (viewport.current) observer?.observe(viewport.current);
    if (content.current) observer?.observe(content.current);
    window.addEventListener('resize', refresh);
    return () => { observer?.disconnect(); window.removeEventListener('resize', refresh); };
  }, [measure]);
  useLayoutEffect(() => measure(true), [children, measure, style, props.dir, viewportProps?.dir, viewportProps?.style]);
  const { onScroll, className: viewportExtraClass, ...restViewport } = viewportProps ?? {};
  return <div className={cx('cap-scroll-area', className)} data-axis={axis} data-scrollbar={scrollbar} data-shadows={fadeDirection !== 'none' || undefined} data-fade={fadeDirection}
    data-scroll-top={edges.top || undefined} data-scroll-right={edges.right || undefined}
    data-scroll-bottom={edges.bottom || undefined} data-scroll-left={edges.left || undefined} data-floating={!!floating || undefined} style={{...style, ...(fadeSize !== undefined ? {'--cap-scroll-fade-size':typeof fadeSize === 'number' ? `${Number.isFinite(fadeSize)?Math.max(0,fadeSize):0}px` : fadeSize} : {}), '--cap-floating-height': `${floatingHeight}px`} as CSSProperties} {...props}>
    <div {...restViewport} ref={node => { viewport.current = node; if (typeof ref === 'function') ref(node); else if (ref) ref.current = node; }}
      className={cx('cap-scroll-viewport', viewportClassName, viewportExtraClass)} role={restViewport.role ?? 'region'}
      aria-label={restViewport['aria-label'] ?? label} tabIndex={restViewport.tabIndex ?? 0}
      onScroll={event => { measure(); onScroll?.(event); }}>
      <div ref={content} className={cx('cap-scroll-content', contentClassName)}>{children}</div>
    </div>
    {(['top', 'right', 'bottom', 'left'] as const).map(edge => <div key={edge} aria-hidden="true" className="cap-scroll-fade" data-edge={edge} ref={node => { if (node) fades.current[edge] = node; else delete fades.current[edge]; }} />)}
    {floating && <div ref={floatingLayer} className="cap-scroll-floating">{floating}</div>}
  </div>;
});

export interface ButtonGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'prefix'> {
  label: string;
  attached?: boolean;
  appearance?: 'default' | 'framed';
  size?: Size;
  orientation?: 'horizontal' | 'vertical';
  prefix?: ReactNode;
  color?: Color | 'inherit';
}
export function ButtonGroup({ label, attached = true, appearance = 'default', size, orientation = 'horizontal', prefix, color = 'neutral', className, children, ...props }: ButtonGroupProps) {
  const track = useRef<HTMLDivElement>(null);
  return <div role="group" aria-label={label} className={cx('cap-button-group', className)} data-appearance={appearance} data-attached={attached || undefined} data-size={size} data-orientation={orientation} data-color={color} data-accent={color === 'inherit' ? undefined : color} {...props}>
    {prefix !== undefined && <span className="cap-button-group-prefix">{(typeof prefix === 'number' || typeof prefix === 'string') ? <Counter value={prefix} size={size ?? 'md'} variant="plain"/> : prefix}</span>}<div ref={track} className={cx("cap-button-group-items", attached && "cap-shared-hover")} data-moving={attached||undefined}>{attached&&<MovingHighlight root={track} hover/>}{children}</div>
  </div>;
}

export interface SplitButtonProps extends Omit<ButtonProps, 'children' | 'trailing'> {
  label: string;
  menuLabel?: string;
  layout?: 'joined' | 'separated';
  items: MenuItem[];
}
export function SplitButton({ label, menuLabel: suppliedMenuLabel, items, className, size, layout = 'joined', variant = 'primary', disabled, loading, ...props }: SplitButtonProps) {
  const t = useTranslate();
  const menuLabel = suppliedMenuLabel === undefined ? (`${label}${t(": дополнительные действия", ": more actions")}`) : suppliedMenuLabel;

  return <div className={cx('cap-split-button', className)} data-layout={layout} data-variant={variant} data-size={size} role="group" aria-label={label}>
    <Button {...props} size={size} variant={variant} disabled={disabled} loading={loading}>{label}</Button>
    <Menu label={menuLabel} icon="down" items={items} variant={variant} size={size} disabled={disabled || loading} />
  </div>;
}

export interface ActionBarProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  size?: Size;
  orientation?: 'horizontal' | 'vertical';
  rovingFocus?: boolean;
}
const actionSelector = 'button:not(:disabled),a[href],[role="button"][tabindex]:not([aria-disabled="true"])';
export function ActionBar({ label, size, orientation = 'horizontal', rovingFocus = true, className, children, onKeyDown, onFocusCapture, ...props }: ActionBarProps) {
  const root = useRef<HTMLDivElement>(null);
  const actions = () => Array.from(root.current?.querySelectorAll<HTMLElement>(actionSelector) ?? [])
    .filter(node => !node.closest('[hidden],[inert],[aria-hidden="true"],[role="menu"]'));
  const activate = (current: HTMLElement) => actions().forEach(node => { node.tabIndex = node === current ? 0 : -1; });
  useEffect(() => {
    if (!rovingFocus) return;
    const controls = actions();
    const initialTabIndices = controls.map(node => node.getAttribute('tabindex'));
    if (controls.length) activate(controls.find(node => node === document.activeElement) ?? controls.find(node => node.tabIndex === 0) ?? controls[0]);
    return () => controls.forEach((node, index) => { const original = initialTabIndices[index]; if (original === null) node.removeAttribute('tabindex'); else node.setAttribute('tabindex', original); });
  }, [children, rovingFocus]);
  return <div ref={root} className={cx('cap-action-bar', className)} data-size={size} role="toolbar" aria-label={label} aria-orientation={orientation} {...props}
    onFocusCapture={event => { onFocusCapture?.(event); if (rovingFocus && actions().includes(event.target as HTMLElement)) activate(event.target as HTMLElement); }}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (!rovingFocus || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const controls = actions(), index = controls.indexOf(event.target as HTMLElement);
      if (index < 0) return;
      const previousKey = orientation === 'horizontal' ? 'ArrowLeft' : 'ArrowUp';
      const nextKey = orientation === 'horizontal' ? 'ArrowRight' : 'ArrowDown';
      if (![previousKey, nextKey, 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? controls.length - 1 : (index + (event.key === nextKey ? 1 : -1) + controls.length) % controls.length;
      activate(controls[next]); controls[next].focus();
    }}>{children}</div>;
}
export interface FloatingActionBarProps extends ActionBarProps {
  position?: 'static' | 'sticky';
  leading?: ReactNode;
  trailing?: ReactNode;
  variant?: 'surface' | 'divided';
  action?: {label:string; icon:import('./primitives.js').IconSource; onClick:()=>void; variant?: 'primary' | 'accent'; disabled?:boolean};
}
function floatingSegments(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap(child => isValidElement<{children?: ReactNode}>(child) && child.type === Fragment
    ? floatingSegments(child.props.children) : [child]);
}
export function FloatingActionBar({ position = 'sticky', size = 'md', leading, trailing, children, className, variant = 'surface', action, orientation = 'horizontal', ...props }: FloatingActionBarProps) {
  const hoverRoot = useRef<HTMLDivElement>(null);
  return <ActionBar className={cx('cap-floating-action-bar', className)} data-position={position} data-variant={variant} data-surface="floating" size={size} orientation={orientation} {...props}>
    {leading && <div className="cap-floating-leading-slot">{leading}</div>}
    <SharedHoverForegroundContext value={true}><div ref={hoverRoot} className="cap-floating-items cap-shared-hover" data-shared-hover-plane><MovingHighlight root={hoverRoot} hover target=".cap-button:not(:disabled):not([data-variant=primary]):not([data-variant=accent]):not([data-variant=accent-secondary]),.cap-select-trigger:not(:disabled),.cap-combobox-input-wrap:not(:has(input:disabled))"/>{variant==='divided'?floatingSegments(children).map((child,index)=><div className="cap-floating-segment" key={isValidElement(child) ? child.key ?? index : index}>{child}</div>):children}</div></SharedHoverForegroundContext>
    {(action || (trailing && orientation==='horizontal')) && <div className="cap-floating-trailing-slot">{action ? orientation==='vertical' ? <IconButton label={action.label} icon={action.icon} variant={action.variant??'accent'} onClick={action.onClick} disabled={action.disabled}/> : <Button variant={action.variant??'accent'} onClick={action.onClick} disabled={action.disabled} leading={<Icon name={action.icon}/>}>{action.label}</Button> : trailing}</div>}
  </ActionBar>;
}

/** @deprecated Use InputProps with labelPlacement="inside" for new fields. */
export interface FloatingFieldProps extends Omit<InputProps, 'labelPlacement'> { label: string; inputClassName?: string }
/** @deprecated Use Input with labelPlacement="inside"; retained for compatibility. */
export const FloatingField = /* @__PURE__ */ forwardRef<HTMLInputElement, FloatingFieldProps>(function FloatingField({ className, inputClassName, ...props }, ref) {
  return <div className={cx('cap-floating-field',className)}><Input {...props} ref={ref} labelPlacement="inside" className={inputClassName}/></div>;
});

export type { FeedbackTone } from './feedback.js';
export interface StatusBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color'>, FeedbackStyleProps {
  variant?: 'plain' | 'surface';
  leading?: ReactNode;
  trailing?: ReactNode;
  busy?: boolean;
}
export function StatusBar({ tone = 'neutral', color, appearance = 'neutral', contrast = false, surface = 'inherit', variant = 'plain', leading, trailing, busy, children, className, ...props }: StatusBarProps) {
  return <div className={cx('cap-status-bar', 'cap-feedback', className)} role="status" aria-live="polite" aria-busy={busy || undefined} data-variant={variant} data-tone={tone} data-feedback-appearance={appearance} data-contrast={contrast || undefined} data-surface={surface === 'inherit' ? undefined : surface} data-accent={appearance === 'neutral' ? undefined : feedbackColor(tone,color)} {...props}>
    <div className="cap-status-main">{leading ?? <FeedbackIcon className="cap-status-indicator" tone={tone} color={color} contrast={contrast}/>}<span>{children}</span></div>
    {trailing && <div className="cap-status-trailing">{trailing}</div>}
  </div>;
}

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'color'>, FeedbackStyleProps {
  title: ReactNode;
  icon?: ReactNode;
  expandable?: boolean;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  onDismiss?: () => void;
  dismissLabel?: string;
}
export function Alert({ title, tone = 'info', color, appearance = 'neutral', contrast = false, surface = 'inherit', icon, expandable = false, expanded, defaultExpanded = false, onExpandedChange,
  onDismiss, dismissLabel: suppliedDismissLabel, children, className, ...props }: AlertProps) {
  const t = useTranslate();
  const dismissLabel = suppliedDismissLabel === undefined ? (t("Закрыть уведомление", "Dismiss notification")) : suppliedDismissLabel;

  const id = useId(), [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const isExpanded = !expandable || (expanded ?? internalExpanded), hasBody = children !== undefined && children !== null;
  const toggleRef = useRef<HTMLButtonElement>(null), bodyRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!isExpanded && bodyRef.current?.contains(document.activeElement)) toggleRef.current?.focus();
  }, [isExpanded]);
  const titleContent = <><FeedbackIcon className="cap-alert-icon" tone={tone} color={color} contrast={contrast}>{icon}</FeedbackIcon>
    <span className="cap-alert-title">{title}</span>{expandable && hasBody && <span className="cap-alert-action" aria-hidden="true"><DisclosureChevron expanded={isExpanded} closed="right" size={15} className="cap-alert-chevron"/></span>}</>;
  return <div className={cx('cap-alert', 'cap-feedback', className)} role={tone === 'danger' ? 'alert' : 'status'} data-tone={tone} data-feedback-appearance={appearance} data-contrast={contrast || undefined} data-surface={surface === 'inherit' ? undefined : surface} data-accent={appearance === 'neutral' ? undefined : feedbackColor(tone,color)} data-expanded={isExpanded || undefined} {...props}>
    <div className="cap-alert-header" data-dismissible={!!onDismiss || undefined}>
      {expandable && hasBody ? <button ref={toggleRef} type="button" className="cap-alert-toggle" aria-expanded={isExpanded} aria-controls={`${id}-body`} onClick={() => {
        if (expanded === undefined) setInternalExpanded(!isExpanded); onExpandedChange?.(!isExpanded);
      }}>{titleContent}</button> : <div className="cap-alert-heading">{titleContent}</div>}
      {onDismiss && <IconButton className="cap-alert-dismiss" label={dismissLabel} icon="close" variant="ghost" size="sm" onClick={onDismiss} />}
    </div>
    {hasBody && <div ref={bodyRef} id={`${id}-body`} className="cap-alert-body" data-open={isExpanded || undefined} aria-hidden={!isExpanded} inert={!isExpanded}>
      <div><div className="cap-alert-body-content">{children}</div></div>
    </div>}
  </div>;
}

export interface SidebarPanelProps extends HTMLAttributes<HTMLElement> {
  label: string;
  header?: ReactNode;
  footer?: ReactNode;
  footerAlign?: 'start' | 'center' | 'end' | 'stretch';
  width?: CSSProperties['width'];
  surface?: Surface | 'inherit';
}
export function SidebarPanel({ label, header, footer, footerAlign = 'start', width, surface = 'inherit', className, children, style, ...props }: SidebarPanelProps) {
  const t = useTranslate();

  const hoverRoot = useRef<HTMLDivElement>(null);
  return <aside aria-label={label} className={cx('cap-sidebar-panel', className)} data-surface={surface === 'inherit' ? undefined : surface} style={{ ...style, ...(width !== undefined ? { width } : {}) }} {...props}>
    {header && <div className="cap-sidebar-panel-header">{header}</div>}
    <ScrollArea label={`${label}${t(": содержимое", ": content")}`} className="cap-sidebar-panel-scroll" contentClassName="cap-sidebar-panel-content"><div ref={hoverRoot} className="cap-sidebar-panel-items cap-shared-hover"><MovingHighlight root={hoverRoot} hover target=".cap-sidebar-item:not(:disabled),.cap-accordion[data-variant=navigation] > summary"/>{children}</div></ScrollArea>
    {footer && <div className="cap-sidebar-panel-footer" data-align={footerAlign}>{footer}</div>}
  </aside>;
}

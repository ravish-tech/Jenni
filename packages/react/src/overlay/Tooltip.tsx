import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  type ToggleEvent,
} from 'react';
import { createTooltip } from 'jenni-core/behaviors/tooltip.js';
import {
  alignAttr,
  cx,
  flag,
  mergeRefs,
  useControllable,
  type FloatingAlign,
  type FloatingSide,
} from './types';

export interface TooltipProps extends Omit<ComponentProps<'div'>, 'content'> {
  /** Tooltip label / content rendered inside the floating bubble. */
  content?: ReactNode;
  /** Single trigger element wrapped by the tooltip. */
  children: ReactNode;
  side?: FloatingSide;
  align?: FloatingAlign;
  arrow?: boolean;
  /** Open delay in ms (default 450). Moving between warm tooltips is instant. */
  delay?: number;
  /** Keyboard shortcut hint, e.g. "⌘K" or ['⌘', 'K']. */
  kbd?: string | string[];
  /** Override `--j-tooltip-max-width` (e.g. `'24rem'` or `320`). */
  maxWidth?: string | number;
  disabled?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function Tooltip({
  content,
  children,
  side = 'top',
  align = 'center',
  arrow,
  delay,
  kbd,
  maxWidth,
  disabled,
  open,
  defaultOpen,
  onOpenChange,
  id: idProp,
  className,
  style,
  onToggle,
  ref,
  ...rest
}: TooltipProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const tipRef = useRef<HTMLDivElement | null>(null);
  const ctlRef = useRef<ReturnType<typeof createTooltip> | null>(null);
  const boundTriggerRef = useRef<HTMLElement | null>(null);
  const [isOpen, setOpen] = useControllable(open, defaultOpen ?? false, onOpenChange);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  const bindTrigger = useCallback(
    (force = false) => {
      const tip = tipRef.current;
      const trigger = (tip?.previousElementSibling as HTMLElement | null) ?? null;
      if (!force && trigger === boundTriggerRef.current && (ctlRef.current !== null || !trigger || disabled)) {
        return;
      }
      ctlRef.current?.destroy();
      ctlRef.current = null;
      boundTriggerRef.current = null;
      if (!tip || !trigger || disabled) return;
      boundTriggerRef.current = trigger;
      const ctl = createTooltip(trigger, tip, { delay, side });
      ctlRef.current = ctl;
      if (isOpenRef.current) ctl.show(true);
    },
    [disabled, delay, side],
  );

  useEffect(() => {
    bindTrigger(true);
    const parent = tipRef.current?.parentElement;
    let mo: MutationObserver | null = null;
    if (parent && typeof MutationObserver !== 'undefined') {
      mo = new MutationObserver(() => bindTrigger(false));
      mo.observe(parent, { childList: true });
    }
    return () => {
      mo?.disconnect();
      ctlRef.current?.destroy();
      ctlRef.current = null;
      boundTriggerRef.current = null;
    };
  }, [bindTrigger]);

  useEffect(() => {
    bindTrigger(false);
  });

  useEffect(() => {
    if (open === undefined) return;
    const ctl = ctlRef.current;
    if (!ctl) return;
    if (open) ctl.show(true);
    else ctl.hide();
  }, [open]);

  const handleToggle = (e: ToggleEvent<HTMLDivElement>) => {
    onToggle?.(e);
    const next = e.newState === 'open';
    setOpen(next);
    if (open !== undefined && next !== open) {
      if (open) ctlRef.current?.show(true);
      else ctlRef.current?.hide();
    }
  };

  const keys = kbd == null ? [] : Array.isArray(kbd) ? kbd : [kbd];
  const mergedStyle: CSSProperties | undefined =
    maxWidth != null
      ? ({
          '--j-tooltip-max-width': typeof maxWidth === 'number' ? `${maxWidth}px` : maxWidth,
          ...style,
        } as CSSProperties)
      : style;

  return (
    <>
      {children}
      <div
        {...rest}
        id={id}
        ref={mergeRefs(tipRef, ref)}
        className={cx('j-tooltip', className)}
        popover="manual"
        role="tooltip"
        data-side={side}
        data-align={alignAttr(align)}
        data-arrow={flag(arrow)}
        style={mergedStyle}
        onToggle={handleToggle}
      >
        {content}
        {keys.map((k, i) => (
          <kbd key={`${k}-${i}`} className="j-tooltip__kbd">
            {k}
          </kbd>
        ))}
      </div>
    </>
  );
}

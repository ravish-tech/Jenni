import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  type ComponentProps,
  type ReactNode,
  type Ref,
  type ToggleEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { createPopover } from 'jenni-core/behaviors/popover.js';
import { useTeleportPortal } from '../composables/JenniProvider';
import {
  alignAttr,
  cx,
  flag,
  mergeRefs,
  sizeAttr,
  useControllable,
  type FloatingAlign,
  type FloatingSide,
  type OverlaySize,
} from './types';

export interface PopoverProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** Trigger element rendered right before the popover panel. */
  trigger?: ReactNode;
  /** Element id to anchor to when `trigger` is omitted. */
  anchor?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: FloatingSide;
  align?: FloatingAlign;
  size?: OverlaySize;
  padding?: 'none';
  arrow?: boolean;
  /** Portal `.j-popover` panel into `document.body` (or selector / element); defaults to `config?.teleport ?? false`. */
  teleport?: boolean | string | HTMLElement;
  children?: ReactNode | ((api: { close: () => void }) => ReactNode);
}

export function Popover({
  trigger,
  anchor,
  open,
  defaultOpen,
  onOpenChange,
  side = 'bottom',
  align = 'center',
  size = 'md',
  padding,
  arrow,
  teleport,
  id: idProp,
  className,
  onToggle,
  children,
  ref,
  ...rest
}: PopoverProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const [isOpen, setOpen] = useControllable(open, defaultOpen ?? false, onOpenChange);
  const { shouldPortal, portalTarget, mounted } = useTeleportPortal(teleport, false);
  const hasTrigger = trigger != null;

  const close = useCallback(() => {
    const el = panelRef.current;
    if (el?.matches(':popover-open')) {
      try {
        el.hidePopover();
      } catch {
        /* already hidden */
      }
    }
    setOpen(false);
  }, [setOpen]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const triggerEl = (hasTrigger
      ? (triggerRef.current ?? (!shouldPortal ? panel.previousElementSibling : null))
      : anchor
        ? document.getElementById(anchor)
        : null) as HTMLElement | null;
    if (!triggerEl) return;
    return createPopover(triggerEl, panel, { side });
  }, [hasTrigger, anchor, side, shouldPortal, portalTarget, mounted]);

  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const domOpen = el.matches(':popover-open');
    if (isOpen && !domOpen) {
      try {
        el.showPopover();
      } catch {
        /* ignore */
      }
    } else if (!isOpen && domOpen) {
      try {
        el.hidePopover();
      } catch {
        /* ignore */
      }
    }
  }, [isOpen, open, shouldPortal, portalTarget, mounted]);

  const handleToggle = (e: ToggleEvent<HTMLDivElement>) => {
    onToggle?.(e);
    const next = e.newState === 'open';
    setOpen(next);
  };

  const renderedTrigger = isValidElement<{ ref?: Ref<HTMLElement> }>(trigger)
    ? cloneElement(trigger, { ref: mergeRefs(trigger.props.ref, triggerRef) })
    : trigger;

  const panelNode = (
    <div
      {...rest}
      id={id}
      ref={mergeRefs(panelRef, ref)}
      className={cx('j-popover', className)}
      popover="auto"
      data-side={side}
      data-align={alignAttr(align)}
      data-size={sizeAttr(size)}
      data-padding={padding}
      data-arrow={flag(arrow)}
      onToggle={handleToggle}
    >
      {typeof children === 'function' ? children({ close }) : children}
    </div>
  );

  return (
    <>
      {renderedTrigger}
      {!shouldPortal ? panelNode : portalTarget ? createPortal(panelNode, portalTarget) : null}
    </>
  );
}

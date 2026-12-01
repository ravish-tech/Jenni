import {
  use,
  useEffect,
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { choiceGridKeydown, syncChoiceTabStops } from 'jenni-core/behaviors/choice-grid.js';
import { Icon } from '../display/Icon';
import {
  ChoiceGridContext,
  FieldContext,
  cx,
  flag,
  mergeRefs,
  sizeAttr,
  useControllable,
  type ChoiceCardLayout,
  type ChoiceCardOption,
  type ChoiceGridCols,
  type Size,
  type Tone,
} from './types';

export type ChoiceGridValue = string | number | Array<string | number>;

export interface RadioCardProps extends Omit<ComponentProps<'button'>, 'value' | 'onChange'> {
  value: string | number;
  label?: ReactNode;
  description?: ReactNode;
  /** Leading icon name resolved via Icon / icon registry, or a custom ReactNode. */
  icon?: string | ReactNode;
  /** Optional trailing metadata text or node rendered next to the title. */
  addon?: ReactNode;
  /** Controlled checked state when used standalone outside ChoiceGrid. */
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  size?: Size;
  tone?: Tone;
  layout?: ChoiceCardLayout;
  /** Show the trailing radio/checkbox indicator circle/box (default true). */
  indicator?: boolean;
  invalid?: boolean;
  name?: string;
}

export function RadioCard({
  value,
  label,
  description,
  icon,
  addon,
  checked,
  onCheckedChange,
  size,
  tone,
  layout,
  indicator,
  disabled,
  invalid,
  name,
  className,
  onClick,
  children,
  ...rest
}: RadioCardProps) {
  const group = use(ChoiceGridContext);

  useEffect(() => {
    group?.registerValue?.(value);
  }, [group, value]);

  const isMultiple = !!group?.multiple;
  const isChecked = group ? group.isSelected(value) : !!checked;
  const isDisabled = !!(disabled || group?.disabled);
  const isInvalid = !!(invalid || group?.invalid);
  const effectiveSize = size ?? group?.size;
  const effectiveTone = tone ?? group?.tone;
  const effectiveLayout = layout ?? group?.layout;
  const effectiveIndicator = indicator ?? group?.indicator ?? true;
  const effectiveName = name ?? group?.name;

  const handleClick = (e: ReactMouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || isDisabled) return;
    const next = isMultiple ? !isChecked : true;
    group?.select(value);
    onCheckedChange?.(next);
  };

  return (
    <button
      type="button"
      role={isMultiple ? 'checkbox' : 'radio'}
      className={cx('j-radio-card', className)}
      data-value={String(value)}
      data-size={sizeAttr(effectiveSize)}
      data-tone={effectiveTone}
      data-layout={effectiveLayout === 'vertical' ? 'vertical' : undefined}
      data-checked={flag(isChecked)}
      aria-checked={isChecked ? 'true' : 'false'}
      aria-invalid={isInvalid ? 'true' : undefined}
      tabIndex={group ? (isChecked ? 0 : -1) : undefined}
      disabled={isDisabled || undefined}
      onClick={handleClick}
      {...rest}
    >
      {icon !== undefined && icon !== null && icon !== false ? (
        <span className="j-radio-card__icon" aria-hidden="true">
          {typeof icon === 'string' ? <Icon name={icon} /> : icon}
        </span>
      ) : null}
      <span className="j-radio-card__body">
        <span className="j-radio-card__header">
          <span className="j-radio-card__title">{children ?? label}</span>
          {addon !== undefined && addon !== null && addon !== false ? (
            <span className="j-radio-card__addon">{addon}</span>
          ) : null}
        </span>
        {description !== undefined && description !== null && description !== false ? (
          <span className="j-radio-card__description">{description}</span>
        ) : null}
      </span>
      {effectiveIndicator ? <span className="j-radio-card__indicator" aria-hidden="true" /> : null}
      {effectiveName ? (
        <input
          className="j-radio-card__native-input"
          tabIndex={-1}
          aria-hidden="true"
          type={isMultiple ? 'checkbox' : 'radio'}
          name={effectiveName}
          value={String(value)}
          checked={isChecked}
          disabled={isDisabled || undefined}
          readOnly
        />
      ) : null}
    </button>
  );
}

export const ChoiceCard = RadioCard;

export interface ChoiceGridProps extends Omit<ComponentProps<'div'>, 'defaultValue' | 'onChange'> {
  value?: ChoiceGridValue;
  defaultValue?: ChoiceGridValue;
  onValueChange?: (value: ChoiceGridValue) => void;
  options?: ChoiceCardOption[];
  /** Enable multi-select checkbox card behavior instead of single-select radio cards. */
  multiple?: boolean;
  /** Fixed column count (1–4) or responsive auto-fit ('auto'). */
  cols?: ChoiceGridCols;
  size?: Size;
  tone?: Tone;
  layout?: ChoiceCardLayout;
  /** Show the trailing radio/checkbox indicator on each card (default true). */
  indicator?: boolean;
  /** Optional form field name emitted as hidden native inputs for form submission. */
  name?: string;
  disabled?: boolean;
  invalid?: boolean;
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function ChoiceGrid({
  value,
  defaultValue,
  onValueChange,
  options,
  multiple = false,
  cols,
  size,
  tone,
  layout,
  indicator = true,
  name,
  disabled = false,
  invalid = false,
  className,
  onKeyDown,
  children,
  ref,
  ...rest
}: ChoiceGridProps) {
  const field = use(FieldContext);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const valueMapRef = useRef<Map<string, string | number>>(new Map());

  const [current, setCurrent] = useControllable<ChoiceGridValue | undefined>(
    value,
    defaultValue,
    onValueChange as ((v: ChoiceGridValue | undefined) => void) | undefined,
  );

  const isDisabled = disabled || !!field?.disabled;
  const isInvalid = invalid || !!field?.invalid;
  const colsAttr = cols === undefined || cols === 'auto' ? undefined : String(cols);

  const registerValue = (val: string | number) => {
    valueMapRef.current.set(String(val), val);
  };

  const resolveCanonicalValue = (raw: string | number): string | number => {
    const key = String(raw);
    const fromOpt = options?.find((o) => String(o.value) === key);
    if (fromOpt) return fromOpt.value;
    return valueMapRef.current.get(key) ?? raw;
  };

  const isSelected = (val: string | number): boolean => {
    if (multiple) {
      return Array.isArray(current) && current.some((item) => String(item) === String(val));
    }
    return current !== undefined && !Array.isArray(current) && String(current) === String(val);
  };

  const select = (rawVal: string | number) => {
    if (isDisabled) return;
    const canonical = resolveCanonicalValue(rawVal);
    if (multiple) {
      const prev = Array.isArray(current) ? current : [];
      const exists = prev.some((item) => String(item) === String(canonical));
      const next = exists
        ? prev.filter((item) => String(item) !== String(canonical))
        : [...prev, canonical];
      setCurrent(next);
    } else {
      if (current === canonical) return;
      setCurrent(canonical);
    }
  };

  useIsomorphicLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const activeEl =
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement &&
      el.contains(document.activeElement)
        ? document.activeElement
        : null;
    syncChoiceTabStops(el, activeEl);
  }, [current, options?.length, isDisabled, multiple]);

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || !rootRef.current || isDisabled) return;
    const res = choiceGridKeydown(rootRef.current, e.nativeEvent);
    if (res && res.select && res.value !== undefined) {
      select(res.value);
    }
  };

  return (
    <ChoiceGridContext
      value={{
        multiple,
        isSelected,
        select,
        registerValue,
        name,
        size,
        tone,
        layout,
        indicator,
        disabled: isDisabled,
        invalid: isInvalid,
      }}
    >
      <div
        ref={mergeRefs(rootRef, ref)}
        role={multiple ? 'group' : 'radiogroup'}
        className={cx('j-choice-grid', className)}
        data-j-managed=""
        data-multiple={flag(multiple)}
        data-cols={colsAttr}
        data-size={sizeAttr(size)}
        data-tone={tone}
        data-layout={layout === 'vertical' ? 'vertical' : undefined}
        aria-labelledby={!rest['aria-label'] ? field?.labelId : undefined}
        aria-describedby={field?.describedBy}
        aria-disabled={isDisabled ? 'true' : undefined}
        aria-invalid={isInvalid ? 'true' : undefined}
        aria-required={field?.required ? 'true' : undefined}
        onKeyDown={handleKeyDown}
        {...rest}
      >
        {options?.map((opt) => (
          <RadioCard
            key={String(opt.value)}
            value={opt.value}
            label={opt.label}
            description={opt.description}
            icon={opt.icon}
            addon={opt.addon}
            disabled={opt.disabled}
          />
        ))}
        {children}
      </div>
    </ChoiceGridContext>
  );
}

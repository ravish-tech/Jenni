import { useEffect, useState, type ComponentProps } from 'react';
import {
  formatFullDate,
  formatTime,
  parseTimestamp,
  subscribeTimeClock,
  toIsoDateTime,
  type RelativeTimeStyle,
  type TimeDisplayFormat,
  type TimeInput,
} from 'jenni-core/behaviors/time.js';
import { Tooltip } from '../overlay/Tooltip';

export type { TimeDisplayFormat, RelativeTimeStyle };

export interface TimeProps extends Omit<ComponentProps<'time'>, 'children'> {
  /** Timestamp as a `Date`, epoch milliseconds, or ISO string. */
  value: TimeInput;
  /** Display format: `'relative'` (default), `'short'`, or `'full'`. */
  format?: TimeDisplayFormat;
  /** Style passed to `Intl.RelativeTimeFormat` when `format="relative"`. */
  relativeStyle?: RelativeTimeStyle;
  /** Optional BCP 47 locale tag(s). */
  locale?: string | string[];
  /** Optional IANA time zone for full/short date formatting and tooltip. */
  timeZone?: string;
  /** Automatically update relative timestamps on the shared clock (default: `true`). */
  live?: boolean;
  /** Show a tooltip with the full formatted date/time on hover/focus (default: `true`). */
  tooltip?: boolean;
  /** Tooltip placement when `tooltip` is enabled. */
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left';
  /** Render using monospace font. */
  mono?: boolean;
  /** Fallback text when `value` cannot be parsed (default: `'—'`). */
  fallback?: string;
}

export function Time({
  value,
  format = 'relative',
  relativeStyle = 'long',
  locale,
  timeZone,
  live = true,
  tooltip = true,
  tooltipSide = 'top',
  mono = false,
  fallback = '—',
  className,
  ...rest
}: TimeProps) {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!live || format !== 'relative') return;
    setNow(Date.now());
    return subscribeTimeClock((tick) => {
      setNow(tick);
    });
  }, [live, format]);

  const parsedDate = parseTimestamp(value);
  const isValid = parsedDate !== null;
  const iso = toIsoDateTime(value);

  const formatted = formatTime(value, now, {
    format,
    locale,
    timeZone,
    style: relativeStyle,
    fallback,
  });

  const fullDateText = isValid
    ? formatFullDate(value, {
        locale,
        timeZone,
        fallback,
      })
    : '';

  const timeEl = (
    <time
      {...rest}
      className={className ? `j-time ${className}` : 'j-time'}
      dateTime={iso}
      data-mono={mono ? '' : undefined}
      data-invalid={!isValid ? '' : undefined}
    >
      {formatted}
    </time>
  );

  if (tooltip && isValid && fullDateText) {
    return (
      <Tooltip content={fullDateText} side={tooltipSide}>
        {timeEl}
      </Tooltip>
    );
  }

  return timeEl;
}

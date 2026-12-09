<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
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
import JTooltip from '../overlay/JTooltip.vue';

export type { TimeDisplayFormat, RelativeTimeStyle };

export interface JTimeProps {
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

defineOptions({ name: 'JTime', inheritAttrs: false });

const props = withDefaults(defineProps<JTimeProps>(), {
  format: 'relative',
  relativeStyle: 'long',
  live: true,
  tooltip: true,
  tooltipSide: 'top',
  mono: false,
  fallback: '—',
});

const now = ref<number>(Date.now());
let unsubscribe: (() => void) | null = null;

function syncSubscription() {
  unsubscribe?.();
  unsubscribe = null;
  if (props.live && props.format === 'relative') {
    now.value = Date.now();
    unsubscribe = subscribeTimeClock((tick) => {
      now.value = tick;
    });
  }
}

onMounted(syncSubscription);
watch(() => [props.live, props.format], syncSubscription);
onBeforeUnmount(() => {
  unsubscribe?.();
  unsubscribe = null;
});

const parsedDate = computed(() => parseTimestamp(props.value));
const isValid = computed(() => parsedDate.value !== null);
const iso = computed(() => toIsoDateTime(props.value));

const formatted = computed(() =>
  formatTime(props.value, now.value, {
    format: props.format,
    locale: props.locale,
    timeZone: props.timeZone,
    style: props.relativeStyle,
    fallback: props.fallback,
  }),
);

const fullDateText = computed(() =>
  isValid.value
    ? formatFullDate(props.value, {
        locale: props.locale,
        timeZone: props.timeZone,
        fallback: props.fallback,
      })
    : '',
);
</script>

<template>
  <JTooltip v-if="tooltip && isValid && fullDateText" :content="fullDateText" :side="tooltipSide">
    <time
      class="j-time"
      :datetime="iso"
      :data-mono="mono ? '' : undefined"
      :data-invalid="!isValid ? '' : undefined"
      v-bind="$attrs"
    >{{ formatted }}</time>
  </JTooltip>
  <time
    v-else
    class="j-time"
    :datetime="iso"
    :data-mono="mono ? '' : undefined"
    :data-invalid="!isValid ? '' : undefined"
    v-bind="$attrs"
  >{{ formatted }}</time>
</template>

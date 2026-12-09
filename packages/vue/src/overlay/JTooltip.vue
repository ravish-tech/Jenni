<script setup lang="ts">
// JTooltip — wraps ONE trigger element (default slot) and shows a hint.
//   <JTooltip content="Copy link" :kbd="['⌘', 'C']"><button class="j-button">…</button></JTooltip>
import { computed, onBeforeUnmount, onMounted, onUpdated, ref, useId, watch } from 'vue';
import { createTooltip } from 'jenni-core/behaviors/tooltip.js';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    content?: string;
    side?: 'top' | 'right' | 'bottom' | 'left';
    align?: 'start' | 'center' | 'end';
    arrow?: boolean;
    /** Open delay in ms (default 450). Moving between tooltips is instant. */
    delay?: number;
    /** Keyboard hint, e.g. "⌘K" or ['⌘', 'K']. */
    kbd?: string | string[];
    /** Override `--j-tooltip-max-width` (e.g. `'24rem'` or `320`). */
    maxWidth?: string | number;
    disabled?: boolean;
  }>(),
  { side: 'top', align: 'center' },
);

const id = useId();
const el = ref<HTMLElement | null>(null);
let ctl: ReturnType<typeof createTooltip> | null = null;
let boundTrigger: HTMLElement | null = null;
let mo: MutationObserver | null = null;

function resolveTrigger(): HTMLElement | null {
  return (el.value?.previousElementSibling as HTMLElement | null) ?? null;
}

function setup() {
  ctl?.destroy();
  ctl = null;
  boundTrigger = null;
  const trigger = resolveTrigger();
  if (!el.value || !trigger || props.disabled) return;
  boundTrigger = trigger;
  ctl = createTooltip(trigger, el.value, { delay: props.delay, side: props.side });
}

function syncTrigger() {
  const next = resolveTrigger();
  if (next !== boundTrigger) setup();
}

function observeParent() {
  mo?.disconnect();
  mo = null;
  const parent = el.value?.parentElement;
  if (!parent || typeof MutationObserver === 'undefined') return;
  mo = new MutationObserver(syncTrigger);
  mo.observe(parent, { childList: true });
}

onMounted(() => {
  setup();
  observeParent();
});
onUpdated(syncTrigger);
watch(() => [props.disabled, props.delay, props.side], setup);
onBeforeUnmount(() => {
  mo?.disconnect();
  mo = null;
  ctl?.destroy();
  ctl = null;
  boundTrigger = null;
});

const tooltipStyle = computed<Record<string, string> | undefined>(() => {
  if (props.maxWidth == null) return undefined;
  return {
    '--j-tooltip-max-width':
      typeof props.maxWidth === 'number' ? `${props.maxWidth}px` : props.maxWidth,
  };
});

const keys = () => (props.kbd == null ? [] : Array.isArray(props.kbd) ? props.kbd : [props.kbd]);
</script>

<template>
  <slot />
  <div
    :id="id"
    ref="el"
    class="j-tooltip"
    popover="manual"
    role="tooltip"
    :data-side="side"
    :data-align="align === 'center' ? undefined : align"
    :data-arrow="arrow ? '' : undefined"
    :style="tooltipStyle"
    v-bind="$attrs"
  >
    <slot name="content">{{ content }}</slot>
    <kbd v-for="k in keys()" :key="k" class="j-tooltip__kbd">{{ k }}</kbd>
  </div>
</template>

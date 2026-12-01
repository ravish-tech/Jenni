<script setup lang="ts">
// JHoverCard — rich interactive preview card opened on pointer hover or keyboard
// focus after a calm 320ms delay, bridged across a 180ms close delay.
import {
  computed,
  getCurrentInstance,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useId,
  useSlots,
  watch,
} from 'vue';
import { createHoverCard } from 'jenni-core/behaviors/hover-card.js';
import {
  resolveTeleportTarget,
  resolveVueTriggerElement,
  useJenniConfig,
} from '../composables/useJenni';
import type { FloatingAlign, FloatingSide, OverlaySize } from './types';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    side?: FloatingSide;
    align?: FloatingAlign;
    size?: OverlaySize;
    arrow?: boolean;
    /** Open delay in ms (default 320). */
    openDelay?: number;
    /** Close bridge delay in ms (default 180). */
    closeDelay?: number;
    disabled?: boolean;
    /** Element id to anchor to when no #trigger slot is used. */
    anchor?: string;
    /** Teleport `.j-hover-card` panel to `<body>` (or selector / element); defaults to `config?.teleport ?? false`. */
    teleport?: boolean | string | HTMLElement;
  }>(),
  { side: 'bottom', align: 'center', size: 'md', openDelay: 320, closeDelay: 180, teleport: undefined },
);

const open = defineModel<boolean>('open', { default: false });
const slots = useSlots();
const jenniConfig = useJenniConfig();
const instance = getCurrentInstance();
const id = useId();
const el = ref<HTMLElement | null>(null);
let ctl: ReturnType<typeof createHoverCard> | null = null;

const teleportTarget = computed(() =>
  resolveTeleportTarget(props.teleport, false, jenniConfig),
);
const teleportTo = computed(() => teleportTarget.value || 'body');
const teleportDisabled = computed(() => !teleportTarget.value);

function show() {
  ctl?.show();
}

function hide() {
  ctl?.hide();
}

function onToggle(e: Event) {
  open.value = (e as ToggleEvent).newState === 'open';
}

function setup() {
  ctl?.destroy();
  ctl = null;
  if (props.disabled || !el.value) return;
  const trigger = slots.trigger
    ? resolveVueTriggerElement(instance, el.value, teleportDisabled.value)
    : props.anchor
      ? document.getElementById(props.anchor)
      : null;
  if (!trigger) return;
  ctl = createHoverCard(trigger, el.value, {
    openDelay: props.openDelay,
    closeDelay: props.closeDelay,
    side: props.side,
  });
  if (open.value) ctl.show();
}

onMounted(() => {
  if (el.value) setup();
  else nextTick(setup);
});
watch(
  () => [props.disabled, props.openDelay, props.closeDelay, props.side, props.anchor, el.value, teleportTarget.value],
  () => setup(),
  { flush: 'post' },
);
watch(open, (v) => (v ? show() : hide()));
onBeforeUnmount(() => ctl?.destroy());

defineExpose({ show, hide });
</script>

<template>
  <slot name="trigger" />
  <Teleport :to="teleportTo" :disabled="teleportDisabled">
    <div
      :id="id"
      ref="el"
      class="j-hover-card"
      popover="manual"
      :data-side="side"
      :data-align="align === 'center' ? undefined : align"
      :data-size="size === 'md' ? undefined : size"
      :data-arrow="arrow ? '' : undefined"
      v-bind="$attrs"
      @toggle="onToggle"
    >
      <slot :close="hide" />
    </div>
  </Teleport>
</template>

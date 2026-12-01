<script setup lang="ts">
// JPopover — a floating panel opened by its trigger (click). Light-dismiss + Esc are native.
//   <JPopover v-model:open="open" align="start">
//     <template #trigger><button class="j-button">Share</button></template>
//     …panel content…
//   </JPopover>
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
import { createPopover } from 'jenni-core/behaviors/popover.js';
import {
  resolveTeleportTarget,
  resolveVueTriggerElement,
  useJenniConfig,
} from '../composables/useJenni';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    side?: 'top' | 'right' | 'bottom' | 'left';
    align?: 'start' | 'center' | 'end';
    size?: 'sm' | 'md' | 'lg';
    arrow?: boolean;
    /** Element id to anchor to when no #trigger slot is used. */
    anchor?: string;
    /** Teleport `.j-popover` panel to `<body>` (or selector / element); defaults to `config?.teleport ?? false`. */
    teleport?: boolean | string | HTMLElement;
  }>(),
  { side: 'bottom', align: 'center', size: 'md', teleport: undefined },
);

const open = defineModel<boolean>('open', { default: false });
const slots = useSlots();
const jenniConfig = useJenniConfig();
const instance = getCurrentInstance();
const id = useId();
const el = ref<HTMLElement | null>(null);
let cleanup: (() => void) | null = null;

const teleportTarget = computed(() =>
  resolveTeleportTarget(props.teleport, false, jenniConfig),
);
const teleportTo = computed(() => teleportTarget.value || 'body');
const teleportDisabled = computed(() => !teleportTarget.value);

const isOpen = () => !!el.value?.matches(':popover-open');
function show() {
  if (el.value) {
    if (!isOpen()) el.value.showPopover();
  } else {
    nextTick(() => {
      if (open.value && el.value && !isOpen()) el.value.showPopover();
    });
  }
}
function hide() {
  if (el.value && isOpen()) el.value.hidePopover();
}

function onToggle(e: Event) {
  open.value = (e as ToggleEvent).newState === 'open';
}

function setup() {
  cleanup?.();
  cleanup = null;
  if (!el.value) return;
  const trigger = slots.trigger
    ? resolveVueTriggerElement(instance, el.value, teleportDisabled.value)
    : props.anchor
      ? document.getElementById(props.anchor)
      : null;
  if (trigger) cleanup = createPopover(trigger, el.value, { side: props.side });
  if (open.value) show();
}

onMounted(() => {
  if (el.value) setup();
  else nextTick(setup);
});
watch(
  () => [props.side, props.anchor, el.value, teleportTarget.value],
  () => setup(),
  { flush: 'post' },
);
watch(open, (v) => (v ? show() : hide()));
onBeforeUnmount(() => cleanup?.());

defineExpose({ show, hide });
</script>

<template>
  <slot name="trigger" />
  <Teleport :to="teleportTo" :disabled="teleportDisabled">
    <div
      :id="id"
      ref="el"
      class="j-popover"
      popover="auto"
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

<script lang="ts">
/// <reference path="./virtual-grid-core.d.ts" />
import type { VirtualScrollAlign, VirtualizerState } from 'jenni-core/behaviors/virtual-list.js';

export type { VirtualScrollAlign, VirtualizerState };

export interface JVirtualListProps<T = any> {
  items: T[];
  itemHeight?: number | ((index: number) => number);
  estimateHeight?: number;
  height?: number | string;
  overscan?: number;
  keyField?: string | ((item: T, index: number) => string | number);
  followOutput?: boolean | 'smooth';
  stickToBottom?: boolean;
  followThreshold?: number;
  divided?: boolean;
  role?: string;
  ariaLabel?: string;
}

export interface JVirtualListHandle {
  scrollToIndex: (index: number, align?: VirtualScrollAlign, behavior?: ScrollBehavior) => void;
  scrollToOffset: (offset: number, behavior?: ScrollBehavior) => void;
  scrollToBottom: (behavior?: ScrollBehavior) => void;
  isAtBottom: () => boolean;
  refresh: (clearCache?: boolean) => void;
  readonly element: HTMLElement | null;
}
</script>

<script setup lang="ts" generic="T = any">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
  type ComponentPublicInstance,
} from 'vue';
import {
  createVirtualizer,
  type VirtualizerController,
} from 'jenni-core/behaviors/virtual-list.js';

const FOCUSABLE_DESCENDANT =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

const props = withDefaults(defineProps<JVirtualListProps<T>>(), {
  estimateHeight: 36,
  height: 400,
  overscan: 6,
  followOutput: false,
  stickToBottom: false,
  followThreshold: 24,
  divided: false,
  role: 'list',
});

defineSlots<{
  default?: (props: { item: T; index: number }) => any;
  empty?: () => any;
}>();

const viewportEl = ref<HTMLElement | null>(null);
const focusSentinelEl = ref<HTMLElement | null>(null);
let ctrl: VirtualizerController | null = null;
let focusedIndex: number | null = null;
let focusedSubIndex = -1;

function computeInitialSlice() {
  const total = props.items.length;
  if (total <= 0) {
    return { indices: [] as number[], offsetY: 0, totalHeight: 0 };
  }
  const vpH = typeof props.height === 'number' && props.height > 0 ? props.height : 400;
  const overscan = props.overscan ?? 6;
  if (typeof props.itemHeight === 'function') {
    const indices: number[] = [];
    let acc = 0;
    let lastVisible = 0;
    for (let i = 0; i < total; i += 1) {
      const raw = Number(props.itemHeight(i));
      const h = Number.isFinite(raw) && raw > 0 ? raw : (props.estimateHeight ?? 36);
      if (acc < vpH) lastVisible = i;
      acc += h;
    }
    const end = Math.min(total - 1, lastVisible + overscan);
    for (let i = 0; i <= end; i += 1) indices.push(i);
    return { indices, offsetY: 0, totalHeight: acc };
  }
  const unitH = Math.max(1, props.itemHeight ?? props.estimateHeight ?? 36);
  const end = Math.min(total - 1, Math.ceil(vpH / unitH) - 1 + overscan);
  const indices: number[] = [];
  for (let i = 0; i <= end; i += 1) indices.push(i);
  return {
    indices,
    offsetY: 0,
    totalHeight: total * unitH,
  };
}

const initial = computeInitialSlice();
const visibleIndices = shallowRef<number[]>(initial.indices);
const offsetY = ref(initial.offsetY);
const totalHeight = ref(initial.totalHeight);

function applyState(state: VirtualizerState) {
  if (visibleIndices.value !== state.visibleIndices) {
    visibleIndices.value = state.visibleIndices;
  }
  if (offsetY.value !== state.offsetY) {
    offsetY.value = state.offsetY;
  }
  if (totalHeight.value !== state.totalHeight) {
    totalHeight.value = state.totalHeight;
  }
}

onMounted(() => {
  if (!viewportEl.value) return;
  ctrl = createVirtualizer(viewportEl.value, {
    count: props.items.length,
    itemHeight: props.itemHeight,
    estimateHeight: props.estimateHeight,
    overscan: props.overscan,
    followOutput: props.followOutput,
    stickToBottom: props.stickToBottom,
    followThreshold: props.followThreshold,
    onChange: applyState,
  });
});

watch(
  () =>
    [
      props.items.length,
      props.itemHeight,
      props.estimateHeight,
      props.overscan,
      props.followOutput,
      props.stickToBottom,
      props.followThreshold,
    ] as const,
  ([
    count,
    itemHeight,
    estimateHeight,
    overscan,
    followOutput,
    stickToBottom,
    followThreshold,
  ]) => {
    if (focusedIndex !== null && focusedIndex >= count) {
      focusedIndex = count > 0 ? count - 1 : null;
    }
    if (ctrl) {
      ctrl.setOptions({
        count,
        itemHeight,
        estimateHeight,
        overscan,
        followOutput,
        stickToBottom,
        followThreshold,
      });
    } else {
      const next = computeInitialSlice();
      visibleIndices.value = next.indices;
      offsetY.value = next.offsetY;
      totalHeight.value = next.totalHeight;
    }
  },
);

function syncRetainedFocus() {
  if (focusedIndex === null || typeof document === 'undefined') return;
  const vp = viewportEl.value;
  const sentinel = focusSentinelEl.value;
  if (!vp || !sentinel) return;

  const isVisible = visibleIndices.value.includes(focusedIndex);
  const active = document.activeElement;

  if (!isVisible) {
    if (active === document.body || (active && vp.contains(active) && active !== sentinel)) {
      sentinel.focus({ preventScroll: true });
    }
    return;
  }

  if (active === sentinel || active === document.body) {
    const itemEl = vp.querySelector<HTMLElement>(`[data-virtual-index="${focusedIndex}"]`);
    if (!itemEl) return;
    if (focusedSubIndex >= 0) {
      const targets = itemEl.querySelectorAll<HTMLElement>(FOCUSABLE_DESCENDANT);
      const target = targets[focusedSubIndex] ?? targets[0] ?? itemEl;
      target.focus({ preventScroll: true });
    } else {
      itemEl.focus({ preventScroll: true });
    }
  }
}

watch(visibleIndices, () => {
  if (focusedIndex !== null) {
    nextTick(syncRetainedFocus);
  }
});

function onFocusIn(event: FocusEvent) {
  const target = event.target as HTMLElement | null;
  if (!target || target === focusSentinelEl.value) return;
  const itemEl = target.closest?.('[data-virtual-index]') as HTMLElement | null;
  if (!itemEl || !viewportEl.value?.contains(itemEl)) return;
  const idx = Number(itemEl.dataset.virtualIndex);
  if (!Number.isInteger(idx) || idx < 0) return;

  focusedIndex = idx;
  if (target === itemEl) {
    focusedSubIndex = -1;
  } else {
    const targets = Array.from(itemEl.querySelectorAll<HTMLElement>(FOCUSABLE_DESCENDANT));
    focusedSubIndex = targets.indexOf(target);
    if (focusedSubIndex < 0) focusedSubIndex = 0;
  }
}

function onFocusOut(event: FocusEvent) {
  const vp = viewportEl.value;
  if (!vp || focusedIndex === null) return;
  const related = event.relatedTarget as Node | null;
  if (related && !vp.contains(related)) {
    focusedIndex = null;
    focusedSubIndex = -1;
    return;
  }
  if (!related) {
    const target = event.target as HTMLElement | null;
    if (target && !target.isConnected && !visibleIndices.value.includes(focusedIndex)) {
      focusSentinelEl.value?.focus({ preventScroll: true });
    } else if (target?.isConnected && visibleIndices.value.includes(focusedIndex)) {
      focusedIndex = null;
      focusedSubIndex = -1;
    }
  }
}

onBeforeUnmount(() => {
  ctrl?.destroy();
  ctrl = null;
});

function resolveKey(item: T, index: number): string | number {
  if (typeof props.keyField === 'function') return props.keyField(item, index);
  if (typeof props.keyField === 'string' && item != null && typeof item === 'object') {
    const val = (item as Record<string, unknown>)[props.keyField];
    if (typeof val === 'string' || typeof val === 'number') return val;
  }
  return index;
}

function bindItemRef(el: Element | ComponentPublicInstance | null, index: number) {
  if (props.itemHeight != null || !ctrl) return;
  const domEl = el instanceof HTMLElement ? el : null;
  ctrl.measureElement(domEl, index);
}

const rootStyle = computed(() => {
  if (props.height == null) return undefined;
  const h = typeof props.height === 'number' ? `${props.height}px` : props.height;
  return { '--j-virtual-h': h };
});

const spacerStyle = computed(() => ({
  '--_total-h': `${totalHeight.value}px`,
  blockSize: `${totalHeight.value}px`,
}));

const itemsStyle = computed(() => ({
  '--_offset-y': `${offsetY.value}px`,
}));

function getItemStyle(index: number) {
  if (props.itemHeight == null) return undefined;
  const h = typeof props.itemHeight === 'function' ? props.itemHeight(index) : props.itemHeight;
  return { blockSize: `${h}px` };
}

const renderedRows = computed(() => {
  const list = props.items;
  const len = list.length;
  const out: Array<{ idx: number; item: T; key: string | number }> = [];
  for (const idx of visibleIndices.value) {
    if (idx < 0 || idx >= len) continue;
    const item = list[idx];
    out.push({ idx, item, key: resolveKey(item, idx) });
  }
  return out;
});

const itemRole = computed(() => {
  if (props.role === 'list') return 'listitem';
  if (props.role === 'listbox') return 'option';
  return undefined;
});

const sentinelStyle = {
  position: 'sticky' as const,
  insetBlockStart: '0px',
  inlineSize: '0px',
  blockSize: '0px',
  overflow: 'hidden',
  opacity: 0,
  pointerEvents: 'none' as const,
};

function scrollToIndex(index: number, align?: VirtualScrollAlign, behavior?: ScrollBehavior) {
  ctrl?.scrollToIndex(index, align, behavior);
}

function scrollToOffset(offset: number, behavior?: ScrollBehavior) {
  ctrl?.scrollToOffset(offset, behavior);
}

function scrollToBottom(behavior?: ScrollBehavior) {
  ctrl?.scrollToBottom(behavior);
}

function isAtBottom(): boolean {
  return ctrl ? ctrl.isAtBottom() : true;
}

function refresh(clearCache?: boolean) {
  ctrl?.refresh(clearCache);
}

defineExpose({
  scrollToIndex,
  scrollToOffset,
  scrollToBottom,
  isAtBottom,
  refresh,
  element: viewportEl,
});
</script>

<template>
  <div
    ref="viewportEl"
    class="j-virtual-list"
    data-j-managed=""
    :role="role"
    :aria-label="ariaLabel"
    :data-divided="divided ? '' : undefined"
    :style="rootStyle"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <span
      ref="focusSentinelEl"
      tabindex="-1"
      aria-hidden="true"
      data-virtual-focus-sentinel=""
      :style="sentinelStyle"
    />
    <div v-if="items.length === 0" class="j-virtual-list__empty">
      <slot name="empty" />
    </div>
    <div v-else class="j-virtual-list__spacer" :style="spacerStyle">
      <div class="j-virtual-list__items" :style="itemsStyle">
        <div
          v-for="row in renderedRows"
          :key="row.key"
          :ref="(el) => bindItemRef(el, row.idx)"
          class="j-virtual-list__item"
          :role="itemRole"
          :aria-posinset="itemRole ? row.idx + 1 : undefined"
          :aria-setsize="itemRole ? items.length : undefined"
          :data-v-index="row.idx"
          :data-virtual-index="row.idx"
          :style="getItemStyle(row.idx)"
        >
          <slot :item="row.item" :index="row.idx" />
        </div>
      </div>
    </div>
  </div>
</template>

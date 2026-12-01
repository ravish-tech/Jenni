<script setup lang="ts">
import {
  computed,
  inject,
  nextTick,
  onMounted,
  provide,
  useTemplateRef,
  watch,
} from 'vue';
import { choiceGridKeydown, syncChoiceTabStops } from 'jenni-core/behaviors/choice-grid.js';
import JRadioCard from './JRadioCard.vue';
import {
  ChoiceGridKey,
  FieldKey,
  sizeAttr,
  type ChoiceCardLayout,
  type ChoiceCardOption,
  type ChoiceGridCols,
  type Size,
  type Tone,
} from './types';

export type ChoiceGridValue = string | number | Array<string | number>;

export interface JChoiceGridProps {
  defaultValue?: ChoiceGridValue;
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
  ariaLabel?: string;
}

const model = defineModel<ChoiceGridValue>();
const props = withDefaults(defineProps<JChoiceGridProps>(), {
  multiple: false,
  indicator: true,
});

const emit = defineEmits<{
  change: [value: ChoiceGridValue];
}>();

if (model.value === undefined && props.defaultValue !== undefined) {
  model.value = Array.isArray(props.defaultValue) ? [...props.defaultValue] : props.defaultValue;
}

const field = inject(FieldKey, null);
const root = useTemplateRef<HTMLElement>('root');
const valueMap = new Map<string, string | number>();

const isDisabled = computed(() => !!(props.disabled || field?.disabled.value));
const isInvalid = computed(() => !!(props.invalid || field?.invalid.value));
const colsAttr = computed(() => {
  if (props.cols === undefined || props.cols === 'auto') return undefined;
  return String(props.cols);
});

function registerValue(val: string | number) {
  valueMap.set(String(val), val);
}

function resolveCanonicalValue(raw: string | number): string | number {
  const key = String(raw);
  const fromOpt = props.options?.find((o) => String(o.value) === key);
  if (fromOpt) return fromOpt.value;
  return valueMap.get(key) ?? raw;
}

function isSelected(val: string | number): boolean {
  const current = model.value;
  if (props.multiple) {
    return Array.isArray(current) && current.some((item) => String(item) === String(val));
  }
  return current !== undefined && !Array.isArray(current) && String(current) === String(val);
}

function select(rawVal: string | number) {
  if (isDisabled.value) return;
  const canonical = resolveCanonicalValue(rawVal);
  if (props.multiple) {
    const prev = Array.isArray(model.value) ? model.value : [];
    const exists = prev.some((item) => String(item) === String(canonical));
    const next = exists
      ? prev.filter((item) => String(item) !== String(canonical))
      : [...prev, canonical];
    model.value = next;
    emit('change', next);
  } else {
    if (model.value === canonical) return;
    model.value = canonical;
    emit('change', canonical);
  }
}

provide(ChoiceGridKey, {
  multiple: computed(() => !!props.multiple),
  isSelected,
  select,
  registerValue,
  name: computed(() => props.name),
  size: computed(() => props.size),
  tone: computed(() => props.tone),
  layout: computed(() => props.layout),
  indicator: computed(() => props.indicator),
  disabled: isDisabled,
  invalid: isInvalid,
});

function onKeydown(e: KeyboardEvent) {
  if (!root.value || isDisabled.value) return;
  const res = choiceGridKeydown(root.value, e);
  if (res && res.select && res.value !== undefined) {
    select(res.value);
  }
}

onMounted(() => {
  if (root.value) syncChoiceTabStops(root.value);
});

watch(
  () => [model.value, props.options?.length, props.disabled, props.multiple],
  async () => {
    await nextTick();
    if (root.value) {
      const activeEl =
        typeof document !== 'undefined' &&
        document.activeElement instanceof HTMLElement &&
        root.value.contains(document.activeElement)
          ? document.activeElement
          : null;
      syncChoiceTabStops(root.value, activeEl);
    }
  },
);
</script>

<template>
  <div
    ref="root"
    class="j-choice-grid"
    :role="multiple ? 'group' : 'radiogroup'"
    data-j-managed=""
    :data-multiple="multiple ? '' : undefined"
    :data-cols="colsAttr"
    :data-size="sizeAttr(size)"
    :data-tone="tone"
    :data-layout="layout === 'vertical' ? 'vertical' : undefined"
    :aria-label="ariaLabel"
    :aria-labelledby="!ariaLabel ? field?.labelId.value : undefined"
    :aria-describedby="field?.describedBy.value"
    :aria-disabled="isDisabled ? 'true' : undefined"
    :aria-invalid="isInvalid ? 'true' : undefined"
    :aria-required="field?.required.value ? 'true' : undefined"
    @keydown="onKeydown"
  >
    <template v-if="options?.length">
      <JRadioCard
        v-for="opt in options"
        :key="String(opt.value)"
        :value="opt.value"
        :label="opt.label"
        :description="opt.description"
        :icon="opt.icon"
        :addon="opt.addon"
        :disabled="opt.disabled"
      />
    </template>
    <slot />
  </div>
</template>

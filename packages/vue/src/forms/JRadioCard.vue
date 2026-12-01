<script setup lang="ts">
import { computed, inject, watchEffect } from 'vue';
import JIcon from '../display/JIcon.vue';
import {
  ChoiceGridKey,
  sizeAttr,
  type ChoiceCardLayout,
  type Size,
  type Tone,
} from './types';

export interface JRadioCardProps {
  value: string | number;
  label?: string;
  description?: string;
  /** Leading icon name resolved via JIcon / icon registry. */
  icon?: string;
  /** Optional trailing metadata text rendered next to the title (e.g. price or tier). */
  addon?: string;
  /** Controlled checked state when used standalone outside JChoiceGrid. */
  checked?: boolean;
  size?: Size;
  tone?: Tone;
  layout?: ChoiceCardLayout;
  /** Show the trailing radio/checkbox indicator circle/box (default true). */
  indicator?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  name?: string;
}

const props = withDefaults(defineProps<JRadioCardProps>(), {
  indicator: undefined,
});

const emit = defineEmits<{
  change: [checked: boolean];
}>();

const group = inject(ChoiceGridKey, null);

watchEffect(() => {
  group?.registerValue?.(props.value);
});

const isMultiple = computed(() => !!group?.multiple.value);
const isChecked = computed(() => (group ? group.isSelected(props.value) : !!props.checked));
const isDisabled = computed(() => !!(props.disabled || group?.disabled.value));
const isInvalid = computed(() => !!(props.invalid || group?.invalid.value));
const effectiveSize = computed(() => props.size ?? group?.size.value);
const effectiveTone = computed(() => props.tone ?? group?.tone.value);
const effectiveLayout = computed(() => props.layout ?? group?.layout.value);
const effectiveIndicator = computed(() => props.indicator ?? group?.indicator.value ?? true);
const effectiveName = computed(() => props.name ?? group?.name.value);

function onClick() {
  if (isDisabled.value) return;
  const next = isMultiple.value ? !isChecked.value : true;
  group?.select(props.value);
  emit('change', next);
}
</script>

<template>
  <button
    type="button"
    class="j-radio-card"
    :role="isMultiple ? 'checkbox' : 'radio'"
    :data-value="String(value)"
    :data-size="sizeAttr(effectiveSize)"
    :data-tone="effectiveTone"
    :data-layout="effectiveLayout === 'vertical' ? 'vertical' : undefined"
    :data-checked="isChecked ? '' : undefined"
    :aria-checked="isChecked ? 'true' : 'false'"
    :aria-invalid="isInvalid ? 'true' : undefined"
    :tabindex="group ? (isChecked ? 0 : -1) : undefined"
    :disabled="isDisabled || undefined"
    @click="onClick"
  >
    <span v-if="icon || $slots.icon" class="j-radio-card__icon" aria-hidden="true">
      <slot name="icon">
        <JIcon v-if="icon" :name="icon" />
      </slot>
    </span>
    <span class="j-radio-card__body">
      <span class="j-radio-card__header">
        <span class="j-radio-card__title">
          <slot>{{ label }}</slot>
        </span>
        <span v-if="addon || $slots.addon" class="j-radio-card__addon">
          <slot name="addon">{{ addon }}</slot>
        </span>
      </span>
      <span v-if="description || $slots.description" class="j-radio-card__description">
        <slot name="description">{{ description }}</slot>
      </span>
    </span>
    <span v-if="effectiveIndicator" class="j-radio-card__indicator" aria-hidden="true" />
    <input
      v-if="effectiveName"
      class="j-radio-card__native-input"
      tabindex="-1"
      aria-hidden="true"
      :type="isMultiple ? 'checkbox' : 'radio'"
      :name="effectiveName"
      :value="String(value)"
      :checked="isChecked"
      :disabled="isDisabled || undefined"
      readonly
    />
  </button>
</template>

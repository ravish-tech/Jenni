<script setup lang="ts">
import { computed, inject, useAttrs, useSlots, type HTMLAttributes, type StyleValue } from 'vue';
import { FieldKey, sizeAttr, type Size, type Tone } from './types';

defineOptions({ inheritAttrs: false });

const checked = defineModel<boolean>({ default: false });
const props = defineProps<{
  size?: Size;
  tone?: Tone;
  invalid?: boolean;
  label?: string;
  description?: string;
  /** Put the switch after the text (settings-row layout). */
  placement?: 'start' | 'end';
}>();
defineSlots<{ default?(): unknown; description?(): unknown }>();

const attrs = useAttrs();
const slots = useSlots();
const fieldCtx = inject(FieldKey, null);
const fieldAttrs = fieldCtx
  ? computed(() => ({
      id: fieldCtx.id.value,
      'aria-describedby': fieldCtx.describedBy.value,
      'aria-invalid': props.invalid || fieldCtx.invalid.value ? ('true' as const) : undefined,
      disabled: fieldCtx.disabled.value || undefined,
      required: fieldCtx.required.value || undefined,
    }))
  : null;

function getControlAttrs(stripVisual: boolean): Record<string, unknown> {
  const hasVisual = stripVisual && (attrs.class !== undefined || attrs.style !== undefined);
  if (!fieldAttrs && !hasVisual) {
    if (!props.invalid || attrs['aria-invalid'] !== undefined) return attrs;
    return { 'aria-invalid': 'true', ...attrs };
  }
  const base = hasVisual
    ? (() => {
        const { class: _c, style: _s, ...rest } = attrs;
        return rest;
      })()
    : attrs;
  if (!fieldAttrs) {
    if (!props.invalid || base['aria-invalid'] !== undefined) return base;
    return { 'aria-invalid': 'true', ...base };
  }
  return { ...fieldAttrs.value, ...base };
}

function onChange(e: Event) {
  checked.value = (e.target as HTMLInputElement).checked;
}
</script>

<template>
  <label
    v-if="slots.default || label"
    class="j-choice"
    :class="(attrs.class as HTMLAttributes['class'])"
    :style="(attrs.style as StyleValue)"
    :data-placement="placement === 'end' ? 'end' : undefined"
  >
    <input
      type="checkbox"
      role="switch"
      class="j-switch"
      :data-size="sizeAttr(size)"
      :data-tone="tone"
      :checked="checked"
      v-bind="getControlAttrs(true)"
      @change="onChange"
    />
    <span class="j-choice__body">
      <span class="j-choice__label"><slot>{{ label }}</slot></span>
      <span v-if="description || $slots.description" class="j-choice__description">
        <slot name="description">{{ description }}</slot>
      </span>
    </span>
  </label>
  <input
    v-else
    type="checkbox"
    role="switch"
    class="j-switch"
    :data-size="sizeAttr(size)"
    :data-tone="tone"
    :checked="checked"
    v-bind="getControlAttrs(false)"
    @change="onChange"
  />
</template>

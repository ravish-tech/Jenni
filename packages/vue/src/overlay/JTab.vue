<script setup lang="ts">
// JTab — individual tab button inside JTabList.
import { computed, inject, onMounted, ref, watch } from 'vue';
import JIcon from '../display/JIcon.vue';
import { TabsKey } from './types';

const props = defineProps<{
  value: string | number;
  /** Leading icon name resolved via JIcon / icon registry. */
  icon?: string;
  /** Custom accent color for this tab (`--j-tab-color`). */
  color?: string;
  disabled?: boolean;
}>();

const ctx = inject(TabsKey, null);
const el = ref<HTMLButtonElement | null>(null);

if (ctx && ctx.value.value === undefined && !props.disabled) {
  ctx.registerTab(null, props.value, props.disabled);
}

const selected = computed(() => ctx?.value.value === props.value);

onMounted(() => {
  ctx?.registerTab(el.value, props.value, props.disabled);
});

watch(
  () => props.value,
  (val) => ctx?.registerTab(el.value, val, props.disabled),
);

function onClick() {
  if (props.disabled) return;
  ctx?.select(props.value);
}
</script>

<template>
  <button
    :id="ctx?.tabId(value)"
    ref="el"
    type="button"
    class="j-tabs__tab"
    role="tab"
    :aria-selected="selected ? 'true' : 'false'"
    :aria-controls="ctx?.panelId(value)"
    :tabindex="selected ? 0 : -1"
    :disabled="disabled || undefined"
    :data-value="String(value)"
    :data-color="color ? '' : undefined"
    :style="color ? { '--j-tab-color': color } : undefined"
    @click="onClick"
  >
    <JIcon v-if="icon" :name="icon" />
    <slot />
  </button>
</template>

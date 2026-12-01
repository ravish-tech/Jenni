<script setup lang="ts" generic="T = any">
import { computed } from 'vue';
import JVirtualList from '../display/JVirtualList.vue';
import JListItem from './JListItem.vue';
import { attr, type JListProps } from './types';

const props = withDefaults(defineProps<JListProps<T>>(), {
  as: 'div',
  variant: 'plain',
  lines: 1,
});

const linesAttr = computed(() => {
  const l = String(props.lines);
  return l === '1' ? undefined : l;
});

const resolvedEstimate = computed(() => {
  if (props.estimateHeight != null) return props.estimateHeight;
  const l = String(props.lines);
  if (l === 'compact') return 32;
  if (l === '2') return 60;
  if (l === '3') return 76;
  return 44;
});

function resolveFallbackTitle(item: unknown): string | undefined {
  if (item == null) return undefined;
  if (typeof item === 'object') {
    const rec = item as Record<string, unknown>;
    if (typeof rec.title === 'string') return rec.title;
    if (typeof rec.label === 'string') return rec.label;
    return undefined;
  }
  return String(item);
}

function resolveFallbackDescription(item: unknown): string | undefined {
  if (item != null && typeof item === 'object') {
    const desc = (item as Record<string, unknown>).description;
    if (typeof desc === 'string') return desc;
  }
  return undefined;
}

function resolveFallbackIcon(item: unknown): string | undefined {
  if (item != null && typeof item === 'object') {
    const ic = (item as Record<string, unknown>).icon;
    if (typeof ic === 'string') return ic;
  }
  return undefined;
}
</script>

<template>
  <JVirtualList
    v-if="virtual && items"
    class="j-list"
    :items="items"
    :item-height="itemHeight"
    :estimate-height="resolvedEstimate"
    :height="height"
    :overscan="overscan"
    :key-field="keyField"
    :follow-output="followOutput"
    :divided="variant === 'divided' || variant === 'card'"
    :data-variant="attr(variant, 'plain')"
    :data-lines="linesAttr"
    :data-inset-divider="insetDivider ? '' : undefined"
    :data-tone="tone"
  >
    <template #default="{ item, index }">
      <slot name="item" :item="item" :index="index">
        <slot :item="item" :index="index">
          <JListItem
            :title="resolveFallbackTitle(item)"
            :description="resolveFallbackDescription(item)"
            :icon="resolveFallbackIcon(item)"
          />
        </slot>
      </slot>
    </template>
    <template v-if="$slots.empty" #empty>
      <slot name="empty" />
    </template>
  </JVirtualList>
  <component
    v-else
    :is="as"
    class="j-list"
    :role="as === 'div' ? 'list' : undefined"
    :data-variant="attr(variant, 'plain')"
    :data-lines="linesAttr"
    :data-inset-divider="insetDivider ? '' : undefined"
    :data-tone="tone"
  >
    <slot />
  </component>
</template>

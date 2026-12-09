<script setup lang="ts">
import { computed } from 'vue';
import JIcon from '../display/JIcon.vue';
import JTooltip from '../overlay/JTooltip.vue';
import type { JLayoutTone } from './types';

export type JStatusBarItemVariant = 'default' | 'link';

export interface JStatusBarItemProps {
  as?: string | object;
  variant?: JStatusBarItemVariant;
  icon?: string;
  dot?: boolean;
  tone?: JLayoutTone;
  interactive?: boolean;
  href?: string;
  title?: string;
  tooltip?: string;
  disabled?: boolean;
  /** Render a trailing vertical separator rule after this item. */
  separator?: boolean;
}

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<JStatusBarItemProps>(), {
  variant: 'default',
});

const tag = computed(() => {
  if (props.as) return props.as;
  if (props.href) return 'a';
  if (props.interactive || props.variant === 'link') return 'button';
  return 'span';
});

const isButton = computed(() => tag.value === 'button');
</script>

<template>
  <JTooltip v-if="tooltip" :content="tooltip">
    <component
      :is="tag"
      class="j-statusbar__item"
      :type="isButton ? 'button' : undefined"
      :href="href"
      :title="title"
      :disabled="isButton && disabled ? true : undefined"
      :aria-disabled="!isButton && disabled ? 'true' : undefined"
      :data-variant="variant && variant !== 'default' ? variant : undefined"
      :data-tone="tone"
      :data-interactive="(interactive || variant === 'link') && !isButton && !href ? '' : undefined"
      v-bind="$attrs"
    >
      <span v-if="dot" class="j-statusbar__dot" aria-hidden="true" />
      <slot name="icon">
        <JIcon v-if="icon" :name="icon" />
      </slot>
      <slot />
    </component>
  </JTooltip>
  <component
    v-else
    :is="tag"
    class="j-statusbar__item"
    :type="isButton ? 'button' : undefined"
    :href="href"
    :title="title"
    :disabled="isButton && disabled ? true : undefined"
    :aria-disabled="!isButton && disabled ? 'true' : undefined"
    :data-variant="variant && variant !== 'default' ? variant : undefined"
    :data-tone="tone"
    :data-interactive="(interactive || variant === 'link') && !isButton && !href ? '' : undefined"
    v-bind="$attrs"
  >
    <span v-if="dot" class="j-statusbar__dot" aria-hidden="true" />
    <slot name="icon">
      <JIcon v-if="icon" :name="icon" />
    </slot>
    <slot />
  </component>
  <span
    v-if="separator"
    class="j-statusbar__sep"
    role="separator"
    aria-orientation="vertical"
    aria-hidden="true"
  />
</template>

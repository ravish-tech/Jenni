<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import JIcon from '../display/JIcon.vue';
import type { JListItemProps } from './types';

const props = withDefaults(defineProps<JListItemProps>(), {
  as: 'div',
  truncateDescription: 'end',
});

const renaming = defineModel<boolean>('renaming', { default: false });

const emit = defineEmits<{
  rename: [value: string];
  renameCancel: [];
}>();

const isButton = computed(() => props.as === 'button');
const ariaCurrent = computed(() => {
  if (props.current === 'page' || props.current === true) return 'page';
  return undefined;
});

function splitMiddle(text: string): [string, string] {
  const sepIdx = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\'));
  if (sepIdx > 0 && sepIdx < text.length - 1) {
    return [text.slice(0, sepIdx), text.slice(sepIdx)];
  }
  if (text.length > 12) {
    const cut = Math.ceil(text.length * 0.6);
    return [text.slice(0, cut), text.slice(cut)];
  }
  return [text, ''];
}

const middleDescParts = computed<[string, string] | null>(() => {
  if (props.truncateDescription !== 'middle' || !props.description) return null;
  return splitMiddle(props.description);
});

const renameInputRef = ref<HTMLInputElement | null>(null);
const draft = ref('');
let renameSettled = false;

watch(
  renaming,
  (active) => {
    if (!active) return;
    renameSettled = false;
    draft.value = props.renameValue ?? props.title ?? '';
    nextTick(() => {
      const input = renameInputRef.value;
      if (!input) return;
      input.focus();
      input.select();
    });
  },
  { immediate: true },
);

function commitRename() {
  if (renameSettled) return;
  renameSettled = true;
  const nextValue = draft.value;
  renaming.value = false;
  emit('rename', nextValue);
}

function cancelRename() {
  if (renameSettled) return;
  renameSettled = true;
  renaming.value = false;
  emit('renameCancel');
}

function onRenameKeydown(event: KeyboardEvent) {
  event.stopPropagation();
  if (event.isComposing) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    commitRename();
  } else if (event.key === 'Escape') {
    event.preventDefault();
    cancelRename();
  }
}

function onRenameBlur() {
  cancelRename();
}
</script>

<template>
  <component
    :is="as"
    class="j-list-item"
    :type="isButton ? 'button' : undefined"
    :role="as === 'div' && !interactive && !selected ? 'listitem' : undefined"
    :disabled="isButton && disabled ? true : undefined"
    :aria-disabled="!isButton && disabled ? 'true' : undefined"
    :aria-selected="selected ? 'true' : undefined"
    :aria-current="ariaCurrent"
    :data-lines="lines != null ? String(lines) : undefined"
    :data-interactive="interactive ? '' : undefined"
    :data-renaming="renaming ? '' : undefined"
    :data-tone="tone"
  >
    <span v-if="$slots.leading || icon" class="j-list-item__leading">
      <slot name="leading">
        <JIcon v-if="icon" :name="icon" />
      </slot>
    </span>
    <span class="j-list-item__body">
      <slot>
        <input
          v-if="renaming"
          ref="renameInputRef"
          v-model="draft"
          type="text"
          class="j-list-item__rename"
          :aria-label="title ? `Rename ${title}` : 'Rename item'"
          @click.stop
          @dblclick.stop
          @keydown="onRenameKeydown"
          @blur="onRenameBlur"
        />
        <span v-else-if="title || $slots.title" class="j-list-item__title">
          <slot name="title">{{ title }}</slot>
        </span>
        <span
          v-if="middleDescParts && !$slots.description"
          class="j-list-item__description"
          data-truncate="middle"
          :title="description"
        >
          <span class="j-list-item__desc-start">{{ middleDescParts[0] }}</span>
          <span v-if="middleDescParts[1]" class="j-list-item__desc-end">{{ middleDescParts[1] }}</span>
        </span>
        <span v-else-if="description || $slots.description" class="j-list-item__description">
          <slot name="description">{{ description }}</slot>
        </span>
      </slot>
    </span>
    <span v-if="$slots.trailing" class="j-list-item__trailing">
      <slot name="trailing" />
    </span>
  </component>
</template>

<script setup lang="ts">
import {
  computed,
  defineComponent,
  h,
  nextTick,
  provide,
  ref,
  useId,
  useSlots,
  watch,
  type PropType,
  type VNode,
} from 'vue';
import { treeKeydown } from 'jenni-core/behaviors/tree-view.js';
import JIcon from './JIcon.vue';
import JVirtualList, { type JVirtualListHandle } from './JVirtualList.vue';
import { TREE_VIEW_KEY, type JTreeNode, type JTreeViewProps } from './types';

interface FlatTreeNodeRow {
  kind: 'node';
  key: string;
  node: JTreeNode;
  depth: number;
  posInSet: number;
  setSize: number;
  parentId?: string;
}

interface FlatTreeErrorRow {
  kind: 'error';
  key: string;
  node: JTreeNode;
  error: string;
  depth: number;
  parentId: string;
}

type FlatTreeRow = FlatTreeNodeRow | FlatTreeErrorRow;

const props = withDefaults(defineProps<JTreeViewProps>(), {
  multiple: false,
  guides: true,
  size: 'md',
  label: 'Tree',
  expandOnClick: true,
  virtual: false,
  height: 360,
});

const emit = defineEmits<{
  load: [node: JTreeNode, children?: JTreeNode[]];
  'load-error': [error: unknown, node: JTreeNode];
  activate: [node: JTreeNode];
  contextmenu: [node: JTreeNode, event: MouseEvent | KeyboardEvent];
}>();

const model = defineModel<string | string[]>();
const expandedModel = defineModel<string[]>('expanded');
const slots = useSlots();
const treeIdPrefix = useId();
const resolvedNodes = computed(() => props.nodes ?? props.items);

function toArray(val: string | string[] | undefined): string[] {
  if (Array.isArray(val)) return val.filter(Boolean);
  return val ? [val] : [];
}

const internalSelected = ref<string[]>(toArray(props.defaultValue));
const internalExpanded = ref<string[]>(props.defaultExpanded ? [...props.defaultExpanded] : []);
const focusedValue = ref<string | undefined>(toArray(model.value ?? props.defaultValue)[0]);
const loadingSet = ref<Set<string>>(new Set());
const loadedChildrenMap = ref<Record<string, JTreeNode[]>>({});
const loadErrorMap = ref<Record<string, string>>({});
const inFlightMap = new Map<string, Promise<void>>();
const nodeRegistry = new Map<string, JTreeNode>();
const registeredDefaults = new Set<string>();

const selectedSet = computed(
  () => new Set(model.value !== undefined ? toArray(model.value) : internalSelected.value),
);

const expandedSet = computed(
  () => new Set(expandedModel.value !== undefined ? expandedModel.value : internalExpanded.value),
);

function findInList(list: JTreeNode[] | undefined, targetId: string): JTreeNode | undefined {
  if (!list) return undefined;
  for (const n of list) {
    if (n.id === targetId) return n;
    const nested =
      findInList(n.children, targetId) ?? findInList(loadedChildrenMap.value[n.id], targetId);
    if (nested) return nested;
  }
  return undefined;
}

function resolveNode(
  value: string,
  explicitNode?: JTreeNode,
  itemEl?: HTMLElement | null,
): JTreeNode | undefined {
  const found = explicitNode ?? findInList(resolvedNodes.value, value) ?? nodeRegistry.get(value);
  if (found) return found;
  if (itemEl?.hasAttribute('data-lazy')) {
    const labelText = itemEl.querySelector('.j-tree__label')?.textContent?.trim() ?? value;
    return { id: value, label: labelText, lazy: true };
  }
  return undefined;
}

function registerNode(value: string, node: JTreeNode) {
  nodeRegistry.set(value, node);
}

function unregisterNode(value: string) {
  nodeRegistry.delete(value);
}

function setLoadingState(value: string, active: boolean) {
  const next = new Set(loadingSet.value);
  if (active) next.add(value);
  else next.delete(value);
  loadingSet.value = next;
}

function setNodeExpanded(value: string, nextOpen: boolean) {
  const current = Array.from(expandedSet.value);
  const currentlyOpen = expandedSet.value.has(value);
  if (nextOpen === currentlyOpen) return;

  const next = nextOpen ? [...current, value] : current.filter((v) => v !== value);
  internalExpanded.value = next;
  expandedModel.value = next;
}

function select(value: string) {
  const current = Array.from(selectedSet.value);
  if (props.multiple) {
    const next = selectedSet.value.has(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    internalSelected.value = next;
    model.value = next;
  } else {
    internalSelected.value = [value];
    model.value = value;
  }
  focusedValue.value = value;
}

function formatLoadError(err: unknown): string {
  if (err instanceof Error && err.message.trim()) return err.message.trim();
  if (typeof err === 'string' && err.trim()) return err.trim();
  if (err && typeof err === 'object' && 'error' in err && typeof (err as { error?: unknown }).error === 'string') {
    return (err as { error: string }).error;
  }
  return 'Failed to load items';
}

function setLoadError(value: string, message?: string) {
  const cur = loadErrorMap.value;
  if (!message) {
    if (!(value in cur)) return;
    const next = { ...cur };
    delete next[value];
    loadErrorMap.value = next;
  } else {
    loadErrorMap.value = { ...cur, [value]: message };
  }
}

function resolveNodeWithFallback(
  value: string,
  explicitNode?: JTreeNode,
  itemEl?: HTMLElement | null,
): JTreeNode {
  const found = resolveNode(value, explicitNode, itemEl);
  if (found) return found;
  const labelText = itemEl?.querySelector('.j-tree__label')?.textContent?.trim() ?? value;
  return { id: value, label: labelText };
}

function activate(value: string, explicitNode?: JTreeNode, itemEl?: HTMLElement | null) {
  const node = resolveNodeWithFallback(value, explicitNode, itemEl);
  if (node.disabled) return;
  emit('activate', node);
}

function contextMenu(
  value: string,
  event: MouseEvent | KeyboardEvent,
  explicitNode?: JTreeNode,
  itemEl?: HTMLElement | null,
) {
  const node = resolveNodeWithFallback(value, explicitNode, itemEl);
  if (node.disabled) return;
  emit('contextmenu', node, event);
}

function runLazyLoad(value: string, node: JTreeNode): Promise<void> | void {
  if (!props.loadChildren) {
    emit('load', node);
    setNodeExpanded(value, true);
    return;
  }
  setLoadError(value, undefined);
  setLoadingState(value, true);
  setNodeExpanded(value, true);
  const task = Promise.resolve()
    .then(() => props.loadChildren!(node))
    .then(
      (result) => {
        inFlightMap.delete(value);
        setLoadingState(value, false);
        setLoadError(value, undefined);
        if (Array.isArray(result)) {
          loadedChildrenMap.value = {
            ...loadedChildrenMap.value,
            [value]: result,
          };
          setNodeExpanded(value, true);
          emit('load', node, result);
        } else {
          setNodeExpanded(value, true);
          emit('load', node);
        }
      },
      (err) => {
        inFlightMap.delete(value);
        setLoadingState(value, false);
        setLoadError(value, formatLoadError(err));
        setNodeExpanded(value, true);
        emit('load-error', err, node);
      },
    );
  inFlightMap.set(value, task);
  return task;
}

function retryLoad(value: string, explicitNode?: JTreeNode): void | Promise<void> {
  if (inFlightMap.has(value)) return inFlightMap.get(value);
  const node = resolveNode(value, explicitNode);
  if (!node) return;
  setLoadError(value, undefined);
  if (value in loadedChildrenMap.value) {
    const next = { ...loadedChildrenMap.value };
    delete next[value];
    loadedChildrenMap.value = next;
  }
  return runLazyLoad(value, node);
}

function toggleExpand(
  value: string,
  force?: boolean,
  explicitNode?: JTreeNode,
  itemEl?: HTMLElement | null,
): void | Promise<void> {
  const existingTask = inFlightMap.get(value);
  if (existingTask) return existingTask;

  const currentlyOpen = expandedSet.value.has(value);
  const nextOpen = force !== undefined ? force : !currentlyOpen;
  if (!nextOpen) {
    setNodeExpanded(value, false);
    return;
  }

  const node = resolveNode(value, explicitNode, itemEl);
  const isLazy = Boolean(node?.lazy || node?.hasChildren);
  const hasStaticChildren = Boolean(node?.children && node.children.length > 0);
  const hasCachedChildren = Object.prototype.hasOwnProperty.call(loadedChildrenMap.value, value);

  if (isLazy && !hasStaticChildren && !hasCachedChildren && node) {
    return runLazyLoad(value, node);
  }

  setNodeExpanded(value, true);
}

function registerDefaultExpanded(value: string) {
  if (registeredDefaults.has(value)) return;
  registeredDefaults.add(value);
  if (expandedModel.value !== undefined || internalExpanded.value.includes(value)) return;
  internalExpanded.value = [...internalExpanded.value, value];
}

function ensureInitialFocus(value: string) {
  if (focusedValue.value === undefined) {
    focusedValue.value = value;
  }
}

provide(TREE_VIEW_KEY, {
  isSelected: (value: string) => selectedSet.value.has(value),
  isExpanded: (value: string) => expandedSet.value.has(value),
  isFocusable: (value: string) => focusedValue.value === value,
  isLoading: (value: string) => loadingSet.value.has(value),
  getLoadError: (value: string) => loadErrorMap.value[value],
  retryLoad,
  getLoadedChildren: (value: string) => loadedChildrenMap.value[value],
  hasLazyLoader: () => Boolean(props.loadChildren),
  expandOnClick: () => props.expandOnClick,
  registerNode,
  unregisterNode,
  select,
  activate: (value: string, node?: JTreeNode) => activate(value, node),
  contextMenu: (value: string, event: MouseEvent | KeyboardEvent, node?: JTreeNode) =>
    contextMenu(value, event, node),
  toggleExpand: (value: string, force?: boolean, node?: JTreeNode) =>
    toggleExpand(value, force, node),
  registerDefaultExpanded,
  setFocused: (value: string) => {
    focusedValue.value = value;
  },
  ensureInitialFocus,
});

const treeEl = ref<HTMLElement | null>(null);
const virtualRef = ref<JVirtualListHandle | null>(null);

const isVirtualMode = computed(() =>
  Boolean(props.virtual && resolvedNodes.value && resolvedNodes.value.length > 0),
);
const effectiveVirtualRowHeight = computed(() => {
  if (props.rowHeight != null && props.rowHeight > 0) return props.rowHeight;
  if (props.size === 'sm') return 28;
  if (props.size === 'lg') return 36;
  return 32;
});

function nodeHasBranch(node: JTreeNode): boolean {
  const staticChildren = node.children;
  const loaded = loadedChildrenMap.value[node.id];
  const effective = staticChildren && staticChildren.length > 0 ? staticChildren : loaded;
  const isLazy = Boolean(node.lazy || node.hasChildren);
  const loadedEmpty =
    loaded !== undefined && loaded.length === 0 && (!staticChildren || staticChildren.length === 0);
  return Boolean(
    (effective && effective.length > 0) ||
      loadErrorMap.value[node.id] ||
      (isLazy && !loadedEmpty),
  );
}

function resolveVirtualIcon(node: JTreeNode): string {
  if (node.icon) return node.icon;
  return nodeHasBranch(node) || node.lazy || node.hasChildren ? 'folder' : 'file';
}

const flatRows = computed<FlatTreeRow[]>(() => {
  if (!isVirtualMode.value || !resolvedNodes.value) return [];
  const out: FlatTreeRow[] = [];
  const walk = (list: JTreeNode[], depth: number, parentId?: string) => {
    const setSize = list.length;
    for (let i = 0; i < setSize; i += 1) {
      const node = list[i];
      out.push({
        kind: 'node',
        key: node.id,
        node,
        depth,
        posInSet: i + 1,
        setSize,
        parentId,
      });
      if (expandedSet.value.has(node.id)) {
        const err = loadErrorMap.value[node.id];
        if (err) {
          out.push({
            kind: 'error',
            key: `${node.id}::__error`,
            node,
            error: err,
            depth: depth + 1,
            parentId: node.id,
          });
        } else {
          const children =
            node.children && node.children.length > 0
              ? node.children
              : loadedChildrenMap.value[node.id];
          if (children && children.length > 0) {
            walk(children, depth + 1, node.id);
          }
        }
      }
    }
  };
  walk(resolvedNodes.value, 0, undefined);
  return out;
});

watch(
  [isVirtualMode, flatRows],
  ([virt, rows]) => {
    if (!virt || rows.length === 0) return;
    if (focusedValue.value === undefined) {
      const first = rows.find((r): r is FlatTreeNodeRow => r.kind === 'node' && !r.node.disabled);
      if (first) focusedValue.value = first.node.id;
    }
    if (props.loadChildren) {
      for (const r of rows) {
        if (r.kind !== 'node') continue;
        const n = r.node;
        const isLazy = Boolean(n.lazy || n.hasChildren);
        const hasStatic = Boolean(n.children && n.children.length > 0);
        const hasCached = Object.prototype.hasOwnProperty.call(loadedChildrenMap.value, n.id);
        if (
          isLazy &&
          !hasStatic &&
          !hasCached &&
          !loadErrorMap.value[n.id] &&
          expandedSet.value.has(n.id) &&
          !inFlightMap.has(n.id)
        ) {
          void runLazyLoad(n.id, n);
        }
      }
    }
  },
  { immediate: true },
);

function getVirtualIndentStyle(depth: number) {
  return {
    paddingInlineStart: `calc(var(--_px) + ${depth} * var(--_indent))`,
  };
}

function focusVirtualItem(nodeId: string, rowIdx: number) {
  focusedValue.value = nodeId;
  virtualRef.value?.scrollToIndex(rowIdx, 'auto');
  nextTick(() => {
    const vp = virtualRef.value?.element;
    if (!vp) return;
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(nodeId)
        : nodeId.replace(/["\\]/g, '\\$&');
    vp.querySelector<HTMLElement>(`.j-tree__item[data-value="${escaped}"]`)?.focus({
      preventScroll: true,
    });
  });
}

function onVirtualRowClick(node: JTreeNode) {
  if (node.disabled) return;
  focusedValue.value = node.id;
  const isLoading = Boolean(node.loading || loadingSet.value.has(node.id));
  if (nodeHasBranch(node) && props.expandOnClick && !isLoading) {
    void toggleExpand(node.id, undefined, node);
  }
  select(node.id);
}

function onVirtualChevronClick(node: JTreeNode, event: MouseEvent) {
  event.stopPropagation();
  const isLoading = Boolean(node.loading || loadingSet.value.has(node.id));
  if (node.disabled || !nodeHasBranch(node) || isLoading) return;
  focusedValue.value = node.id;
  void toggleExpand(node.id, undefined, node);
}

function onVirtualRowDblClick(node: JTreeNode, event: MouseEvent) {
  if (node.disabled) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('.j-tree__toggle, .j-tree__retry')) return;
  activate(node.id, node);
}

function onVirtualRowContextMenu(node: JTreeNode, event: MouseEvent) {
  if (node.disabled) return;
  focusedValue.value = node.id;
  contextMenu(node.id, event, node);
}

function onVirtualKeydown(event: KeyboardEvent) {
  const rows = flatRows.value;
  const enabledIndices: number[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    if (r.kind === 'node' && !r.node.disabled) enabledIndices.push(i);
  }
  if (enabledIndices.length === 0) return;

  const curRowIdx = rows.findIndex((r) => r.kind === 'node' && r.node.id === focusedValue.value);
  const activePos = enabledIndices.indexOf(curRowIdx);
  const curRow = curRowIdx >= 0 ? (rows[curRowIdx] as FlatTreeNodeRow) : (rows[enabledIndices[0]] as FlatTreeNodeRow);

  if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
    event.preventDefault();
    contextMenu(curRow.node.id, event, curRow.node);
    return;
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    const nextIdx = enabledIndices[Math.min(enabledIndices.length - 1, Math.max(0, activePos) + 1)];
    const nextRow = rows[nextIdx] as FlatTreeNodeRow;
    focusVirtualItem(nextRow.node.id, nextIdx);
    return;
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault();
    const prevIdx = enabledIndices[Math.max(0, (activePos >= 0 ? activePos : 0) - 1)];
    const prevRow = rows[prevIdx] as FlatTreeNodeRow;
    focusVirtualItem(prevRow.node.id, prevIdx);
    return;
  }
  if (event.key === 'Home') {
    event.preventDefault();
    const firstIdx = enabledIndices[0];
    focusVirtualItem((rows[firstIdx] as FlatTreeNodeRow).node.id, firstIdx);
    return;
  }
  if (event.key === 'End') {
    event.preventDefault();
    const lastIdx = enabledIndices[enabledIndices.length - 1];
    focusVirtualItem((rows[lastIdx] as FlatTreeNodeRow).node.id, lastIdx);
    return;
  }
  if (event.key === 'ArrowRight') {
    if (nodeHasBranch(curRow.node)) {
      if (!expandedSet.value.has(curRow.node.id)) {
        event.preventDefault();
        void toggleExpand(curRow.node.id, true, curRow.node);
      } else {
        const childIdx = rows.findIndex(
          (r, idx) => idx > curRowIdx && r.kind === 'node' && r.parentId === curRow.node.id && !r.node.disabled,
        );
        if (childIdx >= 0) {
          event.preventDefault();
          focusVirtualItem((rows[childIdx] as FlatTreeNodeRow).node.id, childIdx);
        }
      }
    }
    return;
  }
  if (event.key === 'ArrowLeft') {
    if (expandedSet.value.has(curRow.node.id) && nodeHasBranch(curRow.node)) {
      event.preventDefault();
      void toggleExpand(curRow.node.id, false, curRow.node);
    } else if (curRow.parentId) {
      const parentIdx = rows.findIndex(
        (r) => r.kind === 'node' && r.node.id === curRow.parentId && !r.node.disabled,
      );
      if (parentIdx >= 0) {
        event.preventDefault();
        focusVirtualItem(curRow.parentId, parentIdx);
      }
    }
    return;
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (event.key === 'Enter' && props.expandOnClick && nodeHasBranch(curRow.node)) {
      void toggleExpand(curRow.node.id, undefined, curRow.node);
    }
    select(curRow.node.id);
    if (event.key === 'Enter') {
      activate(curRow.node.id, curRow.node);
    }
  }
}

function onKeydown(event: KeyboardEvent) {
  if (!treeEl.value) return;
  if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
    const targetItem = (event.target as Element | null)?.closest?.(
      '[role="treeitem"]',
    ) as HTMLElement | null;
    const val = targetItem?.dataset.value ?? focusedValue.value;
    if (val) {
      event.preventDefault();
      contextMenu(val, event, undefined, targetItem);
    }
    return;
  }

  const res = treeKeydown(treeEl.value, event);
  if (!res) return;
  const errorOwner = res.item.dataset.errorFor;
  if (errorOwner && res.action === 'select') {
    void retryLoad(errorOwner);
    return;
  }
  const val = res.item.dataset.value;
  if (!val) return;
  if (res.action === 'focus') {
    focusedValue.value = val;
  } else if (res.action === 'expand') {
    void toggleExpand(val, true, undefined, res.item);
  } else if (res.action === 'collapse') {
    void toggleExpand(val, false, undefined, res.item);
  } else if (res.action === 'select') {
    if (
      event.key === 'Enter' &&
      props.expandOnClick &&
      res.item.hasAttribute('aria-expanded')
    ) {
      void toggleExpand(val, undefined, undefined, res.item);
    }
    select(val);
    if (event.key === 'Enter') {
      activate(val, undefined, res.item);
    }
  }
}

watch(
  [isVirtualMode, resolvedNodes],
  ([virt, list]) => {
    if (virt || !list || list.length === 0) return;
    if (focusedValue.value === undefined) {
      const first = list.find((n) => !n.disabled);
      if (first) focusedValue.value = first.id;
    }
    if (props.loadChildren) {
      const walkInitial = (items: JTreeNode[]) => {
        for (const n of items) {
          const isLazy = Boolean(n.lazy || n.hasChildren);
          const hasStatic = Boolean(n.children && n.children.length > 0);
          const hasCached = Object.prototype.hasOwnProperty.call(loadedChildrenMap.value, n.id);
          if (
            isLazy &&
            !hasStatic &&
            !hasCached &&
            !loadErrorMap.value[n.id] &&
            expandedSet.value.has(n.id) &&
            !inFlightMap.has(n.id)
          ) {
            void runLazyLoad(n.id, n);
          }
          if (n.children && n.children.length > 0) walkInitial(n.children);
        }
      };
      walkInitial(list);
    }
  },
  { immediate: true },
);

function renderIconVNode(iconName: string): VNode | null {
  if (iconName === 'none') return null;
  if (iconName === 'folder') {
    return h(
      'svg',
      {
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.5',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
      [
        h('path', {
          d: 'M2 4.5A1.5 1.5 0 0 1 3.5 3h2.88a1.5 1.5 0 0 1 1.06.44l.94.94a1 1 0 0 0 .7.29h3.42A1.5 1.5 0 0 1 14 6.17v5.33A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5v-7Z',
        }),
      ],
    );
  }
  if (iconName === 'file') {
    return h(
      'svg',
      {
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.5',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
      [
        h('path', {
          d: 'M9.5 2H4.5A1.5 1.5 0 0 0 3 3.5v9A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V6L9.5 2Z',
        }),
        h('path', { d: 'M9 2v4h4' }),
      ],
    );
  }
  return h(JIcon, { name: iconName });
}

const DataTreeBranch = defineComponent({
  name: 'JTreeDataBranch',
  props: {
    node: { type: Object as PropType<JTreeNode>, required: true },
    depth: { type: Number, required: true },
  },
  setup(branchProps): () => VNode {
    return () => {
      const node = branchProps.node;
      const depth = branchProps.depth;
      const isLazy = Boolean(node.lazy || node.hasChildren);
      const staticChildren = node.children;
      const loadedChildren = loadedChildrenMap.value[node.id];
      const effectiveChildren =
        staticChildren && staticChildren.length > 0 ? staticChildren : loadedChildren;
      const hasLoadedEmpty =
        loadedChildren !== undefined &&
        loadedChildren.length === 0 &&
        (!staticChildren || staticChildren.length === 0);
      const hasBranch = nodeHasBranch(node);
      const loadError = loadErrorMap.value[node.id];
      const hasRenderedChildren = Boolean(
        (effectiveChildren && effectiveChildren.length > 0) || loadError,
      );
      const isLoading = Boolean(node.loading || loadingSet.value.has(node.id));
      const isExpanded = expandedSet.value.has(node.id);
      const isSelected = selectedSet.value.has(node.id);
      const tabIndex = node.disabled ? -1 : focusedValue.value === node.id ? 0 : -1;
      const iconName = resolveVirtualIcon(node);
      const groupId = `${treeIdPrefix}-grp-${node.id}`;
      const tooltipText = node.tooltip ?? node.title;
      const slotProps = { node, depth, expanded: isExpanded, selected: isSelected };

      const chevronVNode =
        hasBranch || isLoading
          ? h(
              'button',
              {
                type: 'button',
                class: 'j-tree__chevron j-tree__toggle',
                'data-loading': isLoading ? '' : undefined,
                tabindex: -1,
                'aria-hidden': 'true',
                onClick: (ev: MouseEvent) => onVirtualChevronClick(node, ev),
              },
              isLoading
                ? [h('span', { class: 'j-tree__spinner', 'aria-hidden': 'true' })]
                : [
                    h(
                      'svg',
                      {
                        viewBox: '0 0 16 16',
                        fill: 'none',
                        stroke: 'currentColor',
                        'stroke-width': '1.75',
                        'stroke-linecap': 'round',
                        'stroke-linejoin': 'round',
                      },
                      [h('path', { d: 'M6.25 4.25 10 8l-3.75 3.75' })],
                    ),
                  ],
            )
          : h('span', { class: 'j-tree__spacer', 'aria-hidden': 'true' });

      const iconVNode =
        iconName !== 'none'
          ? h('span', { class: 'j-tree__icon', 'aria-hidden': 'true' }, [
              renderIconVNode(iconName),
            ])
          : null;

      const labelContent = slots.label ? slots.label(slotProps) : node.label;
      const labelVNode = h('span', { class: 'j-tree__label' }, labelContent);

      const metaVNode =
        slots.meta || node.meta
          ? h(
              'span',
              { class: 'j-tree__meta' },
              slots.meta ? slots.meta(slotProps) : node.meta,
            )
          : null;

      const rowVNode = h(
        'div',
        {
          class: 'j-tree__item',
          role: 'treeitem',
          title: tooltipText || undefined,
          'data-value': node.id,
          'data-lazy': isLazy ? '' : undefined,
          'data-loaded-empty': hasLoadedEmpty ? '' : undefined,
          'aria-expanded': hasBranch ? (isExpanded ? 'true' : 'false') : undefined,
          'aria-busy': isLoading ? 'true' : undefined,
          'aria-owns': hasRenderedChildren ? groupId : undefined,
          'aria-selected': isSelected ? 'true' : 'false',
          'aria-disabled': node.disabled ? 'true' : undefined,
          tabindex: tabIndex,
          onClick: () => onVirtualRowClick(node),
          onDblclick: (ev: MouseEvent) => onVirtualRowDblClick(node, ev),
          onContextmenu: (ev: MouseEvent) => onVirtualRowContextMenu(node, ev),
          onFocus: () => {
            if (!node.disabled) focusedValue.value = node.id;
          },
        },
        [chevronVNode, iconVNode, labelVNode, metaVNode],
      );

      const branchVNode = hasRenderedChildren
        ? h('div', { class: 'j-tree__branch', role: 'none' }, [
            h(
              'ul',
              { id: groupId, class: 'j-tree__group', role: 'group' },
              loadError
                ? [
                    h(
                      'li',
                      {
                        class: 'j-tree__error',
                        role: 'treeitem',
                        tabindex: -1,
                        'data-error-for': node.id,
                      },
                      [
                        h('span', { class: 'j-tree__error-text' }, loadError),
                        h(
                          'button',
                          {
                            type: 'button',
                            class: 'j-tree__retry',
                            onClick: (ev: MouseEvent) => {
                              ev.stopPropagation();
                              void retryLoad(node.id, node);
                            },
                          },
                          'Retry',
                        ),
                      ],
                    ),
                  ]
                : (effectiveChildren ?? []).map((child) =>
                    h(DataTreeBranch, { key: child.id, node: child, depth: depth + 1 }),
                  ),
            ),
          ])
        : null;

      return h('li', { class: 'j-tree__node', role: 'none' }, [rowVNode, branchVNode]);
    };
  },
});
</script>

<template>
  <JVirtualList
    v-if="isVirtualMode"
    ref="virtualRef"
    class="j-tree"
    role="tree"
    data-virtual=""
    :aria-label="label"
    :aria-multiselectable="multiple ? 'true' : undefined"
    :data-guides="guides ? '' : undefined"
    :data-size="size === 'md' ? undefined : size"
    :data-tone="tone"
    :items="flatRows"
    :item-height="effectiveVirtualRowHeight"
    :height="height"
    :key-field="(row: FlatTreeRow) => row.key"
    @keydown="onVirtualKeydown"
  >
    <template #default="{ item: row }">
      <div
        v-if="row.kind === 'error'"
        class="j-tree__error"
        role="treeitem"
        tabindex="-1"
        :data-error-for="row.node.id"
        :aria-level="row.depth + 1"
        :style="getVirtualIndentStyle(row.depth)"
      >
        <span class="j-tree__error-text">{{ row.error }}</span>
        <button
          type="button"
          class="j-tree__retry"
          @click.stop="retryLoad(row.node.id, row.node)"
        >
          Retry
        </button>
      </div>
      <div
        v-else
        class="j-tree__item"
        role="treeitem"
        :title="row.node.tooltip ?? row.node.title ?? undefined"
        :data-value="row.node.id"
        :data-lazy="row.node.lazy || row.node.hasChildren ? '' : undefined"
        :aria-level="row.depth + 1"
        :aria-posinset="row.posInSet"
        :aria-setsize="row.setSize"
        :aria-expanded="
          nodeHasBranch(row.node) ? (expandedSet.has(row.node.id) ? 'true' : 'false') : undefined
        "
        :aria-busy="row.node.loading || loadingSet.has(row.node.id) ? 'true' : undefined"
        :aria-selected="selectedSet.has(row.node.id) ? 'true' : 'false'"
        :aria-disabled="row.node.disabled ? 'true' : undefined"
        :tabindex="row.node.disabled ? -1 : focusedValue === row.node.id ? 0 : -1"
        :style="getVirtualIndentStyle(row.depth)"
        @click="onVirtualRowClick(row.node)"
        @dblclick="onVirtualRowDblClick(row.node, $event)"
        @contextmenu="onVirtualRowContextMenu(row.node, $event)"
        @focus="!row.node.disabled && (focusedValue = row.node.id)"
      >
        <button
          v-if="nodeHasBranch(row.node) || row.node.loading || loadingSet.has(row.node.id)"
          type="button"
          class="j-tree__chevron j-tree__toggle"
          :data-loading="row.node.loading || loadingSet.has(row.node.id) ? '' : undefined"
          tabindex="-1"
          aria-hidden="true"
          @click="onVirtualChevronClick(row.node, $event)"
        >
          <span
            v-if="row.node.loading || loadingSet.has(row.node.id)"
            class="j-tree__spinner"
            aria-hidden="true"
          />
          <svg
            v-else
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M6.25 4.25 10 8l-3.75 3.75" />
          </svg>
        </button>
        <span v-else class="j-tree__spacer" aria-hidden="true" />

        <span v-if="resolveVirtualIcon(row.node) !== 'none'" class="j-tree__icon" aria-hidden="true">
          <svg
            v-if="resolveVirtualIcon(row.node) === 'folder'"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.88a1.5 1.5 0 0 1 1.06.44l.94.94a1 1 0 0 0 .7.29h3.42A1.5 1.5 0 0 1 14 6.17v5.33A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5v-7Z" />
          </svg>
          <svg
            v-else-if="resolveVirtualIcon(row.node) === 'file'"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M9.5 2H4.5A1.5 1.5 0 0 0 3 3.5v9A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V6L9.5 2Z" />
            <path d="M9 2v4h4" />
          </svg>
          <JIcon v-else :name="resolveVirtualIcon(row.node)" />
        </span>

        <span class="j-tree__label">
          <slot
            name="label"
            :node="row.node"
            :depth="row.depth"
            :expanded="expandedSet.has(row.node.id)"
            :selected="selectedSet.has(row.node.id)"
          >{{ row.node.label }}</slot>
        </span>
        <span v-if="row.node.meta || $slots.meta" class="j-tree__meta">
          <slot
            name="meta"
            :node="row.node"
            :depth="row.depth"
            :expanded="expandedSet.has(row.node.id)"
            :selected="selectedSet.has(row.node.id)"
          >{{ row.node.meta }}</slot>
        </span>
      </div>
    </template>
  </JVirtualList>
  <ul
    v-else
    ref="treeEl"
    class="j-tree"
    role="tree"
    data-j-managed=""
    :aria-label="label"
    :aria-multiselectable="multiple ? 'true' : undefined"
    :data-guides="guides ? '' : undefined"
    :data-size="size === 'md' ? undefined : size"
    :data-tone="tone"
    @keydown="onKeydown"
  >
    <template v-if="resolvedNodes && resolvedNodes.length">
      <DataTreeBranch
        v-for="node in resolvedNodes"
        :key="node.id"
        :node="node"
        :depth="0"
      />
    </template>
    <slot v-else />
  </ul>
</template>

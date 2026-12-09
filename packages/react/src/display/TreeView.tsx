import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { treeKeydown } from 'jenni-core/behaviors/tree-view.js';
import { Icon } from './Icon';
import { VirtualList, type VirtualListHandle } from './VirtualList';
import { attr, type DisplaySize, type DisplayTone } from './types';

export interface TreeNode {
  id: string;
  label: ReactNode;
  icon?: 'folder' | 'file' | 'none' | string | ReactNode;
  meta?: ReactNode;
  /** Optional tooltip text shown on hover. */
  tooltip?: string;
  /** Alias for `tooltip` (native title attribute). */
  title?: string;
  disabled?: boolean;
  /** Marks a node whose children are loaded asynchronously on first expand. */
  lazy?: boolean;
  /** Alias indicating this node has expandable children even before `children` are loaded. */
  hasChildren?: boolean;
  /** Explicit loading spinner override for this node. */
  loading?: boolean;
  children?: TreeNode[];
}

export interface TreeNodeRenderParams {
  node: TreeNode;
  depth: number;
  expanded: boolean;
  selected: boolean;
}

interface FlatTreeNodeRow {
  kind: 'node';
  key: string;
  node: TreeNode;
  depth: number;
  posInSet: number;
  setSize: number;
  parentId?: string;
}

interface FlatTreeErrorRow {
  kind: 'error';
  key: string;
  node: TreeNode;
  error: string;
  depth: number;
  parentId: string;
}

type FlatTreeRow = FlatTreeNodeRow | FlatTreeErrorRow;

function formatLoadError(err: unknown): string {
  if (err instanceof Error && err.message.trim()) return err.message.trim();
  if (typeof err === 'string' && err.trim()) return err.trim();
  if (
    err &&
    typeof err === 'object' &&
    'error' in err &&
    typeof (err as { error?: unknown }).error === 'string'
  ) {
    return (err as { error: string }).error;
  }
  return 'Failed to load items';
}

function renderTreeNodeIcon(resolvedIcon: TreeNode['icon']): ReactNode {
  if (resolvedIcon === 'none' || resolvedIcon == null) return null;
  if (resolvedIcon === 'folder') {
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.88a1.5 1.5 0 0 1 1.06.44l.94.94a1 1 0 0 0 .7.29h3.42A1.5 1.5 0 0 1 14 6.17v5.33A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5v-7Z" />
      </svg>
    );
  }
  if (resolvedIcon === 'file') {
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9.5 2H4.5A1.5 1.5 0 0 0 3 3.5v9A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V6L9.5 2Z" />
        <path d="M9 2v4h4" />
      </svg>
    );
  }
  if (typeof resolvedIcon === 'string') {
    return <Icon name={resolvedIcon} />;
  }
  return resolvedIcon;
}

interface TreeViewContextValue {
  selectedSet: Set<string>;
  expandedSet: Set<string>;
  loadingSet: Set<string>;
  focusedValue: string | undefined;
  expandOnClick: boolean;
  hasLazyLoader: boolean;
  getLoadError: (value: string) => string | undefined;
  retryLoad: (value: string, node?: TreeNode) => void | Promise<void>;
  getLoadedChildren: (value: string) => TreeNode[] | undefined;
  isExpandedNow: (value: string) => boolean;
  registerNode: (value: string, node: TreeNode) => void;
  unregisterNode: (value: string) => void;
  select: (value: string) => void;
  activate: (value: string, node?: TreeNode) => void;
  contextMenu: (
    value: string,
    event: globalThis.MouseEvent | globalThis.KeyboardEvent,
    node?: TreeNode,
  ) => void;
  toggleExpand: (
    value: string,
    force?: boolean,
    node?: TreeNode,
    itemEl?: HTMLElement | null,
  ) => void | Promise<void>;
  registerDefaultExpanded: (value: string) => void;
  setFocused: (value: string) => void;
  ensureInitialFocus: (value: string) => void;
  renderLabel?: (params: TreeNodeRenderParams) => ReactNode;
  renderMeta?: (params: TreeNodeRenderParams) => ReactNode;
}

const TreeViewContext = createContext<TreeViewContextValue | null>(null);

function toArray(val: string | string[] | undefined): string[] {
  if (Array.isArray(val)) return val.filter(Boolean);
  return val ? [val] : [];
}

function findNodeInList(
  list: TreeNode[] | undefined,
  targetId: string,
  loadedMap: Record<string, TreeNode[]>,
): TreeNode | undefined {
  if (!list) return undefined;
  for (const n of list) {
    if (n.id === targetId) return n;
    const nested =
      findNodeInList(n.children, targetId, loadedMap) ??
      findNodeInList(loadedMap[n.id], targetId, loadedMap);
    if (nested) return nested;
  }
  return undefined;
}

export interface TreeViewProps extends Omit<ComponentProps<'ul'>, 'defaultValue' | 'onSelect'> {
  nodes?: TreeNode[];
  /** Alias for `nodes`. */
  items?: TreeNode[];
  /** Custom label renderer in data-driven (`nodes` / `items`) mode. */
  renderLabel?: (params: TreeNodeRenderParams) => ReactNode;
  /** Custom meta renderer in data-driven (`nodes` / `items`) mode. */
  renderMeta?: (params: TreeNodeRenderParams) => ReactNode;
  multiple?: boolean;
  guides?: boolean;
  size?: DisplaySize;
  tone?: DisplayTone;
  label?: string;
  value?: string | string[];
  defaultValue?: string | string[];
  onValueChange?: (value: string | string[]) => void;
  expanded?: string[];
  defaultExpanded?: string[];
  onExpandedChange?: (expanded: string[]) => void;
  expandOnClick?: boolean;
  /** Enable virtualized flat rendering for large `nodes` trees. */
  virtual?: boolean;
  /** Viewport height when `virtual` is true (default: `360`). */
  height?: number | string;
  /** Row height in px when `virtual` is true (default: `28` for `sm`, `32` for `md`, `36` for `lg`). */
  rowHeight?: number;
  /** Async loader invoked when expanding a `lazy` / `hasChildren` node whose children haven't loaded yet. */
  loadChildren?: (node: TreeNode) => Promise<TreeNode[] | void>;
  /** Fired when a lazy node loads (or requests loading of) children. */
  onLoadChildren?: (node: TreeNode, children?: TreeNode[]) => void;
  /** Fired when `loadChildren` rejects. */
  onLoadError?: (error: unknown, node: TreeNode) => void;
  /** Fired when an item is activated via Enter or double-click. */
  onActivate?: (node: TreeNode) => void;
  /** Fired on right-click or Shift+F10 / ContextMenu key on an item. */
  onNodeContextMenu?: (
    node: TreeNode,
    event: globalThis.MouseEvent | globalThis.KeyboardEvent,
  ) => void;
}

export function TreeView({
  nodes,
  items,
  renderLabel,
  renderMeta,
  multiple = false,
  guides = true,
  size = 'md',
  tone,
  label = 'Tree',
  value,
  defaultValue,
  onValueChange,
  expanded,
  defaultExpanded = [],
  onExpandedChange,
  expandOnClick = true,
  virtual = false,
  height = 360,
  rowHeight,
  loadChildren,
  onLoadChildren,
  onLoadError,
  onActivate,
  onNodeContextMenu,
  className,
  children,
  onKeyDown,
  ...rest
}: TreeViewProps) {
  const [internalSelected, setInternalSelected] = useState<string[]>(() => toArray(defaultValue));
  const [internalExpanded, setInternalExpanded] = useState<string[]>(() => [...defaultExpanded]);
  const [focusedValue, setFocusedValue] = useState<string | undefined>(
    () => toArray(value ?? defaultValue)[0],
  );
  const [loadingSet, setLoadingSet] = useState<Set<string>>(() => new Set());
  const [loadedChildrenMap, setLoadedChildrenMap] = useState<Record<string, TreeNode[]>>({});
  const [loadErrorMap, setLoadErrorMap] = useState<Record<string, string>>({});

  const isSelectedControlled = value !== undefined;
  const isExpandedControlled = expanded !== undefined;

  const selectedSet = useMemo(
    () => new Set(isSelectedControlled ? toArray(value) : internalSelected),
    [isSelectedControlled, value, internalSelected],
  );

  const expandedSet = useMemo(
    () => new Set(isExpandedControlled ? expanded : internalExpanded),
    [isExpandedControlled, expanded, internalExpanded],
  );

  const treeRef = useRef<HTMLUListElement | null>(null);
  const virtualRef = useRef<VirtualListHandle | null>(null);
  const inFlightRef = useRef<Map<string, Promise<void>>>(new Map());
  const registeredDefaultsRef = useRef<Set<string>>(new Set());
  const nodeRegistryRef = useRef<Map<string, TreeNode>>(new Map());
  const expandedSetRef = useRef<Set<string>>(expandedSet);
  expandedSetRef.current = expandedSet;
  const loadedMapRef = useRef<Record<string, TreeNode[]>>(loadedChildrenMap);
  loadedMapRef.current = loadedChildrenMap;
  const loadErrorRef = useRef<Record<string, string>>(loadErrorMap);
  loadErrorRef.current = loadErrorMap;
  const resolvedNodes = nodes ?? items;
  const nodesRef = useRef<TreeNode[] | undefined>(resolvedNodes);
  nodesRef.current = resolvedNodes;
  const onActivateRef = useRef(onActivate);
  onActivateRef.current = onActivate;
  const onNodeContextMenuRef = useRef(onNodeContextMenu);
  onNodeContextMenuRef.current = onNodeContextMenu;

  const registerNode = useCallback((val: string, node: TreeNode) => {
    nodeRegistryRef.current.set(val, node);
  }, []);

  const unregisterNode = useCallback((val: string) => {
    nodeRegistryRef.current.delete(val);
  }, []);

  const isExpandedNow = useCallback((val: string) => expandedSetRef.current.has(val), []);

  const commitExpanded = useCallback(
    (val: string, nextOpen: boolean) => {
      const latestSet = expandedSetRef.current;
      const currentlyOpen = latestSet.has(val);
      if (nextOpen === currentlyOpen) return;

      const currentArr = Array.from(latestSet);
      const next = nextOpen ? [...currentArr, val] : currentArr.filter((v) => v !== val);
      expandedSetRef.current = new Set(next);
      if (!isExpandedControlled) {
        setInternalExpanded((prev) => {
          const has = prev.includes(val);
          if (nextOpen === has) return prev;
          return nextOpen ? [...prev, val] : prev.filter((v) => v !== val);
        });
      }
      onExpandedChange?.(next);
    },
    [isExpandedControlled, onExpandedChange],
  );

  const setLoadingState = useCallback((val: string, active: boolean) => {
    setLoadingSet((prev) => {
      const has = prev.has(val);
      if (active === has) return prev;
      const next = new Set(prev);
      if (active) next.add(val);
      else next.delete(val);
      return next;
    });
  }, []);

  const setLoadError = useCallback((val: string, message?: string) => {
    setLoadErrorMap((prev) => {
      if (!message) {
        if (!(val in prev)) return prev;
        const next = { ...prev };
        delete next[val];
        loadErrorRef.current = next;
        return next;
      }
      const next = { ...prev, [val]: message };
      loadErrorRef.current = next;
      return next;
    });
  }, []);

  const resolveNodeByValue = useCallback(
    (val: string, explicitNode?: TreeNode, itemEl?: HTMLElement | null): TreeNode | undefined => {
      const found =
        explicitNode ??
        findNodeInList(nodesRef.current, val, loadedMapRef.current) ??
        nodeRegistryRef.current.get(val);
      if (found) return found;
      if (itemEl?.hasAttribute('data-lazy')) {
        const labelText = itemEl.querySelector('.j-tree__label')?.textContent?.trim() ?? val;
        return { id: val, label: labelText, lazy: true };
      }
      if (itemEl) {
        const labelText = itemEl.querySelector('.j-tree__label')?.textContent?.trim() ?? val;
        return { id: val, label: labelText };
      }
      return undefined;
    },
    [],
  );

  const activateNode = useCallback(
    (val: string, explicitNode?: TreeNode, itemEl?: HTMLElement | null) => {
      const target = resolveNodeByValue(val, explicitNode, itemEl) ?? { id: val, label: val };
      if (target.disabled) return;
      onActivateRef.current?.(target);
    },
    [resolveNodeByValue],
  );

  const contextMenuNode = useCallback(
    (
      val: string,
      event: globalThis.MouseEvent | globalThis.KeyboardEvent,
      explicitNode?: TreeNode,
      itemEl?: HTMLElement | null,
    ) => {
      const target = resolveNodeByValue(val, explicitNode, itemEl) ?? { id: val, label: val };
      if (target.disabled) return;
      onNodeContextMenuRef.current?.(target, event);
    },
    [resolveNodeByValue],
  );

  const runLazyLoad = useCallback(
    (val: string, targetNode: TreeNode): Promise<void> | void => {
      if (!loadChildren) {
        onLoadChildren?.(targetNode);
        commitExpanded(val, true);
        return;
      }
      setLoadError(val, undefined);
      setLoadingState(val, true);
      commitExpanded(val, true);
      const task = Promise.resolve()
        .then(() => loadChildren(targetNode))
        .then(
          (result) => {
            inFlightRef.current.delete(val);
            setLoadingState(val, false);
            setLoadError(val, undefined);
            if (Array.isArray(result)) {
              loadedMapRef.current = { ...loadedMapRef.current, [val]: result };
              setLoadedChildrenMap((prev) => ({ ...prev, [val]: result }));
              commitExpanded(val, true);
              onLoadChildren?.(targetNode, result);
            } else {
              commitExpanded(val, true);
              onLoadChildren?.(targetNode);
            }
          },
          (err) => {
            inFlightRef.current.delete(val);
            setLoadingState(val, false);
            setLoadError(val, formatLoadError(err));
            commitExpanded(val, true);
            onLoadError?.(err, targetNode);
          },
        );
      inFlightRef.current.set(val, task);
      return task;
    },
    [commitExpanded, loadChildren, onLoadChildren, onLoadError, setLoadError, setLoadingState],
  );

  const retryLoad = useCallback(
    (val: string, explicitNode?: TreeNode): void | Promise<void> => {
      if (inFlightRef.current.has(val)) return inFlightRef.current.get(val);
      const resolved = resolveNodeByValue(val, explicitNode);
      if (!resolved) return;
      setLoadError(val, undefined);
      if (val in loadedMapRef.current) {
        const next = { ...loadedMapRef.current };
        delete next[val];
        loadedMapRef.current = next;
        setLoadedChildrenMap(next);
      }
      return runLazyLoad(val, resolved);
    },
    [resolveNodeByValue, runLazyLoad, setLoadError],
  );

  const toggleExpand = useCallback(
    (
      val: string,
      force?: boolean,
      explicitNode?: TreeNode,
      itemEl?: HTMLElement | null,
    ): void | Promise<void> => {
      const existingTask = inFlightRef.current.get(val);
      if (existingTask) return existingTask;

      const currentlyOpen = expandedSetRef.current.has(val);
      const nextOpen = force !== undefined ? force : !currentlyOpen;
      if (!nextOpen) {
        commitExpanded(val, false);
        return;
      }

      const resolvedNode = resolveNodeByValue(val, explicitNode, itemEl);
      const isLazy = Boolean(resolvedNode?.lazy || resolvedNode?.hasChildren);
      const hasStaticChildren = Boolean(
        resolvedNode?.children && resolvedNode.children.length > 0,
      );
      const hasCachedChildren = Object.prototype.hasOwnProperty.call(loadedMapRef.current, val);

      if (isLazy && !hasStaticChildren && !hasCachedChildren && resolvedNode) {
        return runLazyLoad(val, resolvedNode);
      }

      commitExpanded(val, true);
    },
    [commitExpanded, resolveNodeByValue, runLazyLoad],
  );

  const getLoadedChildren = useCallback(
    (val: string) => loadedChildrenMap[val],
    [loadedChildrenMap],
  );

  const getLoadError = useCallback((val: string) => loadErrorMap[val], [loadErrorMap]);

  const ctx = useMemo<TreeViewContextValue>(() => {
    const select = (val: string) => {
      const current = Array.from(selectedSet);
      if (multiple) {
        const next = selectedSet.has(val)
          ? current.filter((v) => v !== val)
          : [...current, val];
        if (!isSelectedControlled) setInternalSelected(next);
        onValueChange?.(next);
      } else {
        if (!isSelectedControlled) setInternalSelected([val]);
        onValueChange?.(val);
      }
      setFocusedValue(val);
    };

    return {
      selectedSet,
      expandedSet,
      loadingSet,
      focusedValue,
      expandOnClick,
      hasLazyLoader: Boolean(loadChildren),
      getLoadError,
      retryLoad,
      getLoadedChildren,
      isExpandedNow,
      registerNode,
      unregisterNode,
      select,
      activate: (val: string, node?: TreeNode) => activateNode(val, node),
      contextMenu: (val, ev, node) => contextMenuNode(val, ev, node),
      toggleExpand,
      registerDefaultExpanded: (val: string) => {
        if (registeredDefaultsRef.current.has(val)) return;
        registeredDefaultsRef.current.add(val);
        if (isExpandedControlled) return;
        expandedSetRef.current = new Set([...expandedSetRef.current, val]);
        setInternalExpanded((prev) => (prev.includes(val) ? prev : [...prev, val]));
      },
      setFocused: setFocusedValue,
      ensureInitialFocus: (val: string) => {
        setFocusedValue((prev) => (prev === undefined ? val : prev));
      },
      renderLabel,
      renderMeta,
    };
  }, [
    selectedSet,
    expandedSet,
    loadingSet,
    focusedValue,
    expandOnClick,
    loadChildren,
    getLoadError,
    retryLoad,
    getLoadedChildren,
    isExpandedNow,
    registerNode,
    unregisterNode,
    activateNode,
    contextMenuNode,
    toggleExpand,
    multiple,
    isSelectedControlled,
    isExpandedControlled,
    onValueChange,
    renderLabel,
    renderMeta,
  ]);

  const isVirtualMode = Boolean(virtual && resolvedNodes && resolvedNodes.length > 0);
  const effectiveVirtualRowHeight =
    rowHeight != null && rowHeight > 0
      ? rowHeight
      : size === 'sm'
        ? 28
        : size === 'lg'
          ? 36
          : 32;

  const nodeHasBranch = useCallback(
    (n: TreeNode): boolean => {
      const staticCh = n.children;
      const loaded = loadedChildrenMap[n.id];
      const effective = staticCh && staticCh.length > 0 ? staticCh : loaded;
      const isLazy = Boolean(n.lazy || n.hasChildren);
      const loadedEmpty =
        loaded !== undefined && loaded.length === 0 && (!staticCh || staticCh.length === 0);
      return Boolean(
        (effective && effective.length > 0) ||
          loadErrorMap[n.id] ||
          (isLazy && !loadedEmpty),
      );
    },
    [loadedChildrenMap, loadErrorMap],
  );

  const flatRows = useMemo<FlatTreeRow[]>(() => {
    if (!isVirtualMode || !resolvedNodes) return [];
    const out: FlatTreeRow[] = [];
    const walk = (list: TreeNode[], depth: number, parentId?: string) => {
      const setSize = list.length;
      for (let i = 0; i < setSize; i += 1) {
        const n = list[i];
        out.push({
          kind: 'node',
          key: n.id,
          node: n,
          depth,
          posInSet: i + 1,
          setSize,
          parentId,
        });
        if (expandedSet.has(n.id)) {
          const err = loadErrorMap[n.id];
          if (err) {
            out.push({
              kind: 'error',
              key: `${n.id}::__error`,
              node: n,
              error: err,
              depth: depth + 1,
              parentId: n.id,
            });
          } else {
            const ch = n.children && n.children.length > 0 ? n.children : loadedChildrenMap[n.id];
            if (ch && ch.length > 0) {
              walk(ch, depth + 1, n.id);
            }
          }
        }
      }
    };
    walk(resolvedNodes, 0, undefined);
    return out;
  }, [isVirtualMode, resolvedNodes, expandedSet, loadErrorMap, loadedChildrenMap]);

  useEffect(() => {
    if (!isVirtualMode || flatRows.length === 0) return;
    if (focusedValue === undefined) {
      const first = flatRows.find(
        (r): r is FlatTreeNodeRow => r.kind === 'node' && !r.node.disabled,
      );
      if (first) setFocusedValue(first.node.id);
    }
    if (loadChildren) {
      for (const r of flatRows) {
        if (r.kind !== 'node') continue;
        const n = r.node;
        const isLazy = Boolean(n.lazy || n.hasChildren);
        const hasStatic = Boolean(n.children && n.children.length > 0);
        const hasCached = Object.prototype.hasOwnProperty.call(loadedMapRef.current, n.id);
        if (
          isLazy &&
          !hasStatic &&
          !hasCached &&
          !loadErrorRef.current[n.id] &&
          expandedSet.has(n.id) &&
          !inFlightRef.current.has(n.id)
        ) {
          void runLazyLoad(n.id, n);
        }
      }
    }
  }, [isVirtualMode, flatRows, focusedValue, loadChildren, expandedSet, runLazyLoad]);

  const focusVirtualItem = (nodeId: string, rowIdx: number) => {
    setFocusedValue(nodeId);
    virtualRef.current?.scrollToIndex(rowIdx, 'auto');
    requestAnimationFrame(() => {
      const vp = virtualRef.current?.element;
      if (!vp) return;
      const escaped =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(nodeId)
          : nodeId.replace(/["\\]/g, '\\$&');
      vp.querySelector<HTMLElement>(`.j-tree__item[data-value="${escaped}"]`)?.focus({
        preventScroll: true,
      });
    });
  };

  const handleVirtualKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) return;
    const enabledIndices: number[] = [];
    for (let i = 0; i < flatRows.length; i += 1) {
      const r = flatRows[i];
      if (r.kind === 'node' && !r.node.disabled) enabledIndices.push(i);
    }
    if (enabledIndices.length === 0) return;

    const curRowIdx = flatRows.findIndex(
      (r) => r.kind === 'node' && r.node.id === focusedValue,
    );
    const activePos = enabledIndices.indexOf(curRowIdx);
    const curRow =
      curRowIdx >= 0
        ? (flatRows[curRowIdx] as FlatTreeNodeRow)
        : (flatRows[enabledIndices[0]] as FlatTreeNodeRow);

    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      event.preventDefault();
      contextMenuNode(curRow.node.id, event.nativeEvent, curRow.node);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIdx =
        enabledIndices[Math.min(enabledIndices.length - 1, Math.max(0, activePos) + 1)];
      focusVirtualItem((flatRows[nextIdx] as FlatTreeNodeRow).node.id, nextIdx);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevIdx = enabledIndices[Math.max(0, (activePos >= 0 ? activePos : 0) - 1)];
      focusVirtualItem((flatRows[prevIdx] as FlatTreeNodeRow).node.id, prevIdx);
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      const firstIdx = enabledIndices[0];
      focusVirtualItem((flatRows[firstIdx] as FlatTreeNodeRow).node.id, firstIdx);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      const lastIdx = enabledIndices[enabledIndices.length - 1];
      focusVirtualItem((flatRows[lastIdx] as FlatTreeNodeRow).node.id, lastIdx);
      return;
    }
    if (event.key === 'ArrowRight') {
      if (nodeHasBranch(curRow.node)) {
        if (!expandedSet.has(curRow.node.id)) {
          event.preventDefault();
          void ctx.toggleExpand(curRow.node.id, true, curRow.node);
        } else {
          const childIdx = flatRows.findIndex(
            (r, idx) =>
              idx > curRowIdx &&
              r.kind === 'node' &&
              r.parentId === curRow.node.id &&
              !r.node.disabled,
          );
          if (childIdx >= 0) {
            event.preventDefault();
            focusVirtualItem((flatRows[childIdx] as FlatTreeNodeRow).node.id, childIdx);
          }
        }
      }
      return;
    }
    if (event.key === 'ArrowLeft') {
      if (expandedSet.has(curRow.node.id) && nodeHasBranch(curRow.node)) {
        event.preventDefault();
        void ctx.toggleExpand(curRow.node.id, false, curRow.node);
      } else if (curRow.parentId) {
        const parentIdx = flatRows.findIndex(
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
      if (event.key === 'Enter' && expandOnClick && nodeHasBranch(curRow.node)) {
        void ctx.toggleExpand(curRow.node.id, undefined, curRow.node);
      }
      ctx.select(curRow.node.id);
      if (event.key === 'Enter') {
        activateNode(curRow.node.id, curRow.node);
      }
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || !treeRef.current) return;
    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      const targetItem = (event.target as Element | null)?.closest?.(
        '[role="treeitem"]',
      ) as HTMLElement | null;
      const val = targetItem?.dataset.value ?? focusedValue;
      if (val) {
        event.preventDefault();
        contextMenuNode(val, event.nativeEvent, undefined, targetItem);
      }
      return;
    }
    const res = treeKeydown(treeRef.current, event.nativeEvent);
    if (!res) return;
    const errorOwner = res.item.dataset.errorFor;
    if (errorOwner && res.action === 'select') {
      void retryLoad(errorOwner);
      return;
    }
    const val = res.item.dataset.value;
    if (!val) return;
    if (res.action === 'focus') {
      setFocusedValue(val);
    } else if (res.action === 'expand') {
      void ctx.toggleExpand(val, true, undefined, res.item);
    } else if (res.action === 'collapse') {
      void ctx.toggleExpand(val, false, undefined, res.item);
    } else if (res.action === 'select') {
      if (event.key === 'Enter' && expandOnClick && res.item.hasAttribute('aria-expanded')) {
        void ctx.toggleExpand(val, undefined, undefined, res.item);
      }
      ctx.select(val);
      if (event.key === 'Enter') {
        activateNode(val, undefined, res.item);
      }
    }
  };

  if (isVirtualMode) {
    return (
      <TreeViewContext value={ctx}>
        <VirtualList<FlatTreeRow>
          ref={virtualRef}
          role="tree"
          ariaLabel={label}
          aria-multiselectable={multiple ? 'true' : undefined}
          className={className ? `j-tree ${className}` : 'j-tree'}
          data-virtual=""
          data-guides={guides ? '' : undefined}
          data-size={attr(size, 'md')}
          data-tone={tone}
          items={flatRows}
          itemHeight={effectiveVirtualRowHeight}
          height={height}
          keyField={(r) => r.key}
          onKeyDown={handleVirtualKeyDown}
          renderItem={(row) => {
            const indentStyle = {
              paddingInlineStart: `calc(var(--_px) + ${row.depth} * var(--_indent))`,
            };
            if (row.kind === 'error') {
              return (
                <div
                  className="j-tree__error"
                  role="treeitem"
                  tabIndex={-1}
                  data-error-for={row.node.id}
                  aria-level={row.depth + 1}
                  style={indentStyle}
                >
                  <span className="j-tree__error-text">{row.error}</span>
                  <button
                    type="button"
                    className="j-tree__retry"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      void retryLoad(row.node.id, row.node);
                    }}
                  >
                    Retry
                  </button>
                </div>
              );
            }
            const n = row.node;
            const hasBr = nodeHasBranch(n);
            const isLoadingRow = Boolean(n.loading || loadingSet.has(n.id));
            const isExp = expandedSet.has(n.id);
            const isSel = selectedSet.has(n.id);
            const resolvedIcon =
              n.icon ?? (hasBr || n.lazy || n.hasChildren ? 'folder' : 'file');
            const iconNode = renderTreeNodeIcon(resolvedIcon);

            const tooltipText = n.tooltip ?? n.title;
            const renderParams: TreeNodeRenderParams = {
              node: n,
              depth: row.depth,
              expanded: isExp,
              selected: isSel,
            };
            const labelContent = renderLabel ? renderLabel(renderParams) : n.label;
            const metaContent = renderMeta ? renderMeta(renderParams) : n.meta;

            return (
              <div
                className="j-tree__item"
                role="treeitem"
                title={tooltipText || undefined}
                data-value={n.id}
                data-lazy={n.lazy || n.hasChildren ? '' : undefined}
                aria-level={row.depth + 1}
                aria-posinset={row.posInSet}
                aria-setsize={row.setSize}
                aria-expanded={hasBr ? (isExp ? 'true' : 'false') : undefined}
                aria-busy={isLoadingRow ? 'true' : undefined}
                aria-selected={isSel ? 'true' : 'false'}
                aria-disabled={n.disabled ? 'true' : undefined}
                tabIndex={n.disabled ? -1 : focusedValue === n.id ? 0 : -1}
                style={indentStyle}
                onClick={() => {
                  if (n.disabled) return;
                  setFocusedValue(n.id);
                  if (hasBr && expandOnClick && !isLoadingRow) {
                    void ctx.toggleExpand(n.id, undefined, n);
                  }
                  ctx.select(n.id);
                }}
                onDoubleClick={(ev) => {
                  if (n.disabled) return;
                  const target = ev.target as HTMLElement | null;
                  if (target?.closest('.j-tree__toggle, .j-tree__retry')) return;
                  activateNode(n.id, n);
                }}
                onContextMenu={(ev) => {
                  if (n.disabled) return;
                  setFocusedValue(n.id);
                  contextMenuNode(n.id, ev.nativeEvent, n);
                }}
                onFocus={() => !n.disabled && setFocusedValue(n.id)}
              >
                {hasBr || isLoadingRow ? (
                  <button
                    type="button"
                    className="j-tree__chevron j-tree__toggle"
                    data-loading={isLoadingRow ? '' : undefined}
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      if (n.disabled || !hasBr || isLoadingRow) return;
                      setFocusedValue(n.id);
                      void ctx.toggleExpand(n.id, undefined, n);
                    }}
                  >
                    {isLoadingRow ? (
                      <span className="j-tree__spinner" aria-hidden="true" />
                    ) : (
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M6.25 4.25 10 8l-3.75 3.75" />
                      </svg>
                    )}
                  </button>
                ) : (
                  <span className="j-tree__spacer" aria-hidden="true" />
                )}

                {iconNode != null && (
                  <span className="j-tree__icon" aria-hidden="true">
                    {iconNode}
                  </span>
                )}

                <span className="j-tree__label">{labelContent}</span>
                {metaContent != null && <span className="j-tree__meta">{metaContent}</span>}
              </div>
            );
          }}
        />
      </TreeViewContext>
    );
  }

  return (
    <TreeViewContext value={ctx}>
      <ul
        ref={treeRef}
        role="tree"
        aria-label={label}
        aria-multiselectable={multiple ? 'true' : undefined}
        {...rest}
        data-j-managed=""
        className={className ? `j-tree ${className}` : 'j-tree'}
        data-guides={guides ? '' : undefined}
        data-size={attr(size, 'md')}
        data-tone={tone}
        onKeyDown={handleKeyDown}
      >
        {resolvedNodes && resolvedNodes.length > 0
          ? resolvedNodes.map((node) => <TreeItem key={node.id} node={node} depth={0} />)
          : children}
      </ul>
    </TreeViewContext>
  );
}

export interface TreeItemProps extends Omit<ComponentProps<'li'>, 'children'> {
  value?: string;
  label?: ReactNode;
  icon?: 'folder' | 'file' | 'none' | string | ReactNode;
  meta?: ReactNode;
  tooltip?: string;
  title?: string;
  depth?: number;
  disabled?: boolean;
  defaultExpanded?: boolean;
  lazy?: boolean;
  hasChildren?: boolean;
  loading?: boolean;
  node?: TreeNode;
  children?: ReactNode;
}

export function TreeItem({
  value,
  label,
  icon,
  meta,
  tooltip,
  title,
  depth = 0,
  disabled = false,
  defaultExpanded = false,
  lazy = false,
  hasChildren: hasChildrenProp = false,
  loading = false,
  node,
  className,
  children,
  ...rest
}: TreeItemProps) {
  const autoId = useId();
  const groupId = `${autoId}-group`;
  const tree = useContext(TreeViewContext);

  const itemKey = node?.id ?? value ?? autoId;
  const itemLabel = node?.label ?? label;
  const itemMeta = node?.meta ?? meta;
  const itemDisabled = Boolean(node?.disabled ?? disabled);

  const isLazy = Boolean(node?.lazy || node?.hasChildren || lazy || hasChildrenProp);
  const staticChildren = node?.children;
  const loadedChildren = tree?.getLoadedChildren(itemKey);
  const effectiveChildren =
    staticChildren && staticChildren.length > 0 ? staticChildren : loadedChildren;
  const hasLoadedEmpty =
    loadedChildren !== undefined &&
    loadedChildren.length === 0 &&
    (!staticChildren || staticChildren.length === 0);
  const hasSlotChildren = children != null;
  const hasBranch = Boolean(
    (effectiveChildren && effectiveChildren.length > 0) ||
      hasSlotChildren ||
      (isLazy && !hasLoadedEmpty),
  );
  const loadError = tree?.getLoadError(itemKey);
  const hasRenderedChildren = Boolean(
    (effectiveChildren && effectiveChildren.length > 0) || hasSlotChildren || loadError,
  );
  const isLoading = Boolean(node?.loading || loading || tree?.loadingSet.has(itemKey));

  const effectiveNode = useMemo<TreeNode>(
    () =>
      node ?? {
        id: itemKey,
        label: itemLabel,
        icon,
        meta,
        disabled: itemDisabled,
        lazy: isLazy,
        hasChildren: hasChildrenProp,
        loading,
      },
    [node, itemKey, itemLabel, icon, meta, itemDisabled, isLazy, hasChildrenProp, loading],
  );

  const resolvedIcon =
    node?.icon ?? icon ?? (hasBranch || isLazy ? 'folder' : 'file');

  const registerNode = tree?.registerNode;
  const unregisterNode = tree?.unregisterNode;

  useEffect(() => {
    if (!registerNode || !unregisterNode) return;
    registerNode(itemKey, effectiveNode);
    return () => {
      unregisterNode(itemKey);
    };
  }, [registerNode, unregisterNode, itemKey, effectiveNode]);

  const didRegisterRef = useRef(false);

  useEffect(() => {
    if (didRegisterRef.current) return;
    didRegisterRef.current = true;
    if (defaultExpanded && tree) tree.registerDefaultExpanded(itemKey);
    if (!itemDisabled && tree) tree.ensureInitialFocus(itemKey);
    if (
      tree &&
      tree.hasLazyLoader &&
      isLazy &&
      (!staticChildren || staticChildren.length === 0) &&
      loadedChildren === undefined &&
      tree.isExpandedNow(itemKey)
    ) {
      void tree.toggleExpand(itemKey, true, effectiveNode);
    }
  }, [
    defaultExpanded,
    itemDisabled,
    tree,
    itemKey,
    isLazy,
    staticChildren,
    loadedChildren,
    effectiveNode,
  ]);

  const [localExpanded, setLocalExpanded] = useState(defaultExpanded);
  const [localSelected, setLocalSelected] = useState(false);

  const isExpanded = tree ? tree.expandedSet.has(itemKey) : localExpanded;
  const isSelected = tree ? tree.selectedSet.has(itemKey) : localSelected;
  const tabIndex = itemDisabled
    ? -1
    : !tree
      ? 0
      : tree.focusedValue === itemKey
        ? 0
        : -1;

  const handleChevronClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (itemDisabled || !hasBranch || isLoading) return;
    if (tree) {
      tree.setFocused(itemKey);
      void tree.toggleExpand(itemKey, undefined, effectiveNode);
    } else {
      setLocalExpanded((prev) => !prev);
    }
  };

  const handleRowClick = () => {
    if (itemDisabled) return;
    if (tree) {
      tree.setFocused(itemKey);
      if (hasBranch && tree.expandOnClick && !isLoading) {
        void tree.toggleExpand(itemKey, undefined, effectiveNode);
      }
      tree.select(itemKey);
    } else {
      if (hasBranch) setLocalExpanded((prev) => !prev);
      setLocalSelected((prev) => !prev);
    }
  };

  const handleRowDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (itemDisabled) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('.j-tree__toggle, .j-tree__retry')) return;
    tree?.activate(itemKey, effectiveNode);
  };

  const handleRowContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    if (itemDisabled) return;
    tree?.setFocused(itemKey);
    tree?.contextMenu(itemKey, event.nativeEvent, effectiveNode);
  };

  const iconContent = renderTreeNodeIcon(resolvedIcon);
  const itemTooltip = node?.tooltip ?? node?.title ?? tooltip ?? title;
  const renderParams: TreeNodeRenderParams = {
    node: effectiveNode,
    depth,
    expanded: isExpanded,
    selected: isSelected,
  };
  const renderedLabel =
    node && tree?.renderLabel ? tree.renderLabel(renderParams) : itemLabel;
  const renderedMeta =
    node && tree?.renderMeta ? tree.renderMeta(renderParams) : itemMeta;

  return (
    <li
      {...rest}
      role="none"
      className={className ? `j-tree__node ${className}` : 'j-tree__node'}
    >
      <div
        className="j-tree__item"
        role="treeitem"
        title={itemTooltip || undefined}
        data-value={itemKey}
        data-lazy={isLazy ? '' : undefined}
        data-loaded-empty={hasLoadedEmpty ? '' : undefined}
        aria-expanded={hasBranch ? (isExpanded ? 'true' : 'false') : undefined}
        aria-busy={isLoading ? 'true' : undefined}
        aria-owns={hasRenderedChildren ? groupId : undefined}
        aria-selected={isSelected ? 'true' : 'false'}
        aria-disabled={itemDisabled ? 'true' : undefined}
        tabIndex={tabIndex}
        onClick={handleRowClick}
        onDoubleClick={handleRowDoubleClick}
        onContextMenu={handleRowContextMenu}
        onFocus={() => !itemDisabled && tree?.setFocused(itemKey)}
      >
        {hasBranch || isLoading ? (
          <button
            type="button"
            className="j-tree__chevron j-tree__toggle"
            data-loading={isLoading ? '' : undefined}
            tabIndex={-1}
            aria-hidden="true"
            onClick={handleChevronClick}
          >
            {isLoading ? (
              <span className="j-tree__spinner" aria-hidden="true" />
            ) : (
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6.25 4.25 10 8l-3.75 3.75" />
              </svg>
            )}
          </button>
        ) : (
          <span className="j-tree__spacer" aria-hidden="true" />
        )}

        {iconContent != null && (
          <span className="j-tree__icon" aria-hidden="true">
            {iconContent}
          </span>
        )}

        <span className="j-tree__label">{renderedLabel}</span>

        {renderedMeta != null && <span className="j-tree__meta">{renderedMeta}</span>}
      </div>

      {hasRenderedChildren && (
        <div className="j-tree__branch" role="none">
          <ul id={groupId} className="j-tree__group" role="group">
            {loadError ? (
              <li
                className="j-tree__error"
                role="treeitem"
                tabIndex={-1}
                data-error-for={itemKey}
              >
                <span className="j-tree__error-text">{loadError}</span>
                <button
                  type="button"
                  className="j-tree__retry"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    void tree?.retryLoad(itemKey, effectiveNode);
                  }}
                >
                  Retry
                </button>
              </li>
            ) : effectiveChildren && effectiveChildren.length > 0 ? (
              effectiveChildren.map((child) => (
                <TreeItem key={child.id} node={child} depth={depth + 1} />
              ))
            ) : (
              children
            )}
          </ul>
        </div>
      )}
    </li>
  );
}

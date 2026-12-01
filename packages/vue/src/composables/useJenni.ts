import {
  inject,
  provide,
  type Component,
  type ComponentInternalInstance,
  type InjectionKey,
  type VNode,
} from 'vue';
import {
  provideIcons,
  type IconRegistrySource,
} from '../display/icon-context';

export interface JenniConfig {
  /** Default teleport target for overlays (`'body'`, CSS selector, `HTMLElement`, `true`, or `false` to disable). */
  teleport?: boolean | string | HTMLElement;
  /** Subtree icon map or `(name) => IconDefinition` resolver (including `{ class: 'mdi mdi-...' }`). */
  icon?: IconRegistrySource<Component>;
}

export const JenniConfigKey: InjectionKey<JenniConfig> = Symbol.for(
  'jenni:config',
) as InjectionKey<JenniConfig>;

/**
 * Provide unified subtree configuration (`teleport` defaults and `icon` registry/resolver).
 * Nested calls merge with parent configuration and chain icon resolvers automatically.
 */
export function provideJenni(config: JenniConfig): JenniConfig {
  const parent = inject(JenniConfigKey, undefined);
  const merged: JenniConfig = parent
    ? {
        teleport: config.teleport !== undefined ? config.teleport : parent.teleport,
        icon: config.icon !== undefined ? config.icon : parent.icon,
      }
    : { ...config };
  provide(JenniConfigKey, merged);
  if (config.icon !== undefined) {
    provideIcons(config.icon);
  }
  return merged;
}

/**
 * Read the active subtree `JenniConfig`, if provided via `provideJenni`.
 */
export function useJenniConfig(): JenniConfig | undefined {
  return inject(JenniConfigKey, undefined);
}

/**
 * Resolve an overlay's effective `<Teleport :to>` target (`string | HTMLElement`) or `false` when disabled / SSR.
 */
export function resolveTeleportTarget(
  propTeleport: boolean | string | HTMLElement | undefined,
  defaultTarget: string | false,
  config?: JenniConfig,
): string | HTMLElement | false {
  if (typeof document === 'undefined') return false;
  const raw =
    propTeleport !== undefined
      ? propTeleport
      : config?.teleport !== undefined
        ? config.teleport
        : defaultTarget;
  if (raw === false || !raw) return false;
  if (raw === true) {
    return typeof defaultTarget === 'string' && defaultTarget ? defaultTarget : 'body';
  }
  if (typeof raw === 'string') return raw;
  if (typeof HTMLElement !== 'undefined' && raw instanceof HTMLElement) return raw;
  return 'body';
}

function findFirstVNodeElement(vnode: VNode | null | undefined): HTMLElement | null {
  if (!vnode) return null;
  if (typeof HTMLElement !== 'undefined' && vnode.el instanceof HTMLElement) {
    return vnode.el;
  }
  if (vnode.component?.subTree) {
    const sub = findFirstVNodeElement(vnode.component.subTree);
    if (sub) return sub;
  }
  if (Array.isArray(vnode.children)) {
    for (const child of vnode.children) {
      if (child && typeof child === 'object' && !Array.isArray(child) && 'type' in child) {
        const found = findFirstVNodeElement(child as VNode);
        if (found) return found;
      }
    }
  }
  return null;
}

/**
 * Resolve the rendered `#trigger` slot `HTMLElement` even when the floating panel
 * is teleported out of place into `<body>`.
 */
export function resolveVueTriggerElement(
  instance: ComponentInternalInstance | null,
  panelEl: HTMLElement | null,
  teleportDisabled: boolean,
): HTMLElement | null {
  if (teleportDisabled && panelEl?.previousElementSibling instanceof HTMLElement) {
    return panelEl.previousElementSibling;
  }
  const subTree = instance?.subTree;
  if (subTree && Array.isArray(subTree.children)) {
    const teleportVNode = subTree.children[1] as VNode | undefined;
    let prev: Node | null = (teleportVNode?.el as Node | null)?.previousSibling ?? null;
    while (prev && prev.nodeType !== 1) {
      prev = prev.previousSibling;
    }
    if (typeof HTMLElement !== 'undefined' && prev instanceof HTMLElement) {
      return prev;
    }
    const slotVNode = subTree.children[0] as VNode | undefined;
    const fromSlot = findFirstVNodeElement(slotVNode);
    if (fromSlot) return fromSlot;
  }
  return panelEl?.previousElementSibling instanceof HTMLElement
    ? panelEl.previousElementSibling
    : null;
}

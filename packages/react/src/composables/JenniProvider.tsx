import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { IconProvider, type ReactIconRegistrySource } from '../display/Icon';

export interface JenniConfig {
  /** Default portal target for overlays (`'body'`, CSS selector, `HTMLElement`, `true`, or `false` to disable). */
  teleport?: boolean | string | HTMLElement;
  /** Subtree icon map or `(name) => IconDefinition` resolver (including `{ class: 'mdi mdi-...' }`). */
  icon?: ReactIconRegistrySource;
}

export interface JenniProviderProps extends JenniConfig {
  children?: ReactNode;
}

const JenniConfigContext = createContext<JenniConfig | undefined>(undefined);

/**
 * Unified React provider for subtree configuration (`teleport` defaults and `icon` registry/resolver).
 * Nested providers merge cleanly with parent settings and chain `<IconProvider>` scopes when `icon` is passed.
 */
export function JenniProvider({ teleport, icon, children }: JenniProviderProps) {
  const parent = useContext(JenniConfigContext);
  const merged = useMemo<JenniConfig>(
    () => ({
      teleport: teleport !== undefined ? teleport : parent?.teleport,
      icon: icon !== undefined ? icon : parent?.icon,
    }),
    [teleport, icon, parent],
  );

  const inner = icon !== undefined ? <IconProvider icons={icon}>{children}</IconProvider> : children;
  return <JenniConfigContext value={merged}>{inner}</JenniConfigContext>;
}

/**
 * Read the active subtree `JenniConfig`, if provided via `<JenniProvider>`.
 */
export function useJenniConfig(): JenniConfig | undefined {
  return useContext(JenniConfigContext);
}

/**
 * Resolve an overlay's effective DOM portal target (`HTMLElement`), `false` when disabled,
 * or `null` during SSR when `document` is unavailable.
 */
export function resolveTeleportTarget(
  propTeleport: boolean | string | HTMLElement | undefined,
  defaultTarget: string | false,
  config?: JenniConfig,
): HTMLElement | false | null {
  const raw =
    propTeleport !== undefined
      ? propTeleport
      : config?.teleport !== undefined
        ? config.teleport
        : defaultTarget;
  if (raw === false || !raw) return false;
  if (typeof document === 'undefined') return null;
  if (typeof HTMLElement !== 'undefined' && raw instanceof HTMLElement) return raw;
  if (typeof raw === 'string') {
    const sel = raw === 'body' ? document.body : (document.querySelector(raw) as HTMLElement | null);
    return sel ?? document.body;
  }
  if (raw === true && typeof defaultTarget === 'string' && defaultTarget && defaultTarget !== 'body') {
    return (document.querySelector(defaultTarget) as HTMLElement | null) ?? document.body;
  }
  return document.body;
}

/**
 * Client-safe portal resolution hook for React overlays (SSR-safe hydration).
 */
export function useTeleportPortal(
  propTeleport: boolean | string | HTMLElement | undefined,
  defaultTarget: string | false,
  portalAlias?: boolean | HTMLElement,
): { shouldPortal: boolean; portalTarget: HTMLElement | null; mounted: boolean } {
  const config = useJenniConfig();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const effectiveProp = propTeleport !== undefined ? propTeleport : portalAlias;
  const raw =
    effectiveProp !== undefined
      ? effectiveProp
      : config?.teleport !== undefined
        ? config.teleport
        : defaultTarget;

  const shouldPortal = Boolean(raw);
  const portalTarget =
    shouldPortal && mounted
      ? (resolveTeleportTarget(effectiveProp, defaultTarget, config) || null)
      : null;

  return { shouldPortal, portalTarget, mounted };
}

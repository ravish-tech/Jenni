// WAI-ARIA toolbar roving-tabindex behavior + optional responsive "More" overflow menu.
// Manages ArrowLeft / ArrowRight (or ArrowUp / ArrowDown when vertical), Home,
// and End across toolbar action buttons while skipping text inputs and selects
// so typing and cursor movement inside toolbar search fields work natively.

import { createMenu } from './menu.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const TEXT_CONTROL =
  'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"], [contenteditable=""]';

const ROVING_SELECTOR =
  'button, a[href], [role="button"], [role="checkbox"], [role="radio"], [role="switch"]';

/**
 * @typedef {Object} ToolbarOptions
 * @property {'horizontal' | 'vertical'} [orientation]
 * @property {boolean} [loop]
 * @property {boolean} [overflow]
 * @property {string} [moreLabel]
 */

/** @param {Element} el */
const isDisabled = (el) =>
  el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true';

/** @param {Element} el */
const isHidden = (el) => Boolean(el.closest('[hidden], [inert], [data-overflow-hidden]'));

/**
 * Collect roving-focus action controls belonging directly to `toolbar`
 * (excluding text inputs/selects and items inside nested popovers/menus).
 * @param {HTMLElement} toolbar
 * @returns {HTMLElement[]}
 */
export function getToolbarItems(toolbar) {
  return /** @type {HTMLElement[]} */ (
    [...toolbar.querySelectorAll(ROVING_SELECTOR)].filter((item) => {
      if (isDisabled(item) || isHidden(item)) return false;
      if (item.matches(TEXT_CONTROL)) return false;
      if (item.closest('[popover], [role="menu"], [role="listbox"], dialog')) return false;
      return item.closest('[role="toolbar"], .j-toolbar') === toolbar;
    })
  );
}

/**
 * Attach WAI-ARIA `role="toolbar"` roving `tabindex` and arrow-key navigation.
 * @param {HTMLElement} el
 * @param {ToolbarOptions} [options]
 * @returns {() => void} cleanup
 */
export function createToolbar(el, options = {}) {
  const loop = options.loop ?? true;
  if (!el.hasAttribute('role')) {
    el.setAttribute('role', 'toolbar');
  }

  const isVertical = () =>
    (options.orientation ?? el.dataset.orientation ?? el.getAttribute('aria-orientation')) ===
    'vertical';

  if (isVertical()) {
    el.setAttribute('aria-orientation', 'vertical');
  }

  /** @type {HTMLElement | null} */
  let activeStop = null;

  const syncTabStops = () => {
    const items = getToolbarItems(el);
    if (items.length === 0) {
      activeStop = null;
      return;
    }
    if (!activeStop || !items.includes(activeStop)) {
      activeStop = items.find((item) => item.getAttribute('tabindex') === '0') ?? items[0];
    }
    for (let i = 0; i < items.length; i += 1) {
      const targetTabIndex = items[i] === activeStop ? 0 : -1;
      if (items[i].tabIndex !== targetTabIndex) {
        items[i].tabIndex = targetTabIndex;
      }
    }
  };

  /** @param {FocusEvent} e */
  const onFocusIn = (e) => {
    const target = /** @type {Element | null} */ (e.target);
    if (!target || target.closest(TEXT_CONTROL)) return;
    const item = /** @type {HTMLElement | null} */ (target.closest(ROVING_SELECTOR));
    if (!item) return;
    const items = getToolbarItems(el);
    if (items.includes(item)) {
      activeStop = item;
      syncTabStops();
    }
  };

  /** @param {KeyboardEvent} e */
  const onKeyDown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const target = /** @type {Element | null} */ (e.target);
    if (!target) return;

    // Never hijack arrow/Home/End keys inside text inputs, textareas, or selects.
    if (target.closest(TEXT_CONTROL)) return;
    if (target.closest('[popover], [role="menu"], [role="listbox"], dialog')) return;

    const currentItem = /** @type {HTMLElement | null} */ (target.closest(ROVING_SELECTOR));
    if (!currentItem) return;

    const items = getToolbarItems(el);
    const idx = items.indexOf(currentItem);
    if (idx < 0) return;

    const vertical = isVertical();
    const rtl = !vertical && getComputedStyle(el).direction === 'rtl';
    const nextKey = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
    const prevKey = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';

    /** @type {HTMLElement | undefined} */
    let nextItem;
    if (e.key === nextKey) {
      nextItem =
        idx < items.length - 1 ? items[idx + 1] : loop ? items[0] : items[items.length - 1];
    } else if (e.key === prevKey) {
      nextItem = idx > 0 ? items[idx - 1] : loop ? items[items.length - 1] : items[0];
    } else if (e.key === 'Home') {
      nextItem = items[0];
    } else if (e.key === 'End') {
      nextItem = items[items.length - 1];
    }

    if (!nextItem) return;
    e.preventDefault();
    if (nextItem !== currentItem) {
      activeStop = nextItem;
      syncTabStops();
      nextItem.focus();
    }
  };

  syncTabStops();

  let measuring = false;
  /** @type {HTMLDivElement | null} */
  let overflowWrap = null;
  /** @type {HTMLButtonElement | null} */
  let moreBtn = null;
  /** @type {HTMLDivElement | null} */
  let moreMenu = null;
  /** @type {(() => void) | null} */
  let stopOverflowMenu = null;
  /** @type {ResizeObserver | null} */
  let ro = null;
  /** @type {number | null} */
  let overflowRaf = null;

  const isOverflowEnabled = () =>
    Boolean(options.overflow || el.hasAttribute('data-overflow')) &&
    !isVertical() &&
    !el.hasAttribute('data-wrap');

  /**
   * Collect collapsible units (groups or direct items) in visual order.
   * @returns {HTMLElement[]}
   */
  const collectUnits = () => {
    /** @type {HTMLElement[]} */
    const startAndCenter = [];
    /** @type {HTMLElement[]} */
    const endUnits = [];
    const direct = Array.from(el.children);

    for (const child of direct) {
      if (!(child instanceof HTMLElement)) continue;
      if (child === overflowWrap || child.hasAttribute('popover')) continue;
      if (child.classList.contains('j-toolbar__spacer')) continue;

      if (child.classList.contains('j-toolbar__section')) {
        const isEnd = child.dataset.section === 'end';
        for (const sub of child.children) {
          if (!(sub instanceof HTMLElement)) continue;
          if (sub.hasAttribute('popover') || sub.classList.contains('j-toolbar__spacer')) continue;
          if (isEnd) endUnits.push(sub);
          else startAndCenter.push(sub);
        }
      } else {
        startAndCenter.push(child);
      }
    }
    return [...startAndCenter, ...endUnits];
  };

  const clearOverflowMarks = () => {
    el.querySelectorAll('[data-overflow-hidden]').forEach((node) => {
      node.removeAttribute('data-overflow-hidden');
    });
  };

  const rebuildOverflowMenu = () => {
    if (!moreMenu || !overflowWrap) return;
    moreMenu.replaceChildren();
    const doc = el.ownerDocument;
    if (!doc) return;

    const hiddenRoots = Array.from(el.querySelectorAll('[data-overflow-hidden]'));
    /** @type {Set<HTMLElement>} */
    const seen = new Set();

    for (const root of hiddenRoots) {
      const candidates = root.matches(ROVING_SELECTOR)
        ? [root]
        : Array.from(root.querySelectorAll(ROVING_SELECTOR));
      for (const node of candidates) {
        if (!(node instanceof HTMLElement) || seen.has(node)) continue;
        if (node.matches(TEXT_CONTROL)) continue;
        if (node.closest('[popover], [role="menu"], [role="listbox"], dialog')) continue;
        seen.add(node);

        const itemBtn = doc.createElement('button');
        itemBtn.type = 'button';
        itemBtn.className = 'j-menu__item j-toolbar__overflow-item';
        itemBtn.setAttribute('role', 'menuitem');
        if (isDisabled(node)) {
          itemBtn.disabled = true;
          itemBtn.setAttribute('aria-disabled', 'true');
        }
        if (node.getAttribute('aria-pressed') === 'true') {
          itemBtn.setAttribute('data-active', '');
        }

        const srcSvg = node.querySelector('svg');
        if (srcSvg) {
          const clonedSvg = /** @type {SVGElement} */ (srcSvg.cloneNode(true));
          clonedSvg.setAttribute('aria-hidden', 'true');
          itemBtn.appendChild(clonedSvg);
        }

        const labelSpan = doc.createElement('span');
        labelSpan.textContent =
          node.textContent?.trim() ||
          node.getAttribute('aria-label') ||
          node.getAttribute('title') ||
          'Action';
        itemBtn.appendChild(labelSpan);

        itemBtn.addEventListener('click', () => {
          try {
            moreMenu?.hidePopover?.();
          } catch {
            // Ignore when Popover API is unavailable.
          }
          node.click();
        });

        moreMenu.appendChild(itemBtn);
      }
    }

    if (moreMenu.childElementCount === 0) {
      overflowWrap.hidden = true;
    }
  };

  const recomputeOverflow = () => {
    if (measuring) return;
    measuring = true;
    try {
      clearOverflowMarks();
      if (!isOverflowEnabled() || !overflowWrap) {
        if (overflowWrap) overflowWrap.hidden = true;
        syncTabStops();
        return;
      }

      overflowWrap.hidden = true;
      const avail = el.clientWidth;
      if (!(avail > 0)) {
        syncTabStops();
        return;
      }

      const units = collectUnits();
      if (units.length === 0) {
        syncTabStops();
        return;
      }

      const anyExceeds = units.some((u) => u.offsetLeft + u.offsetWidth > avail + 1);
      if (el.scrollWidth <= avail + 1 && !anyExceeds) {
        moreMenu?.replaceChildren();
        syncTabStops();
        return;
      }

      overflowWrap.hidden = false;
      const reserve = (overflowWrap.offsetWidth || 32) + 4;
      const maxRight = Math.max(0, avail - reserve);

      for (let i = units.length - 1; i >= 0; i -= 1) {
        const stillOverflows =
          el.scrollWidth > avail + 1 ||
          units.some(
            (u) => !u.hasAttribute('data-overflow-hidden') && u.offsetLeft + u.offsetWidth > maxRight + 1,
          );
        if (!stillOverflows) break;
        units[i].setAttribute('data-overflow-hidden', '');
      }

      // Hide dangling manual separators adjacent to hidden boundaries
      const visibleUnits = units.filter((u) => !u.hasAttribute('data-overflow-hidden'));
      for (let i = 0; i < visibleUnits.length; i += 1) {
        const u = visibleUnits[i];
        if (!u.classList.contains('j-toolbar__separator')) continue;
        if (i === 0 || i === visibleUnits.length - 1) {
          u.setAttribute('data-overflow-hidden', '');
        }
      }

      rebuildOverflowMenu();
      syncTabStops();
    } finally {
      measuring = false;
    }
  };

  if (isOverflowEnabled() && el.ownerDocument) {
    const doc = el.ownerDocument;
    if (!el.hasAttribute('data-overflow')) {
      el.setAttribute('data-overflow', '');
    }
    overflowWrap = doc.createElement('div');
    overflowWrap.className = 'j-toolbar__overflow';
    overflowWrap.setAttribute('data-toolbar-overflow', '');
    overflowWrap.hidden = true;

    const label = options.moreLabel ?? 'More actions';
    moreBtn = doc.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = 'j-button j-toolbar__more-btn';
    moreBtn.setAttribute('data-variant', 'ghost');
    moreBtn.setAttribute('data-size', 'sm');
    moreBtn.setAttribute('data-icon-only', '');
    moreBtn.setAttribute('aria-label', label);
    moreBtn.setAttribute('title', label);

    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    for (const cxPos of ['3.25', '8', '12.75']) {
      const circle = doc.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', cxPos);
      circle.setAttribute('cy', '8');
      circle.setAttribute('r', '1.25');
      svg.appendChild(circle);
    }
    moreBtn.appendChild(svg);

    moreMenu = doc.createElement('div');
    moreMenu.className = 'j-menu j-toolbar__overflow-menu';
    moreMenu.setAttribute('popover', 'auto');
    moreMenu.setAttribute('role', 'menu');
    moreMenu.setAttribute('data-align', 'end');

    overflowWrap.appendChild(moreBtn);
    overflowWrap.appendChild(moreMenu);
    el.appendChild(overflowWrap);

    stopOverflowMenu = createMenu(moreBtn, moreMenu, {
      side: 'bottom',
      align: 'end',
      loop: true,
      manageChecked: false,
    });

    recomputeOverflow();

    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        if (overflowRaf !== null && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(overflowRaf);
        }
        if (typeof requestAnimationFrame === 'function') {
          overflowRaf = requestAnimationFrame(() => {
            overflowRaf = null;
            recomputeOverflow();
          });
        } else {
          recomputeOverflow();
        }
      });
      ro.observe(el);
    }
  }

  const mo =
    typeof MutationObserver !== 'undefined'
      ? new MutationObserver((mutations) => {
          if (measuring) return;
          const external = mutations.some(
            (m) => !(overflowWrap && m.target instanceof Node && overflowWrap.contains(m.target)),
          );
          if (!external) return;
          if (overflowWrap) recomputeOverflow();
          else syncTabStops();
        })
      : null;
  mo?.observe(el, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled', 'aria-disabled', 'hidden'],
  });

  el.addEventListener('focusin', onFocusIn);
  el.addEventListener('keydown', onKeyDown);

  return () => {
    if (overflowRaf !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(overflowRaf);
      overflowRaf = null;
    }
    ro?.disconnect();
    mo?.disconnect();
    stopOverflowMenu?.();
    if (overflowWrap?.parentNode === el) {
      el.removeChild(overflowWrap);
    }
    clearOverflowMarks();
    el.removeEventListener('focusin', onFocusIn);
    el.removeEventListener('keydown', onKeyDown);
  };
}

/** @type {WeakMap<HTMLElement, () => void>} */
const bound = new WeakMap();

/**
 * Init every `.j-toolbar` inside `root`. Idempotent.
 * @param {ParentNode} [root]
 * @returns {() => void} cleanup
 */
export function initToolbars(root = document) {
  /** @type {HTMLElement[]} */
  const made = [];
  root.querySelectorAll('.j-toolbar').forEach((node) => {
    const toolbar = /** @type {HTMLElement} */ (node);
    if (bound.has(toolbar)) return;
    bound.set(toolbar, createToolbar(toolbar));
    made.push(toolbar);
  });
  return () => {
    made.forEach((toolbar) => {
      bound.get(toolbar)?.();
      bound.delete(toolbar);
    });
  };
}

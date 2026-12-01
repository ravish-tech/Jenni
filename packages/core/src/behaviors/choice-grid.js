// ChoiceGrid & RadioCard behavior — WAI-ARIA radiogroup / checkbox-group roving tabindex
// and directional arrow-key navigation (ArrowRight/ArrowDown/ArrowLeft/ArrowUp/Home/End).

const CARD_SELECTOR = '.j-radio-card, .j-choice-card, [role="radio"], [role="checkbox"]';

/**
 * @param {Element} el
 * @returns {boolean}
 */
function isCardDisabled(el) {
  return (
    el.hasAttribute('disabled') ||
    el.getAttribute('aria-disabled') === 'true' ||
    Boolean(el.closest?.('[hidden], [inert]'))
  );
}

/**
 * Collect enabled `.j-radio-card` / `.j-choice-card` elements belonging directly to `root`.
 * @param {HTMLElement} root
 * @returns {HTMLElement[]}
 */
export function getChoiceCards(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return [];
  return /** @type {HTMLElement[]} */ (
    [...root.querySelectorAll(CARD_SELECTOR)].filter((el) => {
      if (isCardDisabled(el)) return false;
      const owner = el.closest?.('.j-choice-grid, [role="radiogroup"]');
      return !owner || owner === root;
    })
  );
}

/**
 * Sync roving `tabindex` across cards in `root` (`0` on the first checked card, or first enabled card).
 * @param {HTMLElement} root
 * @param {HTMLElement | null} [preferredStop]
 */
export function syncChoiceTabStops(root, preferredStop = null) {
  const cards = getChoiceCards(root);
  if (cards.length === 0) return;

  const active =
    (preferredStop && cards.includes(preferredStop) ? preferredStop : null) ??
    cards.find(
      (c) => c.getAttribute('aria-checked') === 'true' || c.hasAttribute('data-checked'),
    ) ??
    cards[0];

  for (let i = 0; i < cards.length; i += 1) {
    const nextTab = cards[i] === active ? 0 : -1;
    if (cards[i].tabIndex !== nextTab) {
      cards[i].tabIndex = nextTab;
    }
  }
}

/**
 * Handle directional keyboard navigation across a `.j-choice-grid` container.
 * In single (`radiogroup`) mode, arrow keys move focus AND select the target card.
 * In `multiple` mode, arrow keys move focus while Space/Enter toggles selection.
 *
 * @param {HTMLElement} root
 * @param {KeyboardEvent} event
 * @returns {{ card: HTMLElement, value: string | undefined, select: boolean } | null}
 */
export function choiceGridKeydown(root, event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return null;

  const cards = getChoiceCards(root);
  if (cards.length === 0) return null;

  const target = event.target;
  const currentCard = /** @type {HTMLElement | null} */ (
    target && typeof /** @type {any} */ (target).closest === 'function'
      ? /** @type {Element} */ (target).closest(CARD_SELECTOR)
      : cards.includes(/** @type {any} */ (target))
        ? target
        : null
  );
  if (!currentCard) return null;

  const idx = cards.indexOf(currentCard);
  if (idx < 0) return null;

  const isRtl =
    typeof getComputedStyle === 'function' &&
    typeof HTMLElement !== 'undefined' &&
    root instanceof HTMLElement &&
    getComputedStyle(root).direction === 'rtl';

  const isMultiple =
    root.dataset?.multiple !== undefined || root.getAttribute?.('data-multiple') != null;

  /** @type {HTMLElement | null} */
  let nextCard = null;

  if (event.key === 'ArrowDown' || event.key === (isRtl ? 'ArrowLeft' : 'ArrowRight')) {
    nextCard = cards[(idx + 1) % cards.length];
  } else if (event.key === 'ArrowUp' || event.key === (isRtl ? 'ArrowRight' : 'ArrowLeft')) {
    nextCard = cards[(idx - 1 + cards.length) % cards.length];
  } else if (event.key === 'Home') {
    nextCard = cards[0];
  } else if (event.key === 'End') {
    nextCard = cards[cards.length - 1];
  } else if (event.key === ' ' || event.key === 'Enter') {
    if (currentCard.tagName !== 'BUTTON') {
      event.preventDefault();
      return {
        card: currentCard,
        value: currentCard.dataset?.value ?? currentCard.getAttribute?.('data-value') ?? undefined,
        select: true,
      };
    }
    return null;
  } else {
    return null;
  }

  if (!nextCard) return null;
  event.preventDefault();
  syncChoiceTabStops(root, nextCard);
  nextCard.focus?.();

  return {
    card: nextCard,
    value: nextCard.dataset?.value ?? nextCard.getAttribute?.('data-value') ?? undefined,
    select: !isMultiple,
  };
}

/**
 * Progressive enhancement controller for an unmanaged plain-HTML `.j-choice-grid`.
 * @param {HTMLElement} root
 * @returns {() => void} cleanup
 */
export function createChoiceGrid(root) {
  if (root.hasAttribute('data-j-managed')) return () => {};

  const isMultiple = () => root.hasAttribute('data-multiple');
  if (!root.hasAttribute('role')) {
    root.setAttribute('role', isMultiple() ? 'group' : 'radiogroup');
  }

  /**
   * @param {HTMLElement} card
   * @param {boolean} on
   */
  const setCardChecked = (card, on) => {
    card.setAttribute('aria-checked', on ? 'true' : 'false');
    if (on) card.setAttribute('data-checked', '');
    else card.removeAttribute('data-checked');
  };

  /** @param {HTMLElement} card */
  const activateCard = (card) => {
    if (isCardDisabled(card)) return;
    if (isMultiple()) {
      const next = card.getAttribute('aria-checked') !== 'true';
      setCardChecked(card, next);
      syncChoiceTabStops(root, card);
      const selected = getChoiceCards(root)
        .filter((c) => c.getAttribute('aria-checked') === 'true')
        .map((c) => c.dataset.value ?? '');
      root.dispatchEvent(new CustomEvent('j-change', { bubbles: true, detail: { value: selected } }));
    } else {
      getChoiceCards(root).forEach((sibling) => {
        setCardChecked(sibling, sibling === card);
      });
      syncChoiceTabStops(root, card);
      root.dispatchEvent(
        new CustomEvent('j-change', {
          bubbles: true,
          detail: { value: card.dataset.value ?? '' },
        }),
      );
    }
  };

  /** @param {MouseEvent} e */
  const onClick = (e) => {
    const target = e.target instanceof Element ? e.target.closest(CARD_SELECTOR) : null;
    if (!(target instanceof HTMLElement) || !root.contains(target)) return;
    activateCard(target);
  };

  /** @param {KeyboardEvent} e */
  const onKeyDown = (e) => {
    const res = choiceGridKeydown(root, e);
    if (res && res.select) {
      activateCard(res.card);
    }
  };

  syncChoiceTabStops(root);
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeyDown);

  return () => {
    root.removeEventListener('click', onClick);
    root.removeEventListener('keydown', onKeyDown);
  };
}

/** @type {WeakMap<HTMLElement, () => void>} */
const bound = new WeakMap();

/**
 * Initialize all unmanaged `.j-choice-grid` elements inside `root`. Idempotent.
 * @param {ParentNode} [root=document]
 * @returns {() => void} cleanup
 */
export function initChoiceGrids(root = document) {
  /** @type {HTMLElement[]} */
  const made = [];
  root.querySelectorAll('.j-choice-grid:not([data-j-managed])').forEach((el) => {
    const grid = /** @type {HTMLElement} */ (el);
    if (bound.has(grid)) return;
    bound.set(grid, createChoiceGrid(grid));
    made.push(grid);
  });
  return () =>
    made.forEach((grid) => {
      bound.get(grid)?.();
      bound.delete(grid);
    });
}

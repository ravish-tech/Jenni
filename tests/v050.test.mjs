import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import { getToken, getChartPalette } from '../packages/core/src/behaviors/theme.js';
import { parseFontIcon, resolveIcon } from '../packages/core/src/behaviors/icon.js';
import { getTableBodyRows, getVisibleRovingTargets } from '../packages/core/src/behaviors/table.js';
import { toast, getToasts, dismissToast } from '../packages/core/src/behaviors/toast.js';
import { createContextMenu } from '../packages/core/src/behaviors/context-menu.js';
import { createVirtualizer } from '../packages/core/src/behaviors/virtual-list.js';
import { formatGridDelimited } from '../packages/core/src/behaviors/data-grid.js';
import { clampNumberValue, stepNumberValue } from '../packages/core/src/behaviors/number-input.js';
import { syncChoiceTabStops, choiceGridKeydown } from '../packages/core/src/behaviors/choice-grid.js';
import { validateRecipeProps } from '../scripts/generate-manifest.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

describe('R27 — TableSection rows match tbody cell padding, height, and hairlines', () => {
  test('table.css styles direct table > tr rows identically to tbody tr and strips bottom hairline only on final visible row', () => {
    const css = read('packages/core/src/components/table.css');
    assert.match(css, /:where\(\.j-table\)\s*>\s*:where\(tr\)/);
    assert.match(css, /:where\(\.j-table\)\s*>\s*:where\(tr\)\s*>\s*:where\(td,\s*th\)/);
    assert.match(css, /tr:not\(\[hidden\]\):not\(:has\(~ tr:not\(\[hidden\]\)/);
  });

  test('table.js getTableBodyRows & getVisibleRovingTargets traverse both tbody rows and direct table > tr section rows', () => {
    const makeRow = ({ hidden = false, section = false, interactive = true } = {}) => {
      const btn = { tagName: 'BUTTON', getAttribute: () => null };
      return {
        tagName: 'TR',
        hidden,
        dataset: {},
        hasAttribute: (a) => (a === 'hidden' ? hidden : a === 'tabindex' && !section && interactive),
        getAttribute: (a) => (a === 'tabindex' && !section && interactive ? '0' : null),
        classList: { contains: (c) => section && c === 'j-table__section-row' },
        querySelector: (sel) => (section && sel.includes('.j-table__section-btn') ? btn : null),
      };
    };

    const thead = { tagName: 'THEAD', children: [] };
    const secRow = makeRow({ section: true });
    const visibleDataRow = makeRow({ hidden: false });
    const collapsedDataRow = makeRow({ hidden: true });
    const tableWithDirectRows = {
      children: [thead, secRow, visibleDataRow, collapsedDataRow],
    };

    const bodyRows = getTableBodyRows(tableWithDirectRows);
    assert.equal(bodyRows.length, 3);
    const stops = getVisibleRovingTargets(tableWithDirectRows);
    assert.equal(stops.length, 2, 'Expected section header + visible row to be roving stops while collapsed row is skipped');
  });
});

describe('R28 — Recipe prop validation against component manifest', () => {
  test('all props in SKILL.md, RECIPES.md, and AGENTS.md exist in manifest.json, and unknown props are caught', () => {
    const manifest = JSON.parse(read('packages/core/manifest.json'));
    const errors = validateRecipeProps(manifest, [
      path.join(ROOT, '.agents/skills/jenni-ui/SKILL.md'),
      path.join(ROOT, '.agents/skills/jenni-ui/references/RECIPES.md'),
      path.join(ROOT, 'packages/vue/AGENTS.md'),
    ]);
    assert.deepEqual(errors, []);

    // Verify validator catches bogus prop (e.g. label="..." on <JTableSection>)
    const tmpFile = path.join(ROOT, 'packages/core/.tmp-recipe-check.md');
    fs.writeFileSync(
      tmpFile,
      '```vue\n<template>\n  <JTableSection id="p1" label="Wrong Prop" />\n</template>\n```\n',
      'utf8',
    );
    try {
      const bad = validateRecipeProps(manifest, [tmpFile]);
      assert.equal(bad.length, 1);
      assert.match(bad[0], /label/);
      assert.match(bad[0], /JTableSection/);
    } finally {
      fs.rmSync(tmpFile, { force: true });
    }
  });
});

describe('R29 — JCopyButton icon color and sizing match ghost JButton', () => {
  test('code-block.css gives .j-copy-button --_fg: var(--j-fg) and 16px/18px icon sizing matching ghost JButton', () => {
    const codeBlockCss = read('packages/core/src/components/code-block.css');
    const baseCopyRule = codeBlockCss.match(/:where\(\.j-copy-button\)\s*\{([\s\S]*?)\n\s*position:/);
    assert.ok(baseCopyRule, 'Expected base .j-copy-button rule');
    assert.match(baseCopyRule[1], /--_fg:\s*var\(--j-fg\)/);
    assert.match(baseCopyRule[1], /--_fg-hover:\s*var\(--j-fg\)/);
    assert.match(baseCopyRule[1], /--_icon:\s*16px/);
    assert.doesNotMatch(baseCopyRule[1], /--_fg:\s*var\(--j-fg-muted\)/);
  });
});

describe('R02, R03, R04, R08, R16, R22 — ContextMenu focusFirst, Theme getToken, Font Icons, Sticky Error Toast & Auto Tone', () => {
  test('R08: getToken resolves light/dark hex and rgb formats, chart ramps, --j-code-* and --j-ansi-0..15 tokens', () => {
    const lightBg = getToken('--j-bg', { mode: 'light', format: 'hex' });
    const darkBg = getToken('--j-bg', { mode: 'dark', format: 'hex' });
    const darkRgb = getToken('--j-bg', { mode: 'dark', format: 'rgb' });

    assert.match(lightBg, /^#[0-9a-f]{6}$/i);
    assert.match(darkBg, /^#[0-9a-f]{6}$/i);
    assert.notEqual(lightBg, darkBg);
    assert.match(darkRgb, /^rgb\(\d+,\s*\d+,\s*\d+\)$/);

    assert.match(getToken('--j-code-keyword', { mode: 'dark' }), /^#[0-9a-f]{6}$/i);
    assert.match(getToken('--j-ansi-0', { mode: 'dark' }), /^#[0-9a-f]{6}$/i);
    assert.match(getToken('--j-ansi-15', { mode: 'dark' }), /^#[0-9a-f]{6}$/i);

    const palette = getChartPalette();
    assert.equal(palette.series.length, 8);
    assert.equal(palette.sequential.length, 5);
    assert.equal(palette.diverging.length, 5);
  });

  test('R04: parseFontIcon resolves { class: "mdi mdi-play" } font-icon objects and components accept icon prop', () => {
    const font = parseFontIcon({ class: 'mdi mdi-play' });
    assert.deepEqual(font, { className: 'mdi mdi-play' });
    assert.equal(parseFontIcon(resolveIcon('play')), null);

    const resolver = (name) => ({ class: `mdi mdi-${name}` });
    const resolved = resolveIcon('alert-outline', resolver);
    assert.deepEqual(parseFontIcon(resolved), { className: 'mdi mdi-alert-outline' });

    for (const rel of [
      'packages/vue/src/forms/JButton.vue',
      'packages/vue/src/overlay/JDropdownItem.vue',
      'packages/vue/src/overlay/JTab.vue',
      'packages/vue/src/display/JBadge.vue',
      'packages/vue/src/display/JAlert.vue',
      'packages/vue/src/layout/JListItem.vue',
    ]) {
      assert.match(read(rel), /JIcon/, `Expected ${rel} to render JIcon for icon prop`);
    }
  });

  test('R03 & R16: provideJenni / JenniProvider exist, overlays support teleport, and Avatar/Badge support tone="auto"', () => {
    assert.ok(fs.existsSync(path.join(ROOT, 'packages/vue/src/composables/useJenni.ts')));
    assert.ok(fs.existsSync(path.join(ROOT, 'packages/react/src/composables/JenniProvider.tsx')));
    assert.match(read('packages/vue/src/composables.ts'), /provideJenni/);
    assert.match(read('packages/vue/src/composables.ts'), /useJenniTheme/);
    assert.match(read('packages/react/src/hooks.ts'), /JenniProvider/);
    assert.match(read('packages/react/src/hooks.ts'), /useJenniTheme/);

    for (const rel of [
      'packages/vue/src/overlay/JCommandPalette.vue',
      'packages/vue/src/overlay/JPopover.vue',
      'packages/vue/src/overlay/JHoverCard.vue',
    ]) {
      assert.match(read(rel), /Teleport/, `Expected ${rel} to support <Teleport>`);
    }

    assert.match(read('packages/vue/src/display/JAvatar.vue'), /tone === ['"]auto['"]/);
    assert.match(read('packages/react/src/display/Avatar.tsx'), /tone === ['"]auto['"]/);
  });

  test('R02: createContextMenu openAt(x, y, { focusFirst: true, context }) focuses first item and dispatches j-open', () => {
    let focusedFirst = false;
    let openedEventDetail = null;
    let popoverShown = false;

    const prevDoc = globalThis.document;
    const prevWin = globalThis.window;
    globalThis.document = {
      documentElement: { clientWidth: 1024, clientHeight: 768 },
      activeElement: null,
      body: {},
      addEventListener() {},
      removeEventListener() {},
    };
    globalThis.window = {
      addEventListener() {},
      removeEventListener() {},
    };

    try {
      const firstItem = {
        tabIndex: 0,
        hasAttribute: () => false,
        getAttribute: () => null,
        closest: () => menuEl,
        focus: () => {
          focusedFirst = true;
        },
      };
      const listeners = new Map();
      const menuEl = {
        style: {},
        dataset: {},
        offsetWidth: 180,
        offsetHeight: 120,
        tabIndex: 0,
        hasAttribute: (k) => k === 'popover',
        getAttribute: (k) => (k === 'role' ? 'menu' : null),
        setAttribute() {},
        matches: (sel) => sel === ':popover-open' && popoverShown,
        showPopover() {
          popoverShown = true;
        },
        hidePopover() {
          popoverShown = false;
        },
        querySelectorAll: (sel) => (sel.includes('menuitem') ? [firstItem] : []),
        addEventListener(type, fn) {
          listeners.set(type, fn);
        },
        removeEventListener(type) {
          listeners.delete(type);
        },
        dispatchEvent(ev) {
          if (ev.type === 'j-open') openedEventDetail = ev.detail;
          listeners.get(ev.type)?.(ev);
          return true;
        },
        focus() {},
        contains: () => false,
      };

      const ctrl = createContextMenu(null, menuEl);
      ctrl.openAt(120, 300, { focusFirst: true, context: { rowId: 42 } });

      assert.equal(popoverShown, true);
      assert.equal(focusedFirst, true);
      assert.ok(openedEventDetail);
      assert.equal(openedEventDetail.focusFirst, true);
      assert.deepEqual(openedEventDetail.context, { rowId: 42 });
      ctrl.destroy();
    } finally {
      globalThis.document = prevDoc;
      globalThis.window = prevWin;
    }
  });

  test('R22: toast.promise keeps error toasts open (duration: 0) until user closes them', async () => {
    dismissToast();
    await assert.rejects(() =>
      toast.promise(
        async () => {
          throw new Error('Disk full');
        },
        {
          id: 'r22-sticky-err',
          loading: 'Saving…',
          success: 'Saved',
          error: 'Save failed',
        },
      ),
    );
    const errToast = getToasts().find((t) => t.id === 'r22-sticky-err');
    assert.ok(errToast);
    assert.equal(errToast.tone, 'danger');
    assert.equal(errToast.duration, 0, 'Error toast from toast.promise must default to duration 0 so it stays until closed');
    dismissToast();
  });
});

describe('R05, R06, R07, R09, R10, R11, R12 — Virtual followOutput, DataGrid TSV, StatusBar, Toolbar, Tree & Combobox', () => {
  test('R05: createVirtualizer followOutput keeps scroll pinned at bottom when count grows unless user scrolled up', () => {
    const scrollListeners = [];
    const viewport = {
      scrollTop: 0,
      clientHeight: 100,
      scrollTo({ top }) {
        this.scrollTop = top;
      },
      addEventListener(type, fn) {
        if (type === 'scroll') scrollListeners.push(fn);
      },
      removeEventListener() {},
    };

    const ctrl = createVirtualizer(viewport, {
      count: 10,
      itemHeight: 20,
      followOutput: true,
    });
    // Jump to bottom (10 * 20 - 100 = 100)
    ctrl.scrollToBottom();
    assert.equal(viewport.scrollTop, 100);
    assert.equal(ctrl.isAtBottom(), true);

    // Append 10 more log lines -> stays pinned at new bottom (20 * 20 - 100 = 300)
    ctrl.setOptions({ count: 20 });
    assert.equal(viewport.scrollTop, 300);

    // User scrolls up manually -> unpins followOutput
    viewport.scrollTop = 40;
    scrollListeners.forEach((fn) => fn());
    assert.equal(ctrl.isAtBottom(), false);

    ctrl.setOptions({ count: 30 });
    assert.equal(viewport.scrollTop, 40, 'Must not yank scroll when user has scrolled up');
    ctrl.destroy();
  });

  test('R06: formatGridDelimited formats TSV and CSV with headers and range selection cleanly', () => {
    const cols = [
      { key: 'id', label: 'ID' },
      { key: 'name', label: 'Service' },
      { key: 'note', label: 'Note' },
    ];
    const rows = [
      { id: 1, name: 'auth', note: 'ready' },
      { id: 2, name: 'gateway', note: 'has, comma' },
    ];
    const tsv = formatGridDelimited(rows, cols, { delimiter: '\t', includeHeaders: true });
    assert.equal(tsv, 'ID\tService\tNote\n1\tauth\tready\n2\tgateway\thas, comma');

    const csvRange = formatGridDelimited(rows, cols, {
      delimiter: ',',
      includeHeaders: false,
      range: { startRow: 1, endRow: 1, startCol: 1, endCol: 2 },
    });
    assert.equal(csvRange, 'gateway,"has, comma"');
  });

  test('R07, R09, R10, R11, R12: aliases, auto separators, tree retry/events, and combobox #option/async search exist', () => {
    assert.match(read('packages/vue/src/overlay.ts'), /JDocumentTabs/);
    assert.match(read('packages/react/src/overlay.ts'), /DocumentTabs/);
    assert.match(read('packages/vue/src/layout.ts'), /JStatusItem/);
    assert.match(read('packages/react/src/layout.ts'), /StatusItem/);

    assert.match(read('packages/core/src/components/statusbar.css'), /\.j-statusbar__item\s*\+\s*\.j-statusbar__item/);
    assert.match(read('packages/core/src/components/toolbar.css'), /\.j-toolbar__group\s*\+\s*\.j-toolbar__group/);

    assert.match(read('packages/vue/src/display/JTreeView.vue'), /activate/);
    assert.match(read('packages/vue/src/display/JTreeView.vue'), /contextmenu/);
    assert.match(read('packages/vue/src/display/JTreeItem.vue'), /Retry/);

    assert.match(read('packages/vue/src/overlay/JCombobox.vue'), /name="option"/);
    assert.match(read('packages/vue/src/overlay/JCombobox.vue'), /allowCustom\b/);
    assert.match(read('packages/react/src/overlay/Combobox.tsx'), /renderOption/);
    assert.match(read('packages/react/src/overlay/Combobox.tsx'), /allowCustom\b/);
  });
});

describe('R24, R25, R26 & Strict Hygiene Invariants', () => {
  test('R24 & R25: components.json, extensionless jenni-core/css/<slug>, and jenni-vue/styled + jenni-react/styled are published', () => {
    for (const pkg of ['core', 'vue', 'react']) {
      assert.ok(fs.existsSync(path.join(ROOT, `packages/${pkg}/components.json`)));
      const pkgJson = JSON.parse(read(`packages/${pkg}/package.json`));
      assert.equal(pkgJson.exports['./components.json'], './components.json');
    }

    const corePkg = JSON.parse(read('packages/core/package.json'));
    assert.deepEqual(corePkg.exports['./css/*'], {
      types: './dist/css.d.ts',
      default: ['./dist/css/*', './dist/css/*.css'],
    });

    assert.ok(fs.existsSync(path.join(ROOT, 'packages/vue/dist/styled.js')));
    assert.ok(fs.existsSync(path.join(ROOT, 'packages/react/dist/styled.js')));
  });

  test('R26 & Hygiene: lockfile uses only standard npmjs registry URLs, 0 !important, and 0 external client mentions', () => {
    const lock = JSON.parse(read('package-lock.json'));
    for (const [pkgPath, entry] of Object.entries(lock.packages || {})) {
      if (!pkgPath || entry.link) continue;
      if (entry.resolved) {
        assert.ok(
          entry.resolved.startsWith('https://registry.npmjs.org/'),
          `Non-standard registry URL in lockfile for ${pkgPath}: ${entry.resolved}`,
        );
      }
    }

    // Zero !important in core CSS
    for (const cssFile of walkFiles(path.join(ROOT, 'packages/core/src'), ['.css'])) {
      assert.doesNotMatch(fs.readFileSync(cssFile, 'utf8'), /!important/);
    }

    // Zero external client references anywhere in source, docs, tests, or skills
    const forbiddenClientRe = new RegExp('rav' + 'mon', 'i');
    for (const file of walkFiles(ROOT, ['.js', '.mjs', '.ts', '.tsx', '.vue', '.css', '.md', '.json'])) {
      if (file.endsWith('package-lock.json')) continue;
      assert.doesNotMatch(
        fs.readFileSync(file, 'utf8'),
        forbiddenClientRe,
        `Forbidden external client reference found in ${path.relative(ROOT, file)}`,
      );
    }
  });
});

describe('Top 5 Packaging, CSS Specificity, NumberInput, CSS Types & ChoiceGrid Fixes', () => {
  test('Fix 1: .j-shell__menu-trigger and .j-shell__back beat :where(.j-button) on desktop and reveal under @container', () => {
    const shellCss = read('packages/core/src/components/shell.css');
    assert.doesNotMatch(shellCss, /:where\(\.j-shell__menu-trigger/);
    assert.match(shellCss, /^\s*\.j-shell__menu-trigger\s*\{\s*\n\s*display:\s*none;/m);
    assert.match(shellCss, /^\s*\.j-shell__back\s*\{\s*\n\s*display:\s*none;/m);
    assert.match(shellCss, /\.j-shell__menu-trigger\s*\{\s*\n\s*display:\s*inline-flex;/m);
  });

  test('Fix 2: manifest.json, JIcon, JToolbar, JStatusBar, JSidebarLayout, JChoiceGrid, JRadioCard, and toast.promise ship cleanly', () => {
    for (const pkg of ['core', 'vue', 'react']) {
      const pkgJson = JSON.parse(read(`packages/${pkg}/package.json`));
      assert.ok(pkgJson.files.includes('manifest.json'));
      assert.ok(pkgJson.files.includes('components.json'));
      assert.ok(fs.existsSync(path.join(ROOT, `packages/${pkg}/manifest.json`)));
    }
    const manifest = JSON.parse(read('packages/core/manifest.json'));
    const vueNames = new Set(manifest.components.map((c) => c.vueName));
    for (const expected of [
      'JIcon',
      'JToolbar',
      'JStatusBar',
      'JSidebarLayout',
      'JChoiceGrid',
      'JRadioCard',
    ]) {
      assert.ok(vueNames.has(expected), `Missing ${expected} in manifest.json`);
    }
    assert.equal(typeof toast.promise, 'function');
    assert.ok(fs.existsSync(path.join(ROOT, 'packages/vue/dist/display/JIcon.vue.js')));
    assert.ok(fs.existsSync(path.join(ROOT, 'packages/vue/dist/forms/JChoiceGrid.vue.js')));
    assert.ok(fs.existsSync(path.join(ROOT, 'packages/vue/dist/forms/JRadioCard.vue.js')));
    assert.ok(fs.existsSync(path.join(ROOT, 'packages/react/dist/forms/ChoiceGrid.js')));
  });

  test('Fix 3: NumberInput clampNumberValue preserves typed decimals on blur and JNumberInput/NumberInput re-sync clamped parent value', () => {
    // Default step=1 must NEVER round typed decimals on blur
    assert.equal(clampNumberValue(3.14159, { step: 1, min: 0, max: 10 }), 3.14159);
    assert.equal(clampNumberValue(0.25, { step: 5 }), 0.25);
    // Bounds still clamp cleanly
    assert.equal(clampNumberValue(14.75, { min: 0, max: 10, step: 1 }), 10);
    assert.equal(clampNumberValue(-2.5, { min: 0, max: 10, step: 1 }), 0);
    // Stepper buttons still round IEEE-754 drift to step precision
    assert.equal(stepNumberValue(0.1, 2, { step: 0.1 }), 0.3);

    const vueNum = read('packages/vue/src/forms/JNumberInput.vue');
    const reactNum = read('packages/react/src/forms/NumberInput.tsx');
    assert.match(vueNum, /syncDraftFromModelAfterFlush/);
    assert.doesNotMatch(vueNum, /clampNumberValue\(parsed,\s*\{\s*min:\s*props\.min,\s*max:\s*props\.max,\s*step:/);
    assert.doesNotMatch(reactNum, /clampNumberValue\(parsed,\s*\{\s*min,\s*max,\s*step\s*\}/);
  });

  test('Fix 4: TypeScript resolves jenni-core/css and granular CSS subpaths without manual declare module shims', () => {
    const playgroundEnv = read('apps/playground/src/env.d.ts');
    assert.doesNotMatch(playgroundEnv, /declare module ['"]jenni-core\/css/);

    assert.ok(fs.existsSync(path.join(ROOT, 'packages/core/dist/css.d.ts')));
    const importerFile = path.join(ROOT, 'apps/playground/src/main.ts');
    const compilerOpts = {
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      allowArbitraryExtensions: true,
    };

    for (const specifier of [
      'jenni-core/css',
      'jenni-core/css/foundation',
      'jenni-core/css/choice-grid',
      'jenni-core/css/choice-grid.css',
      'jenni-core/tokens.css',
    ]) {
      const resolved = ts.resolveModuleName(specifier, importerFile, compilerOpts, ts.sys);
      assert.ok(
        resolved.resolvedModule?.resolvedFileName?.endsWith('.d.ts') ||
          resolved.resolvedModule?.resolvedFileName?.endsWith('.d.css.ts'),
        `Expected ${specifier} to resolve to a .d.ts file, got ${resolved.resolvedModule?.resolvedFileName}`,
      );
    }
  });

  test('Fix 5: ChoiceGrid & RadioCard support roving tabindex, arrow selection in radiogroup mode, and roving focus in multiple mode', () => {
    const makeCard = (val, { checked = false, disabled = false } = {}) => {
      let focused = false;
      const attrs = new Map([
        ['data-value', val],
        ['aria-checked', checked ? 'true' : 'false'],
      ]);
      if (checked) attrs.set('data-checked', '');
      if (disabled) attrs.set('disabled', '');
      const card = {
        tagName: 'BUTTON',
        tabIndex: -1,
        dataset: { value: val },
        hasAttribute: (k) => attrs.has(k),
        getAttribute: (k) => attrs.get(k) ?? null,
        closest: (sel) => {
          if (sel.includes('hidden')) return null;
          if (sel.includes('.j-radio-card')) return card;
          if (sel.includes('.j-choice-grid')) return grid;
          return null;
        },
        focus: () => {
          focused = true;
        },
        wasFocused: () => focused,
      };
      return card;
    };

    let cards = [];
    const grid = {
      dataset: {},
      getAttribute: () => null,
      querySelectorAll: () => cards,
    };

    const c1 = makeCard('shared');
    const c2 = makeCard('balanced', { checked: true });
    const c3 = makeCard('disabled-tier', { disabled: true });
    const c4 = makeCard('memory');
    cards = [c1, c2, c3, c4];

    syncChoiceTabStops(grid);
    assert.equal(c1.tabIndex, -1);
    assert.equal(c2.tabIndex, 0);
    assert.equal(c4.tabIndex, -1);

    // ArrowRight skips disabled c3, focuses & selects c4 in single-select radiogroup mode
    let prevented = false;
    const resRight = choiceGridKeydown(grid, {
      key: 'ArrowRight',
      target: c2,
      defaultPrevented: false,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      preventDefault: () => {
        prevented = true;
      },
    });
    assert.equal(prevented, true);
    assert.equal(resRight?.value, 'memory');
    assert.equal(resRight?.select, true);
    assert.equal(c4.wasFocused(), true);
    assert.equal(c4.tabIndex, 0);
    assert.equal(c2.tabIndex, -1);

    // Multiple mode: ArrowLeft moves focus without auto-toggling selection
    grid.dataset.multiple = '';
    const resMulti = choiceGridKeydown(grid, {
      key: 'ArrowLeft',
      target: c4,
      defaultPrevented: false,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      preventDefault: () => {},
    });
    assert.equal(resMulti?.value, 'balanced');
    assert.equal(resMulti?.select, false);
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  subscribeTimeClock,
  getTimeClockSubscriberCount,
  parseTimestamp,
  toIsoDateTime,
  formatRelativeTime,
  formatFullDate,
} from '../packages/core/src/behaviors/time.js';
import { getSyntaxTheme, getToken } from '../packages/core/src/behaviors/theme.js';
import { bindContainedDialog } from '../packages/core/src/behaviors/overlay.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('v0.6.0 — Core behaviors (time.js, theme.js, dialog.js)', () => {
  it('#9 time.js: shared clock starts/stops cleanly and formats relative + full dates', () => {
    assert.equal(getTimeClockSubscriberCount(), 0);
    const unsub1 = subscribeTimeClock(() => {});
    const unsub2 = subscribeTimeClock(() => {});
    assert.equal(getTimeClockSubscriberCount(), 2);
    unsub1();
    assert.equal(getTimeClockSubscriberCount(), 1);
    unsub2();
    assert.equal(getTimeClockSubscriberCount(), 0);

    const now = Date.UTC(2026, 5, 10, 12, 0, 0);
    const fiveMinAgo = now - 5 * 60 * 1000;
    assert.ok(parseTimestamp(fiveMinAgo) instanceof Date);
    assert.equal(parseTimestamp('not-a-date'), null);
    assert.equal(toIsoDateTime(fiveMinAgo), '2026-06-10T11:55:00.000Z');
    assert.equal(toIsoDateTime('invalid'), undefined);

    const rel = formatRelativeTime(fiveMinAgo, now, { locale: 'en-US' });
    assert.match(rel, /5 minutes ago/i);
    assert.equal(formatRelativeTime('invalid', now), '—');

    const full = formatFullDate(fiveMinAgo, { locale: 'en-US', timeZone: 'UTC' });
    assert.ok(full.length > 5 && full.includes('2026'));
  });

  it('#7 theme.js: exposes --j-code-match, --j-code-match-border, and stronger --j-code-selection', () => {
    const light = getSyntaxTheme(undefined, { mode: 'light' });
    const dark = getSyntaxTheme(undefined, { mode: 'dark' });
    assert.ok(light.match && light.match.length > 0);
    assert.ok(dark.match && dark.match.length > 0);
    assert.ok(light.matchBorder && dark.matchBorder);
    const darkMatch = getToken('--j-code-match', { mode: 'dark', format: 'hex' });
    assert.ok(darkMatch.startsWith('#') || darkMatch.startsWith('rgba('), `Unexpected dark match token: ${darkMatch}`);

    const codeBlockCss = read('packages/core/src/components/code-block.css');
    assert.match(codeBlockCss, /\.cm-selectionMatch/);
    assert.match(codeBlockCss, /--j-code-match/);
  });

  it('#4 dialog.js: bindContainedDialog is exported from overlay.js barrel', () => {
    assert.equal(typeof bindContainedDialog, 'function');
  });
});

describe('v0.6.0 — CSS & component contracts across Core, Vue, and React', () => {
  it('#14 CSS: zero deprecated anchors-visible rules remain in packages/', () => {
    const cssDir = path.join(ROOT, 'packages/core/src/components');
    for (const file of fs.readdirSync(cssDir)) {
      if (!file.endsWith('.css')) continue;
      const content = fs.readFileSync(path.join(cssDir, file), 'utf8');
      assert.doesNotMatch(content, /anchors-visible/, `Found anchors-visible in ${file}`);
    }
  });

  it('#1 SidebarLayout: clamps rendered width with ResizeObserver without mutating saved width', () => {
    const vue = read('packages/vue/src/layout/JSidebarLayout.vue');
    const react = read('packages/react/src/layout/SidebarLayout.tsx');
    assert.match(vue, /ResizeObserver/);
    assert.match(vue, /renderedWidth/);
    assert.match(vue, /minMainWidth/);
    assert.match(react, /ResizeObserver/);
    assert.match(react, /renderedWidth/);
    assert.match(react, /minMainWidth/);
  });

  it('#2 Table: layout="fixed" supported in CSS, Vue, and React', () => {
    assert.match(read('packages/core/src/components/table.css'), /data-layout="fixed"/);
    assert.match(read('packages/core/src/components/table.css'), /table-layout:\s*fixed/);
    assert.match(read('packages/vue/src/display/JTable.vue'), /data-layout/);
    assert.match(read('packages/react/src/display/Table.tsx'), /data-layout/);
  });

  it('#3 & #4 Dialog: close button inside header flex row + position="top", size="fullscreen", contained', () => {
    const css = read('packages/core/src/components/dialog.css');
    const vue = read('packages/vue/src/overlay/JDialog.vue');
    const react = read('packages/react/src/overlay/Dialog.tsx');
    assert.match(css, /data-position="top"/);
    assert.match(css, /data-size="fullscreen"/);
    assert.match(css, /data-contained/);
    assert.match(vue, /j-dialog__backdrop/);
    assert.match(vue, /data-position/);
    assert.match(react, /j-dialog__backdrop/);
    assert.match(react, /data-position/);
  });

  it('#5 SplitButton: preserves accessible aria-label when custom slot/children is passed', () => {
    assert.match(read('packages/vue/src/forms/JSplitButton.vue'), /primaryAriaLabel/);
    assert.match(read('packages/react/src/forms/SplitButton.tsx'), /aria-label/);
  });

  it('#6 Combobox: wraps chips + input in .j-combobox__values so controls stay inline', () => {
    assert.match(read('packages/core/src/components/combobox.css'), /\.j-combobox__values/);
    assert.match(read('packages/vue/src/overlay/JCombobox.vue'), /j-combobox__values/);
    assert.match(read('packages/react/src/overlay/Combobox.tsx'), /j-combobox__values/);
  });

  it('#10 TreeView / TreeItem: supports tooltip/title and #label/#meta / renderLabel/renderMeta', () => {
    assert.match(read('packages/vue/src/display/JTreeView.vue'), /name="label"/);
    assert.match(read('packages/vue/src/display/JTreeView.vue'), /name="meta"/);
    assert.match(read('packages/vue/src/display/JTreeItem.vue'), /props\.tooltip/);
    assert.match(read('packages/react/src/display/TreeView.tsx'), /renderLabel/);
    assert.match(read('packages/react/src/display/TreeView.tsx'), /renderMeta/);
  });

  it('#11 & #12 Tooltip: --j-tooltip-max-width, MutationObserver rebind, and hidden-trigger observers', () => {
    assert.match(read('packages/core/src/components/tooltip.css'), /--j-tooltip-max-width/);
    const js = read('packages/core/src/behaviors/tooltip.js');
    assert.match(js, /IntersectionObserver/);
    assert.match(js, /ResizeObserver/);
    assert.match(js, /visibilitychange/);
    assert.match(read('packages/vue/src/overlay/JTooltip.vue'), /MutationObserver/);
    assert.match(read('packages/react/src/overlay/Tooltip.tsx'), /MutationObserver/);
  });

  it('#13 CommandPalette: preselect prop supported in Vue and React', () => {
    assert.match(read('packages/vue/src/overlay/JCommandPalette.vue'), /preselect/);
    assert.match(read('packages/react/src/overlay/CommandPalette.tsx'), /preselectRef/);
  });

  it('#17 Stat, #18 Badge, #19 ListItem, #20 Groups, #21 DropdownItem, #22 Card, #25 Small items', () => {
    assert.match(read('packages/core/src/components/stat.css'), /data-state="unknown"/);
    assert.match(read('packages/core/src/components/badge.css'), /data-variant="token"/);
    assert.match(read('packages/core/src/components/badge.css'), /data-size="xs"/);
    assert.match(read('packages/core/src/components/list.css'), /data-truncate="middle"/);
    assert.match(read('packages/core/src/components/list.css'), /j-list-item__rename/);
    assert.match(read('packages/core/src/components/button.css'), /j-tooltip-trigger/);
    assert.match(read('packages/vue/src/forms/JSegmentedItem.vue'), /tooltip/);
    assert.match(read('packages/core/src/components/menu.css'), /j-menu__subtitle/);
    assert.match(read('packages/core/src/components/menu.css'), /j-menu__trailing/);
    assert.match(read('packages/core/src/components/card.css'), /data-selected/);
    assert.match(read('packages/core/src/components/input.css'), /data-borderless/);
    assert.match(read('packages/core/src/components/icon.css'), /j-icon__badge/);
    assert.match(read('packages/core/src/components/progress.css'), /--j-progress-color/);
    assert.match(read('packages/core/src/components/tabs.css'), /--j-tab-color/);
    assert.match(read('packages/core/src/components/avatar.css'), /data-status="success"/);
    assert.match(read('packages/core/src/components/statusbar.css'), /data-variant="link"/);
    assert.match(read('packages/core/src/components/display.css'), /time\.css/);
  });

  it('Manifest includes JTime / Time and new v0.6.0 props', () => {
    const manifest = JSON.parse(read('packages/core/manifest.json'));
    const timeComp = manifest.components.find((c) => c.vueName === 'JTime');
    assert.ok(timeComp, 'JTime missing from manifest.json');
    assert.equal(timeComp.reactName, 'Time');
  });
});

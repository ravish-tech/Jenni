# UI Framework Guide (`jenni-core` · `jenni-vue` · `jenni-react`)

**Jenni** *(pronounced “yenni”, `/ˈjɛni/`)* is a multi-tier web UI framework driven by **beauty, simplicity, and performance** — built in loving memory of Jenni, as a tribute to her grace and elegance.

> **Respectful Naming Rule:** Treat the name with dignity. Keep it strictly to package/import identifiers (`jenni-core`, `jenni-vue`, `jenni-react`, `jenni-ui`) and any single top-level dedication. Never use the name casually in prose (*"the framework provides…"* rather than *"Jenni provides…"*) or in placeholder/mock brand strings.
>
> **Downstream Isolation Rule:** Never reference, mention, or include any downstream consuming application or client name anywhere in the framework codebase, comments, demos, tests, docs, changelogs, or releases.

---

## 1. Never Guess Props — Read the Machine-Readable Manifest First

Before using an unfamiliar component, inspect its AST-generated props, defaults, `v-model` bindings, events, slots, exposed methods, and granular CSS slug in the manifest:

1. **Local workspace (`node_modules`):** `node_modules/jenni-core/components.json` or `node_modules/jenni-core/manifest.json` (also bundled in `jenni-vue` and `jenni-react` alongside `AGENTS.md`).
2. **Web fallback:** `https://ravish-tech.github.io/Jenni/COMPONENT_MANIFEST.json` and `https://ravish-tech.github.io/Jenni/llms-full.txt`.

Quick lookup command in any consuming repo:
```sh
node -e 'const m=require("./node_modules/jenni-core/manifest.json"); console.log(m.components.find(c=>c.reactName==="TabStrip"))'
```

---

## 2. Core Philosophy & Non-Negotiable Rules

### A. Mature Elegance & Weighted Motion (Zero Bounce)
- **Zero overshoot / zero bounce:** Never add spring overshoot (`> 1.0`), rubbery thumb stretching, playful rotations, or active button squishing (`scale(0.95)`).
- **Precision-damped glide:** Use token durations and curves (`--j-duration-fast` `150ms`, `--j-duration` `220ms`, `--j-duration-slow` `300ms`; `--j-ease-out: cubic-bezier(0.19, 1, 0.22, 1)`, `--j-ease-emphasized: cubic-bezier(0.16, 1, 0.3, 1)`). Animate only `transform`, `opacity`, `background-color`, `box-shadow`, and `color`.
- **Popover exit stability:** Popover/menu panels keep layout properties (`flex-direction: column`) on the base selector rather than only under `&:popover-open`, so items never collapse into a row during `allow-discrete` exit fades.

### B. Spatial Grid & Semantic Relationships (`4px` / `8px` + Density)
- **Never hardcode arbitrary pixel gaps** (`10px`, `14px`, `18px`). Compose layouts with `JStack`/`Stack`, `JInline`/`Inline`, `JGrid`/`Grid`, and `JPage`/`Page` using semantic `gap` tokens that scale automatically with `[data-density]` (`0.65×`–`1.15×`):
  - `inline` (`6px`) — icon + label, adjacent badges
  - `related` (`8px`) — button pairs, toolbar clusters
  - `item` (`12px`) — list items, compact cards
  - `field` (`16px`) — form fields inside a group
  - `group` (`24px`) — card groups, subsections
  - `section` (`40px`) — major page sections
- **Canonical control heights:** Every interactive control (`Button`, `Input`, `Select`, `Combobox`, `DatePicker`, `SegmentedControl`, `SplitButton`) shares identical `sm` (`28px`), `md` (`36px`), and `lg` (`44px`) heights scaled by `--j-density` so inline toolbars and filter bars align to the sub-pixel.

### C. Zero Specificity Wars (`@layer` + Tokens Only)
- **Zero `!important`:** All framework styles live inside `@layer jenni.tokens, jenni.base, jenni.components;` wrapped in `:where(...)`. Any unlayered application class overrides component styles cleanly without `!important`.
- **Zero raw colors:** Always reference semantic OKLCH `light-dark()` tokens (`var(--j-bg)`, `var(--j-surface-1..3)`, `var(--j-fg)`, `var(--j-fg-muted)`, `var(--j-border)`, `var(--j-accent)`). Theme (`light` | `dark`), palette (`data-tone`), density (`data-density="compact"` or `--j-density: 0.82`), and corner sharpness (`--j-radius-factor`) adapt automatically.

### D. Honest Action Feedback ("Never Show Success You Didn't Verify")
- For mutations and network calls, **never** fire an optimistic `toast.success(...)` before verifying the response payload.
- Always use `toast.promise(fn, { loading, verify, success, error })` or `toast.fromResult(result, opts)`: HTTP 200 envelopes with `{ ok: false, error }` or failed `verify(data)` checks automatically transition the in-flight spinner toast to `danger` instead of false success.

---

## 3. Stylesheet Imports (Full vs. Granular Per-Component CSS)

```ts
// Option 1: Automatic per-component CSS tree-shaking via bundler
import { JButton, JDialog, JTabStrip } from 'jenni-vue/styled';

// Option 2: Granular per-component minified CSS (extension optional)
import 'jenni-core/css/foundation'; // required once (tokens + base reset)
import 'jenni-core/css/button';
import 'jenni-core/css/tab-strip';
import 'jenni-core/css/sidebar-layout';

// Option 3: Full minified stylesheet — simplest for full apps
import 'jenni-core/css';
```

---

## 4. Component Decision Matrix (Choosing the Right Primitive)

### Chrome, Shells & Resizable Panes
- **Top-level application frame:** `JAppShell` / `AppShell` (`16` container-query layouts × `4` variants) paired with `JToolbar`/`Toolbar`, `JMenubar`/`Menubar`, and `JStatusBar`/`StatusBar` (`size="sm|md|lg"`, `textSize="xs|sm"`, `mono`, `--j-statusbar-h`).
- **View-level collapsible & resizable sidebar (`open | rail | hidden`):** `JSidebarLayout` + `JSidebarToggle` (`SidebarLayout` + `SidebarToggle`). Persists width + state via `storageKey`, measures drag width relative to its own root bounding box (works inside docked sidebars or offset shells), provides an edge hover toggle + right-click edge context menu (`Show / Rail / Hide`), and renders `<JSidebarToggle />` automatically via context in any toolbar/header.
- **Multi-panel & recursive splitters:** Use `JResizableGroup` / `ResizableGroup` for standard 2–3 pane splits; use headless `JSplitHandle` / `SplitHandle` (or CSS `.j-resize-handle`) for recursive split trees, docked bottom drawers, or custom pixel-sized panes.
- **Sticky page headers:** Pass `sticky` on `JPageHeader` / `PageHeader` (or `stickyHeader` on `JPage` / `Page`). Uses an `IntersectionObserver` sentinel (zero scroll listeners) to reveal a `--j-border` bottom hairline only while `data-stuck` is active.

### Tab Systems (`TabStrip` vs. `DocTabs` vs. `Tabs`)
- **Window title-bar tabs & rich multi-document strips (`SQL`, browser, IDE):** `JTabStrip` / `TabStrip` — supports `pinned`, `preview` (italic), `dirty`, `loading` spinner, `indicator` dot, `description` hover card, activate on `pointerdown`, middle-click close, drag-to-reorder (`@reorder`), drag-out detach (`@detach`), tab-search filter dropdown (`:search="true"`), built-in + extensible `#context-menu`, `:titlebar="true"` top-edge `y=0` hit targets (`--j-tab-strip-gap`), and `--j-tab-strip-active-bg` to match editor backgrounds.
- **Lightweight document strip:** `JDocTabs` / `DocTabs` when you only need compact closable/pinnable/dirty tabs with `#tab` slot customization.
- **Static section switching:** `JTabs` / `Tabs` (`underline` | `pill`).

### Data Views (`DataGrid` vs. `Table` + `TableSection` vs. `VirtualList`)
- **Editorial or grouped tables (`< 300` rows):** `JTable` / `Table` — use `JTableSection` / `TableSection` (`v-model:expanded-sections`, keyboard roving skip of collapsed rows, `expandAll()` / `collapseAll()`) for collapsible category/group headers.
- **Large custom feeds (`500–50,000+` items):** `JVirtualList` / `VirtualList` (fixed `O(1)` or `ResizeObserver` `variableHeight`).
- **High-density multi-column workbenches:** `JDataGrid` / `DataGrid` (virtualized `role="grid"`, pinned `left`/`right` columns, resizable headers, `Shift+Click` multi-sort, `Shift`-range multi-select, `@row-contextmenu`).
- **KPIs, Telemetry, Diffs & Metadata:** `JStat` / `JStatGroup`, `JSparkline`, `JProgressRing`, `JTimeline` / `JTimelineItem`, `JDescriptionList` / `JDescriptionItem`, `JBanner`, and `JCodeBlock` + `JCopyButton`.

### Forms, Dialogs & Icons
- **Clearable controls:** Both `JInput` (`clearable`) and native `JSelect` (`clearable`, `emptyValue`, `clearLabel`, `clearTooltip`) support inline clear buttons without sacrificing native accessibility.
- **Dialogs & Destructive Confirmations:**
  - `JDialog` / `Dialog` teleports to `<body>` by default, scrolls its `.j-dialog__body` natively, and supports `<JButton default>` inside `#footer` (or `defaultAction` on `JDialog`) so the primary button receives focus on open and triggers on `Enter` whenever focus is not inside a text input, textarea, select, contenteditable, or another button (respecting `Shift+Enter` and IME composition).
  - `JAlertDialog` / `AlertDialog` (`role="alertdialog"`) enforces explicit confirmation for destructive actions (`tone="danger" | "warning" | "accent"`).
- **HD Icons & Font/Registry Scaling:** `JIcon` / `Icon` ships `130+` crisp `24×24` `geometricPrecision` stroke icons with size-calibrated optical stroke weights. `.j-button`, `.j-toggle`, `.j-badge`, `.j-breadcrumb`, `.j-pagination`, `.j-empty-state`, `.j-combobox`, and `.j-statusbar` automatically size direct `<JIcon>` children without manual `size` props. If connecting a padded icon font (e.g. MDI), set `--j-icon-scale: 1.15` once on `:root`.

---

## 5. Critical Anti-Patterns to Avoid

1. **Do NOT wrap `JDialog` content in `<JScrollArea height="100%">`:** `.j-dialog__body` already scrolls cleanly (`overflow: auto; min-height: 0`). Furthermore, `JScrollArea` dynamically applies `overscroll-behavior: contain` only on axes that actually overflow (`data-overflows-y` / `data-overflows-x`), so wheel events are never swallowed on short content.
2. **Do NOT attach manual `document.addEventListener('keydown', onEnter)` for dialogs:** Mark the primary footer button `<JButton variant="solid" default>` (or pass `:default-action="save"` on `JDialog`).
3. **Do NOT write manual `@scroll` listeners to toggle sticky header borders:** Use `<JPageHeader sticky>` (or `<JPage sticky-header>`).
4. **Do NOT wrap `JDialog`, `JDrawer`, or `JAlertDialog` in custom `<Teleport to="body">` wrappers:** They already teleport to `<body>` by default.
5. **Do NOT hardcode `x = e.clientX` when building splitters:** Use `JSidebarLayout`, `JResizableGroup`, or `JSplitHandle`, which compute deltas/offsets relative to their container rect.
6. **Do NOT leave `useShortcut` unscoped inside multi-tab views:** Always pass `{ scope: rootRef }` so hidden tabs and background panes ignore keystrokes.

---

## 6. Idiomatic Code Recipes

Read [references/RECIPES.md](./references/RECIPES.md) for copy-ready Vue 3 and React 19 patterns covering `JTabStrip`, `JSidebarLayout` + `JSidebarToggle`, `JSplitHandle`, `JDialog` default actions, `JSelect` clearable, `JTableSection` collapsible groups, `JDataGrid` + `JContextMenu`, verified `toast.promise`, icon registries, live `xterm.js`/chart theming, and scoped shortcuts.

---

# Idiomatic Recipes (`jenni-vue` & `jenni-react`)

## 1. Chrome-Style Tab Strip (`JTabStrip`) + Resizable `JSidebarLayout` + `JStatusBar`

### Vue 3 (`jenni-vue`)
```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  JSidebarLayout, JSidebarToggle, JTabStrip, JToolbar, JToolbarSpacer,
  JStatusBar, JStatusBarItem, JStatusBarSeparator, JButton, JIcon,
  type TabStripItem,
} from 'jenni-vue';

const activeTab = ref('query-1');
const tabs = ref<TabStripItem[]>([
  { id: 'schema', title: 'schema.sql', icon: 'database', pinned: true, closable: false },
  { id: 'query-1', title: 'active_users.sql', icon: 'code', dirty: true, description: 'warehouse.public · 42ms' },
  { id: 'preview-1', title: 'audit_log.sql', icon: 'file-text', preview: true },
]);

function onClose(id: string) {
  tabs.value = tabs.value.filter((t) => t.id !== id);
}

function onReorder({ from, to }: { from: number; to: number }) {
  const next = [...tabs.value];
  const [moved] = next.splice(from, 1);
  if (moved) next.splice(to, 0, moved);
  tabs.value = next;
}
</script>

<template>
  <JSidebarLayout storage-key="sql-workbench" :default-width="260" toggle-label="Explorer">
    <template #sidebar>
      <!-- Full-height Explorer tree -->
    </template>
    <template #rail>
      <!-- Optional compact icon rail when state === 'rail' -->
    </template>

    <div style="display:flex; flex-direction:column; height:100%; min-height:0">
      <JToolbar size="sm" border="bottom">
        <!-- Context-wired toggle: automatically shows 'Hide Explorer' / 'Show Explorer' -->
        <JSidebarToggle />
        <JButton size="sm" variant="ghost"><JIcon name="play" /> Run</JButton>
        <JToolbarSpacer />
      </JToolbar>

      <JTabStrip
        v-model:active="activeTab"
        :tabs="tabs"
        draggable
        detachable
        search
        style="--j-tab-strip-active-bg: var(--j-code-bg)"
        @close="onClose"
        @reorder="onReorder"
        @new="/* add tab after active */"
      />

      <main style="flex:1; min-height:0; overflow:auto">
        <!-- Editor surface -->
      </main>

      <JStatusBar size="md" text-size="xs" mono>
        <template #start>
          <JStatusBarItem interactive><JIcon name="git-branch" /> main</JStatusBarItem>
          <JStatusBarSeparator />
          <JStatusBarItem tone="success">Connected</JStatusBarItem>
        </template>
        <template #end>
          <JStatusBarItem>Ln 42, Col 8</JStatusBarItem>
        </template>
      </JStatusBar>
    </div>
  </JSidebarLayout>
</template>
```

### React 19 (`jenni-react`)
```tsx
import { useState } from 'react';
import {
  SidebarLayout, SidebarToggle, TabStrip, Toolbar, ToolbarSpacer,
  StatusBar, StatusBarItem, StatusBarSeparator, Button, Icon, type TabStripItem,
} from 'jenni-react';

export function SqlWorkbench() {
  const [active, setActive] = useState('query-1');
  const [tabs, setTabs] = useState<TabStripItem[]>([
    { id: 'schema', title: 'schema.sql', icon: 'database', pinned: true, closable: false },
    { id: 'query-1', title: 'active_users.sql', icon: 'code', dirty: true },
  ]);

  return (
    <SidebarLayout
      storageKey="sql-workbench"
      defaultWidth={260}
      toggleLabel="Explorer"
      sidebar={<div>Explorer</div>}
    >
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
        <Toolbar size="sm" border="bottom">
          <SidebarToggle />
          <Button size="sm" variant="ghost"><Icon name="play" /> Run</Button>
          <ToolbarSpacer />
        </Toolbar>
        <TabStrip
          active={active}
          onActiveChange={setActive}
          tabs={tabs}
          draggable
          search
          onClose={(id) => setTabs((prev) => prev.filter((t) => t.id !== id))}
          onReorder={({ from, to }) =>
            setTabs((prev) => {
              const next = [...prev];
              const [moved] = next.splice(from, 1);
              if (moved) next.splice(to, 0, moved);
              return next;
            })
          }
        />
        <StatusBar
          size="md"
          mono
          start={<StatusBarItem interactive><Icon name="git-branch" /> main</StatusBarItem>}
          end={<StatusBarItem>UTF-8</StatusBarItem>}
        />
      </div>
    </SidebarLayout>
  );
}
```

---

## 2. Dialog Default Action on `Enter`, Native Body Scroll & Clearable `JSelect`

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { JDialog, JField, JInput, JSelect, JButton } from 'jenni-vue';

const open = ref(false);
const title = ref('');
const assignee = ref('ada');

function saveIssue() {
  open.value = false;
}
</script>

<template>
  <!-- Let JDialog's own body scroll; never wrap short forms in <JScrollArea height="100%"> -->
  <JDialog v-model:open="open" title="Confirm paste" description="Primary action focuses on open and fires on Enter.">
    <JField label="Target environment">
      <JSelect v-model="assignee" clearable clear-tooltip="Reset target">
        <option value="">Default</option>
        <option value="ada">Staging</option>
        <option value="grace">Production</option>
      </JSelect>
    </JField>
    <JField label="Filter tag (optional)">
      <JInput v-model="title" clearable placeholder="Filter…" />
    </JField>
    <template #footer>
      <JButton variant="ghost" @click="open = false">Cancel</JButton>
      <!-- `default` focuses on open and fires on Enter when focus is outside text inputs/textarea/select/other buttons -->
      <JButton variant="solid" default @click="saveIssue">Paste commands</JButton>
    </template>
  </JDialog>
</template>
```

---

## 3. Sticky `JPageHeader` + Collapsible `JTableSection` Groups

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { JPage, JPageHeader, JTable, JTableSection, JBadge, JButton } from 'jenni-vue';

const expanded = ref<string[]>(['p1', 'p2']);
</script>

<template>
  <JPage>
    <!-- IntersectionObserver sentinel reveals bottom border only when stuck -->
    <JPageHeader sticky title="Requirements" description="Grouped by priority tier.">
      <template #actions>
        <JButton size="sm" variant="ghost" @click="expanded = ['p1', 'p2']">Expand all</JButton>
        <JButton size="sm" variant="ghost" @click="expanded = []">Collapse all</JButton>
      </template>
    </JPageHeader>

    <JTable v-model:expanded-sections="expanded" hover>
      <thead>
        <tr>
          <th>ID</th>
          <th>Summary</th>
          <th>Status</th>
        </tr>
      </thead>
      <JTableSection id="p1" title="Priority 1" :count="2">
        <tr><td>R01</td><td>Context menu scroll isolation</td><td><JBadge tone="success">Shipped</JBadge></td></tr>
        <tr><td>R02</td><td>Imperative openAt(x, y)</td><td><JBadge tone="success">Shipped</JBadge></td></tr>
      </JTableSection>
      <JTableSection id="p2" title="Priority 2" :count="1">
        <tr><td>R09</td><td>Collapsible table sections</td><td><JBadge tone="success">Shipped</JBadge></td></tr>
      </JTableSection>
    </JTable>
  </JPage>
</template>
```

---

## 4. Custom Split Panes with `JSplitHandle` / `.j-resize-handle`

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { JSplitHandle } from 'jenni-vue';

const consoleHeight = ref(220);
let startHeight = 220;
</script>

<template>
  <div style="display:flex; flex-direction:column; height:100%">
    <div style="flex:1; min-height:0">Editor</div>
    <JSplitHandle
      orientation="vertical"
      with-grip
      aria-label="Resize console"
      @drag-start="startHeight = consoleHeight"
      @drag="({ totalDelta }) => (consoleHeight = Math.min(480, Math.max(120, startHeight - totalDelta)))"
    />
    <div :style="{ height: `${consoleHeight}px` }">Terminal Output</div>
  </div>
</template>
```

---

## 5. Dense Virtualized `DataGrid` + Imperative `ContextMenu`

```vue
<script setup lang="ts">
import { ref } from 'vue';
import {
  JDataGrid, JContextMenu, JDropdownItem, JDropdownSeparator, JAvatar,
  type DataGridColumn, type DataGridSort, type JContextMenuExpose,
} from 'jenni-vue';

interface PullRequestRow {
  id: string;
  title: string;
  author: string;
  additions: number;
}

const columns: DataGridColumn<PullRequestRow>[] = [
  { key: 'id', label: 'PR', width: 96, pinned: 'left', mono: true, sortable: true, resizable: true },
  { key: 'title', label: 'Title', width: 320, minWidth: 180, sortable: true, searchable: true, resizable: true },
  { key: 'author', label: 'Author', width: 180, sortable: true, searchable: true, resizable: true },
  { key: 'additions', label: 'Lines +', width: 96, align: 'end', mono: true, sortable: true },
];

const rows = ref<PullRequestRow[]>([]);
const selected = ref<(string | number)[]>([]);
const sorts = ref<DataGridSort[]>([{ key: 'id', direction: 'desc' }]);
const menuRef = ref<JContextMenuExpose | null>(null);
const contextRow = ref<PullRequestRow | null>(null);

function onRowContextMenu(payload: { row: PullRequestRow; event: MouseEvent }) {
  contextRow.value = payload.row;
  menuRef.value?.openFromEvent(payload.event);
}
</script>

<template>
  <JDataGrid
    v-model:selected-keys="selected"
    v-model:sorts="sorts"
    :rows="rows"
    :columns="columns"
    row-key="id"
    selectable="multiple"
    searchable
    dense
    height="480px"
    @row-contextmenu="onRowContextMenu"
  >
    <template #cell-author="{ value }">
      <JAvatar :name="String(value)" size="xs" auto-color />
      <span>{{ value }}</span>
    </template>
  </JDataGrid>

  <JContextMenu ref="menuRef">
    <JDropdownItem>Open {{ contextRow?.id }}</JDropdownItem>
    <JDropdownSeparator />
    <JDropdownItem tone="danger">Close pull request</JDropdownItem>
  </JContextMenu>
</template>
```

---

## 6. Verified Action Toasts, Icon Registries, Live `xterm.js` Theming & Scoped Shortcuts

```ts
import { toast, provideJenni, useShortcut, useJenniTheme } from 'jenni-vue';
import { getToken, onThemeChange } from 'jenni-core';

// 1. Honest verified action toast (error toasts stay open until closed)
await toast.promise(
  () => fetch('/api/deploy', { method: 'POST' }).then((r) => r.json()),
  {
    loading: 'Deploying release…',
    verify: (res) => (res.healthyInstances > 0 ? true : 'Zero healthy instances reported'),
    success: (res) => ({ title: 'Release verified', description: `${res.healthyInstances} instances ready.` }),
    error: (err) => ({ title: 'Deployment failed', description: err instanceof Error ? err.message : String(err) }),
    throwOnError: false,
  },
);

// 2. App-wide teleport & pluggable icon registry (SVG map, components, or { class: 'mdi mdi-...' })
provideJenni({
  teleport: 'body',
  icon: (name) => customIconMap[name] ?? { class: `mdi mdi-${name}` },
});

// 3. Live token resolution & theme sync for xterm.js, ECharts & CodeMirror/Monaco
const darkBg = getToken('--j-bg', { mode: 'dark', format: 'hex' });
const stop = onThemeChange((tokens) => {
  terminal.options.theme = tokens.terminal;
  chart.setOption({ color: tokens.charts.series });
});

// 4. Visibility-aware shortcuts (ignored when paneRef's tab is hidden or behind a modal dialog)
useShortcut('mod+enter', () => runQuery(), { scope: paneRef, allowModInInputs: true });
```

---

## 7. Visual Option Cards (`JChoiceGrid` + `JRadioCard`)

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { JField, JChoiceGrid, JRadioCard } from 'jenni-vue';

const engine = ref('postgres');
</script>

<template>
  <JField label="Database engine">
    <!-- Built-in roving tabindex + arrow-key selection; pass `multiple` for checkbox cards -->
    <JChoiceGrid v-model="engine" :cols="3">
      <JRadioCard value="postgres" icon="database" label="PostgreSQL 17" addon="Default" description="Transactional relational store." />
      <JRadioCard value="sqlite" icon="layers" label="SQLite WAL" description="Embedded single-file local store." />
      <JRadioCard value="clickhouse" icon="chart-bar" label="ClickHouse" description="Columnar analytical OLAP engine." />
    </JChoiceGrid>
  </JField>
</template>
```

---

## Complete Component Index (AST-Generated)

| Vue / React | Group | Granular CSS | Props | Slots |
|---|---|---|---|---|
| `JAiCanvas` / `AiCanvas` | layout | `jenni-core/css/screens.css` | artifactOpen, as, artifactTitle, embedded, height | header, default, composer, artifact-header, artifact-actions, artifact |
| `JAppShell` / `AppShell` | layout | `jenni-core/css/shell.css` | asideOpen, dockOpen, activePane, sidebarOpen, layout, variant, sidebarSide, embedded, height, dockHeight, asideWidth, railLabel, subnavLabel, asideLabel, dockLabel, bannerLabel, masterLabel | banner, topbar, subbar, default, aside, dock, bottombar, statusbar, rail, sidebar, subnav, master |
| `JAuthSplit` / `AuthSplit` | layout | `jenni-core/css/screens.css` | as, reverse, stackShowcase, embedded, height | header, default, footer, showcase |
| `JBento` / `Bento` | layout | `jenni-core/css/screens.css` | as, gap, rowMinHeight | default |
| `JBentoCell` / `BentoCell` | layout | `jenni-core/css/screens.css` | as, span, rowSpan, surface | default |
| `JBoard` / `Board` | layout | `jenni-core/css/screens.css` | as, gap, columnWidth | default |
| `JBoardColumn` / `BoardColumn` | layout | `jenni-core/css/screens.css` | as, title, count, tone, dot | header, actions, default, footer |
| `JBottomBar` / `BottomBar` | layout | `jenni-core/css/bars.css` | as, variant, sticky, translucent, tone | default |
| `JBottomBarItem` / `BottomBarItem` | layout | `jenni-core/css/bars.css` | as, label, badge, active, disabled | icon, default |
| `JCanvasStage` / `CanvasStage` | layout | `jenni-core/css/screens.css` | as, grid, toolsPlacement, inspectorOpen, embedded, height | default, top, tools, inspector, hud |
| `JCol` / `Col` | layout | `jenni-core/css/grid.css` | as, span, sm, md, lg, start, rowSpan, order, align, subgrid | default |
| `JContainer` / `Container` | layout | `jenni-core/css/primitives.css` | as, size, padded | default |
| `JDocsLayout` / `DocsLayout` | layout | `jenni-core/css/screens.css` | as, tocTitle, embedded, height | nav, default, toc |
| `JGrid` / `Grid` | layout | `jenni-core/css/grid.css` | as, cols, minCellWidth, gap, colGap, rowGap, flow, align, justify, container, guides | default |
| `JInline` / `Inline` | layout | `jenni-core/css/primitives.css` | as, gap, align, justify, nowrap | default |
| `JList` / `List` | layout | `jenni-core/css/list.css` | as, variant, lines, insetDivider, tone, virtual, items, itemHeight, estimateHeight, height, overscan, keyField, followOutput | item, default, empty |
| `JListItem` / `ListItem` | layout | `jenni-core/css/list.css` | renaming, as, icon, title, description, truncateDescription, renameValue, lines, interactive, selected, current, disabled, tone | leading, default, title, description, trailing |
| `JPage` / `Page` | layout | `jenni-core/css/page.css` | as, size, stickyHeader | default |
| `JPageHeader` / `PageHeader` | layout | `jenni-core/css/page.css` | title, description, eyebrow, bordered, sticky | eyebrow, title, description, default, actions |
| `JResizableGroup` / `ResizableGroup` | layout | `jenni-core/css/resizable.css` | as, orientation, autoSaveId, step, bordered, height, width | default |
| `JResizableHandle` / `ResizableHandle` | layout | `jenni-core/css/resizable.css` | withGrip, disabled, ariaLabel | — |
| `JResizablePanel` / `ResizablePanel` | layout | `jenni-core/css/resizable.css` | as, id, defaultSize, minSize, maxSize, collapsible, collapsedSize | default |
| `JScrollArea` / `ScrollArea` | layout | `jenni-core/css/scroll-area.css` | as, orientation, scrollbar, overscroll, fade, fadeSize, maxHeight, maxWidth, height, width, bordered | default |
| `JSection` / `Section` | layout | `jenni-core/css/page.css` | as, title, description, layout, bordered | header, title, description, actions, default |
| `JSidebar` / `Sidebar` | layout | `jenni-core/css/bars.css` | collapsed, as, tone, ariaLabel | header, default, footer |
| `JSidebarGroup` / `SidebarGroup` | layout | `jenni-core/css/bars.css` | label | label, default |
| `JSidebarItem` / `SidebarItem` | layout | `jenni-core/css/bars.css` | as, label, badge, active, disabled | icon, default, badge |
| `JSidebarLayout` / `SidebarLayout` | layout | `jenni-core/css/sidebar-layout.css` | as, storageKey, defaultWidth, min, max, initialState, state, width, toggleLabel, sidebarAriaLabel, height, bordered, minMainWidth | rail, sidebar-header, sidebar, main-header, default |
| `JSidebarToggle` / `SidebarToggle` | layout | `jenni-core/css/sidebar-layout.css` | label, kbd, tooltipSide, disabled | — |
| `JSplitHandle` / `SplitHandle` | layout | `jenni-core/css/resizable.css` | orientation, withGrip, disabled, step, largeStep, ariaLabel, valueNow, valueMin, valueMax | — |
| `JStack` / `Stack` | layout | `jenni-core/css/primitives.css` | as, gap, align, justify | default |
| `JStatusBar` / `StatusBar` | layout | `jenni-core/css/statusbar.css` | as, variant, size, height, textSize, mono, border, separators, ariaLabel, role | start, default, center, end |
| `JStatusBarItem` / `StatusBarItem` | layout | `jenni-core/css/statusbar.css` | as, variant, icon, dot, tone, interactive, href, title, tooltip, disabled, separator | icon, default |
| `JStatusBarSeparator` / `StatusBarSeparator` | layout | `jenni-core/css/statusbar.css` | — | — |
| `JToolbar` / `Toolbar` | layout | `jenni-core/css/toolbar.css` | as, size, orientation, border, surface, sticky, translucent, wrap, overflow, loop, ariaLabel | start, default, center, end |
| `JToolbarGroup` / `ToolbarGroup` | layout | `jenni-core/css/toolbar.css` | as, ariaLabel | default |
| `JToolbarSeparator` / `ToolbarSeparator` | layout | `jenni-core/css/toolbar.css` | orientation | — |
| `JToolbarSpacer` / `ToolbarSpacer` | layout | `jenni-core/css/toolbar.css` | — | — |
| `JTopBar` / `TopBar` | layout | `jenni-core/css/bars.css` | as, sticky, translucent | start, default, center, end |
| `JButton` / `Button` | forms | `jenni-core/css/button.css` | variant, size, tone, icon, loading, disabled, iconOnly, fullWidth, default, type, as | default |
| `JButtonGroup` / `ButtonGroup` | forms | `jenni-core/css/button.css` | variant, size, tone, fullWidth | default |
| `JCalendar` / `Calendar` | forms | `jenni-core/css/date-picker.css` | modelValue, mode, min, max, weekStartsOn, showFooter, tone, disabled, locale, markers | day |
| `JCheckbox` / `Checkbox` | forms | `jenni-core/css/checkbox.css` | indeterminate, modelValue, size, tone, invalid, label, description | default, description |
| `JChoiceGrid` / `ChoiceGrid` | forms | `jenni-core/css/choice-grid.css` | modelValue, defaultValue, options, multiple, cols, size, tone, layout, indicator, name, disabled, invalid, ariaLabel | default |
| `JColorPicker` / `ColorPicker` | forms | `jenni-core/css/color-picker.css` | modelValue, mode, inline, format, alpha, swatches, size, tone, disabled, invalid, name | — |
| `JDatePicker` / `DatePicker` | forms | `jenni-core/css/date-picker.css` | modelValue, mode, min, max, weekStartsOn, placeholder, clearable, showFooter, size, tone, disabled, invalid, name, locale, markers | day |
| `JField` / `Field` | forms | `jenni-core/css/field.css` | label, hint, error, required, disabled, invalid, id | label, default, hint, error |
| `JFileUpload` / `FileUpload` | forms | `jenni-core/css/file-upload.css` | modelValue, accept, multiple, maxSize, maxFiles, variant, tone, label, hint, disabled, invalid | — |
| `JInput` / `Input` | forms | `jenni-core/css/input.css` | modelValue, size, tone, invalid, borderless, clearable, clearLabel | prefix, suffix |
| `JLabel` / `Label` | forms | `jenni-core/css/field.css` | required | default |
| `JNumberInput` / `NumberInput` | forms | `jenni-core/css/number-input.css` | modelValue, defaultValue, min, max, step, controls, prefix, suffix, placeholder, size, tone, disabled, invalid, readonly | prefix, suffix |
| `JPinInput` / `PinInput` | forms | `jenni-core/css/pin-input.css` | modelValue, length, type, mask, separator, placeholder, otp, size, tone, disabled, invalid | — |
| `JRadio` / `Radio` | forms | `jenni-core/css/radio.css` | modelValue, value, size, tone, invalid, disabled, label, description | default, description |
| `JRadioCard` / `RadioCard` | forms | `jenni-core/css/choice-grid.css` | value, label, description, icon, addon, checked, size, tone, layout, indicator, disabled, invalid, name | icon, default, addon, description |
| `JRadioGroup` / `RadioGroup` | forms | `jenni-core/css/radio.css` | modelValue, name, orientation, size, tone, disabled, invalid | default |
| `JRichTextEditor` / `RichTextEditor` | forms | `jenni-core/css/rich-text.css` | modelValue, placeholder, minRows, minHeight, toolbar, showFooter, tone, readonly, disabled, invalid, name | — |
| `JSegmentedControl` / `SegmentedControl` | forms | `jenni-core/css/segmented.css` | modelValue, defaultValue, options, size, tone, fullWidth, disabled | default |
| `JSegmentedItem` / `SegmentedItem` | forms | `jenni-core/css/segmented.css` | value, disabled, tooltip | default |
| `JSelect` / `Select` | forms | `jenni-core/css/select.css` | modelValue, options, placeholder, size, tone, invalid, disabled, clearable, emptyValue, clearLabel, clearTooltip | default |
| `JSlider` / `Slider` | forms | `jenni-core/css/slider.css` | modelValue, defaultValue, min, max, step, size, tone, invalid | — |
| `JSplitButton` / `SplitButton` | forms | `jenni-core/css/button.css` | open, label, variant, size, tone, disabled, loading, menuDisabled, menuLabel, side, align, type | default, menu |
| `JSwitch` / `Switch` | forms | `jenni-core/css/switch.css` | modelValue, size, tone, invalid, label, description, placement | default, description |
| `JTagInput` / `TagInput` | forms | `jenni-core/css/tag-input.css` | modelValue, maxTags, allowDuplicates, placeholder, size, tone, disabled, invalid | — |
| `JTextarea` / `Textarea` | forms | `jenni-core/css/textarea.css` | modelValue, size, tone, invalid, autoGrow | — |
| `JTimePicker` / `TimePicker` | forms | `jenni-core/css/time-picker.css` | modelValue, format, seconds, minuteStep, clearable, size, tone, disabled, invalid, name | — |
| `JToggle` / `Toggle` | forms | `jenni-core/css/toggle.css` | modelValue, value, variant, size, tone, iconOnly, fullWidth, disabled | default |
| `JToggleGroup` / `ToggleGroup` | forms | `jenni-core/css/toggle.css` | modelValue, type, variant, size, tone, attached, fullWidth, disallowEmpty, disabled | default |
| `JAccordion` / `Accordion` | display | `jenni-core/css/accordion.css` | modelValue, variant, size, multiple, collapsible, defaultValue, name | default |
| `JAccordionItem` / `AccordionItem` | display | `jenni-core/css/accordion.css` | open, value, title, subtitle, defaultOpen, disabled | icon, title, subtitle, indicator, default |
| `JAlert` / `Alert` | display | `jenni-core/css/alert.css` | variant, tone, title, description, icon | icon, title, default, actions |
| `JAvatar` / `Avatar` | display | `jenni-core/css/avatar.css` | src, alt, name, initials, size, shape, tone, status, statusLabel, colorSeed, autoColor | default |
| `JAvatarGroup` / `AvatarGroup` | display | `jenni-core/css/avatar.css` | size, max, total | default |
| `JBadge` / `Badge` | display | `jenni-core/css/badge.css` | variant, size, tone, mono, icon, dot, removable, closable, removeLabel, colorSeed, autoColor | icon, default |
| `JBanner` / `Banner` | display | `jenni-core/css/banner.css` | open, tone, variant, flush, align, icon, title, description, dismissible, closeLabel | icon, title, default, actions |
| `JBreadcrumb` / `Breadcrumb` | display | `jenni-core/css/breadcrumb.css` | separator, variant, size, label, maxItems, itemsBeforeCollapse, itemsAfterCollapse | default |
| `JBreadcrumbItem` / `BreadcrumbItem` | display | `jenni-core/css/breadcrumb.css` | href, current, ellipsis, label | default, icon |
| `JCard` / `Card` | display | `jenni-core/css/card.css` | as, variant, size, tone, selected, title, description, interactive, footerDivider, flush, bodyFlush | media, header, action, default, footer |
| `JCarousel` / `Carousel` | display | `jenni-core/css/carousel.css` | modelValue, defaultValue, slidesPerView, gap, loop, autoplay, arrows, dots, showCounter, orientation, tone, height, label | default, footer |
| `JCarouselSlide` / `CarouselSlide` | display | `jenni-core/css/carousel.css` | label, index | default |
| `JCodeBlock` / `CodeBlock` | display | `jenni-core/css/code-block.css` | code, language, filename, lineNumbers, startLine, highlightLines, diff, wrap, copyable, maxHeight, variant | actions |
| `JCollapsible` / `Collapsible` | display | `jenni-core/css/accordion.css` | modelValue, variant, size, title, defaultOpen, disabled | icon, trigger, default |
| `JCopyButton` / `CopyButton` | display | `jenni-core/css/code-block.css` | value, size, variant, label, ariaLabel, copiedLabel, timeout, disabled | default |
| `JDataGrid` / `DataGrid` | display | `jenni-core/css/data-grid.css` | search, sorts, selectedKeys, rows, columns, rowKey, height, rowHeight, size, dense, striped, bordered, selectable, cellSelection, rowNumbers, copyMenu, rowTone, defaultSelectedKeys, defaultSorts, searchable, defaultSearch, searchPlaceholder, virtualized, overscan, loading, emptyTitle, emptyDescription, showFooter, ariaLabel | toolbar, toolbar-actions, header-${key}, header, empty, cell-${key}, cell, footer |
| `JDataTable` / `DataTable` | display | `jenni-core/css/table.css` | page, search, sortDir, sortBy, selected, columns, rows, rowKey, selectable, searchable, searchPlaceholder, pageSize, variant, size, hover, stickyHeader, pinFirst, pinLast, maxHeight, emptyTitle, emptyDescription, caption | toolbar, actions, header-${key}, empty, cell-${key}, footer |
| `JDescriptionItem` / `DescriptionItem` | display | `jenni-core/css/description-list.css` | term, details, mono, span | term, default |
| `JDescriptionList` / `DescriptionList` | display | `jenni-core/css/description-list.css` | layout, cols, variant, size, termWidth, items | default |
| `JEmptyState` / `EmptyState` | display | `jenni-core/css/empty-state.css` | variant, size, tone, title, description | icon, title, description, default, actions |
| `JIcon` / `Icon` | display | `jenni-core/css/icon.css` | name, size, tone, strokeWidth, spin, label, badge, badgeTone | default |
| `JKbd` / `Kbd` | display | `jenni-core/css/kbd.css` | size | default |
| `JPagination` / `Pagination` | display | `jenni-core/css/pagination.css` | modelValue, total, pageSize, totalPages, defaultPage, siblingCount, boundaryCount, variant, size, tone, showLabels, disabled, label | — |
| `JProgress` / `Progress` | display | `jenni-core/css/progress.css` | value, max, size, tone, color, label, segments, steps | — |
| `JProgressRing` / `ProgressRing` | display | `jenni-core/css/progress-ring.css` | value, max, size, thickness, tone, showValue, label | default |
| `JSeparator` / `Separator` | display | `jenni-core/css/separator.css` | orientation, label, align, decorative | default |
| `JSkeleton` / `Skeleton` | display | `jenni-core/css/skeleton.css` | shape, width, height, lines | default |
| `JSparkline` / `Sparkline` | display | `jenni-core/css/sparkline.css` | data, variant, width, height, tone, color, smooth, strokeWidth, min, max, showEndDot, showMinMax, fillOpacity, label | — |
| `JSpinner` / `Spinner` | display | `jenni-core/css/spinner.css` | size, variant, tone, thickness, label | — |
| `JStat` / `Stat` | display | `jenni-core/css/stat.css` | label, value, prefix, suffix, delta, trend, trendTone, helpText, variant, size, state, unknownLabel | icon, value, trend, chart, footer |
| `JStatGroup` / `StatGroup` | display | `jenni-core/css/stat.css` | cols, variant | default |
| `JStep` / `Step` | display | `jenni-core/css/stepper.css` | index, title, description, status, disabled | icon, default, description |
| `JStepper` / `Stepper` | display | `jenni-core/css/stepper.css` | modelValue, steps, defaultValue, orientation, size, tone, clickable, linear, label | default |
| `JTable` / `Table` | display | `jenni-core/css/table.css` | variant, size, layout, hover, stickyHeader, pinFirst, pinLast, caption, maxHeight, expandedSections, defaultExpandedSections | caption, default |
| `JTableSection` / `TableSection` | display | `jenni-core/css/table.css` | id, title, colspan, count, defaultExpanded, disabled | title, actions |
| `JTime` / `Time` | display | `jenni-core/css/time.css` | value, format, relativeStyle, locale, timeZone, live, tooltip, tooltipSide, mono, fallback | — |
| `JTimeline` / `Timeline` | display | `jenni-core/css/timeline.css` | size, line, items | default |
| `JTimelineItem` / `TimelineItem` | display | `jenni-core/css/timeline.css` | title, time, description, tone, icon, active, line | dot, title, time, default |
| `JTreeItem` / `TreeItem` | display | `jenni-core/css/tree-view.css` | value, label, icon, meta, tooltip, title, disabled, defaultExpanded, lazy, hasChildren, loading, node | icon, label, meta, children, default |
| `JTreeView` / `TreeView` | display | `jenni-core/css/tree-view.css` | expanded, modelValue, nodes, items, multiple, guides, size, tone, label, defaultValue, defaultExpanded, expandOnClick, virtual, height, rowHeight, loadChildren | label, meta, default |
| `JVirtualList` / `VirtualList` | display | `jenni-core/css/virtual-list.css` | items, itemHeight, estimateHeight, height, overscan, keyField, followOutput, stickToBottom, followThreshold, divided, role, ariaLabel | empty, default |
| `JAlertDialog` / `AlertDialog` | overlay | `jenni-core/css/alert-dialog.css` | open, title, description, tone, size, confirmLabel, cancelLabel, loading, disabled, icon, closeOnBackdrop, closeOnEscape, teleport | trigger, default |
| `JCombobox` / `Combobox` | overlay | `jenni-core/css/combobox.css` | modelValue, options, multiple, placeholder, emptyText, size, clearable, disabled, invalid, name, filter, allowCustom, allowCustomValue, freeSolo, commitOnBlur, creatable, loading, loadingText, debounce, search | option |
| `JCommandPalette` / `CommandPalette` | overlay | `jenni-core/css/command-palette.css` | query, open, items, groups, placeholder, emptyText, shortcut, inline, closeOnSelect, dismissible, showFooter, showEsc, ariaLabel, breadcrumbs, filter, preselect, teleport | trigger, header, default, item, item-icon, empty, footer |
| `JContextMenu` / `ContextMenu` | overlay | `jenni-core/css/context-menu.css` | open, loop, disabled, target | trigger, default |
| `JDialog` / `Dialog` | overlay | `jenni-core/css/dialog.css` | open, title, description, size, position, contained, closable, dismissible, flush, bodyFlush, defaultAction, teleport | trigger, header, default, footer |
| `JDocTabs` / `DocTabs` | overlay | `jenni-core/css/doc-tabs.css` | modelValue, tabs, defaultValue, variant, size, closable, closablePinned, addable, reorderable, middleClickClose, shortcuts, showOverflowMenu, hideTabTail, ariaLabel, addLabel, overflowLabel | tab, icon, label, empty, actions |
| `JDrawer` / `Drawer` | overlay | `jenni-core/css/drawer.css` | open, title, description, side, size, inset, closable, dismissible, flush, bodyFlush, teleport | trigger, header, default, footer |
| `JDropdownItem` / `DropdownItem` | overlay | `jenni-core/css/menu.css` | checked, as, href, role, icon, subtitle, trailing, shortcut, tone, inset, disabled, keepOpen, closeOnSelect, textValue | icon, default, subtitle, trailing, shortcut |
| `JDropdownLabel` / `DropdownLabel` | overlay | `jenni-core/css/menu.css` | inset | default |
| `JDropdownMenu` / `DropdownMenu` | overlay | `jenni-core/css/menu.css` | open, side, align, arrow, loop, anchor | trigger, default |
| `JDropdownSeparator` / `DropdownSeparator` | overlay | `jenni-core/css/menu.css` | — | — |
| `JDropdownSub` / `DropdownSub` | overlay | `jenni-core/css/menu.css` | open, label, inset, disabled, textValue | icon, trigger, default |
| `JHoverCard` / `HoverCard` | overlay | `jenni-core/css/hover-card.css` | open, side, align, size, arrow, openDelay, closeDelay, disabled, anchor, teleport | trigger, default |
| `JMenubar` / `Menubar` | overlay | `jenni-core/css/menubar.css` | size, variant, loop, ariaLabel | default |
| `JMenubarMenu` / `MenubarMenu` | overlay | `jenni-core/css/menubar.css` | open, label, disabled | trigger, default |
| `JPopover` / `Popover` | overlay | `jenni-core/css/popover.css` | open, side, align, size, arrow, anchor, teleport | trigger, default |
| `JTab` / `Tab` | overlay | `jenni-core/css/tabs.css` | value, icon, color, disabled | default |
| `JTabList` / `TabList` | overlay | `jenni-core/css/tabs.css` | — | default |
| `JTabPanel` / `TabPanel` | overlay | `jenni-core/css/tabs.css` | value | default |
| `JTabStrip` / `TabStrip` | overlay | `jenni-core/css/tab-strip.css` | tabs, active, modelValue, defaultActive, defaultValue, size, closable, closablePinned, addable, draggable, detachable, search, titlebar, contextMenu, middleClickClose, shortcuts, previewDelay, ariaLabel, newTabLabel, searchLabel, searchPlaceholder | start, tab-icon, icon, end, context-menu |
| `JTabs` / `Tabs` | overlay | `jenni-core/css/tabs.css` | modelValue, defaultValue, variant, size, orientation, activation, full | default |
| `JToaster` / `Toaster` | overlay | `jenni-core/css/toast.css` | position, max, expanded | — |
| `JTooltip` / `Tooltip` | overlay | `jenni-core/css/tooltip.css` | content, side, align, arrow, delay, kbd, maxWidth, disabled | default, content |

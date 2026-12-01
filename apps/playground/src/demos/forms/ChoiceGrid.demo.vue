<script lang="ts">
export const meta = {
  name: 'Choice Grid',
  group: 'Forms',
  order: 12.5,
  description: 'Visual option cards with leading icons, descriptions, and WAI-ARIA arrow-key navigation.',
  status: 'stable',
};
</script>

<script setup lang="ts">
import { ref } from 'vue';
import { DemoSection, DemoCode } from '@/kit';
import { JChoiceGrid, JField, JRadioCard, JStack, type ChoiceCardOption } from 'jenni-vue';

const computeTier = ref<string>('balanced');
const region = ref<string>('eu-north');
const capabilities = ref<string[]>(['backups', 'tls']);
const sizeChoice = ref<string>('md');

const tierOptions: ChoiceCardOption[] = [
  {
    value: 'shared',
    label: 'Shared CPU',
    addon: '$8 / mo',
    description: '2 vCPU, 2 GB RAM. Ideal for lightweight previews and staging.',
    icon: 'cloud',
  },
  {
    value: 'balanced',
    label: 'Balanced NVMe',
    addon: '$24 / mo',
    description: '4 dedicated vCPU, 8 GB RAM, low-jitter local NVMe storage.',
    icon: 'cpu',
  },
  {
    value: 'high-mem',
    label: 'Memory Optimized',
    addon: '$64 / mo',
    description: '8 dedicated vCPU, 32 GB ECC RAM for in-memory caches and analytics.',
    icon: 'server',
  },
];

const capabilityOptions: ChoiceCardOption[] = [
  {
    value: 'backups',
    label: 'Point-in-time recovery',
    description: 'Continuous WAL streaming with 14-day retention.',
    icon: 'database',
  },
  {
    value: 'tls',
    label: 'Mutual TLS',
    description: 'Client certificate verification on every ingress edge.',
    icon: 'shield-check',
  },
  {
    value: 'metrics',
    label: 'Telemetry stream',
    description: 'Sub-second Prometheus & OpenTelemetry push export.',
    icon: 'activity',
  },
];

const html = `<div class="j-choice-grid" data-cols="3" role="radiogroup" aria-label="Deployment tier">
  <button type="button" role="radio" aria-checked="true" data-checked="" class="j-radio-card" data-value="balanced">
    <span class="j-radio-card__icon" aria-hidden="true"><svg viewBox="0 0 24 24">…</svg></span>
    <span class="j-radio-card__body">
      <span class="j-radio-card__header">
        <span class="j-radio-card__title">Balanced NVMe</span>
        <span class="j-radio-card__addon">$24 / mo</span>
      </span>
      <span class="j-radio-card__description">4 dedicated vCPU, 8 GB RAM.</span>
    </span>
    <span class="j-radio-card__indicator" aria-hidden="true"></span>
  </button>
</div>`;
</script>

<template>
  <DemoSection
    title="Radio Cards (Single Select)"
    description="Roving tabindex + ArrowRight/ArrowDown/ArrowLeft/ArrowUp/Home/End selection."
  >
    <JStack gap="related">
      <JChoiceGrid v-model="computeTier" :options="tierOptions" :cols="3" aria-label="Compute tier" />
      <span style="color: var(--j-fg-muted); font-size: var(--j-text-xs)">
        Selected tier: <code>{{ computeTier }}</code>
      </span>
    </JStack>
  </DemoSection>

  <DemoSection
    title="Vertical Tile Layout"
    description="Compact icon-over-label tiles without trailing radio circles when indicator is false."
  >
    <JField label="Primary region">
      <JChoiceGrid v-model="region" layout="vertical" :cols="4" :indicator="false">
        <JRadioCard value="eu-north" icon="globe" label="Stockholm" description="eu-north-1 · 6 ms" />
        <JRadioCard value="eu-central" icon="globe" label="Frankfurt" description="eu-central-1 · 14 ms" />
        <JRadioCard value="us-east" icon="globe" label="Virginia" description="us-east-1 · 82 ms" />
        <JRadioCard value="ap-northeast" icon="globe" label="Tokyo" description="ap-northeast-1 · 168 ms" disabled />
      </JChoiceGrid>
    </JField>
  </DemoSection>

  <DemoSection
    title="Multi-Select Checkbox Cards"
    description="Set multiple to switch cards to role='checkbox': arrow keys rove focus and Space/Enter toggles."
  >
    <JStack gap="related">
      <JChoiceGrid
        v-model="capabilities"
        multiple
        :options="capabilityOptions"
        :cols="3"
        tone="success"
        aria-label="Add-on capabilities"
      />
      <span style="color: var(--j-fg-muted); font-size: var(--j-text-xs)">
        Enabled: <code>{{ capabilities.join(', ') || 'none' }}</code>
      </span>
    </JStack>
  </DemoSection>

  <DemoSection title="Sizes" description="sm, md (default), and lg scale icon tiles, typography, and padding with --j-density.">
    <JStack gap="field">
      <JChoiceGrid
        v-for="s in (['sm', 'md', 'lg'] as const)"
        :key="s"
        v-model="sizeChoice"
        :size="s"
        :cols="3"
        :aria-label="`Size ${s}`"
      >
        <JRadioCard value="sm" icon="layers" :label="`${s.toUpperCase()} — Compact`" />
        <JRadioCard value="md" icon="zap" :label="`${s.toUpperCase()} — Standard`" />
        <JRadioCard value="lg" icon="lock" :label="`${s.toUpperCase()} — Isolated`" />
      </JChoiceGrid>
    </JStack>
  </DemoSection>

  <DemoSection title="Plain HTML">
    <DemoCode lang="html" :code="html" />
  </DemoSection>
</template>

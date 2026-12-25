<script lang="ts">
  import { getFileExtension } from '../../file-tree.ts';

  const {
    selectedPath,
    openTabs,
    openPanels,
  }: {
    selectedPath: string;
    openTabs: number;
    openPanels: number;
  } = $props();

  let mode = $state<'view' | 'data'>('data');

  const normalized = $derived(
    selectedPath.startsWith('./') ? selectedPath.slice(2) : selectedPath
  );
  const filename = $derived(normalized.split('/').pop() ?? normalized);
  const extension = $derived(getFileExtension(filename));

  const typeLabel = $derived.by(() => {
    switch (extension) {
      case 'md':
        return 'Markdown document';
      case 'svelte':
        return 'Svelte component';
      case 'ts':
        return 'TypeScript module';
      case 'json':
        return 'JSON file';
      default:
        return `${extension || 'Plain'} file`;
    }
  });

  const dataRows = $derived([
    ['Internal name', normalized],
    ['Type', typeLabel],
    ['Extension', extension || '—'],
  ]);

  const viewRows = $derived([
    ['Open documents', String(openTabs)],
    ['Dock panels', String(openPanels)],
    ['Content', typeLabel],
    ['Renderer', extension === 'md' ? 'Markdown' : 'Source / preview'],
  ]);
</script>

<div class="fc-property-view">
  <div class="fc-property-grid" role="tabpanel" aria-label={mode}>
    <div class="fc-property-section">
      {mode === 'data' ? 'Base' : 'View'}
    </div>
    {#each mode === 'data' ? dataRows : viewRows as [label, value] (label)}
      <div class="fc-property-row">
        <span class="fc-property-label">{label}</span>
        <span class="fc-property-value" title={value}>{value}</span>
      </div>
    {/each}
  </div>
  <div class="fc-property-tabs" role="tablist" aria-label="Property editor">
    <button
      type="button"
      role="tab"
      aria-selected={mode === 'view'}
      onclick={() => (mode = 'view')}
    >
      View
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={mode === 'data'}
      onclick={() => (mode = 'data')}
    >
      Data
    </button>
  </div>
</div>

<script lang="ts">
  import pkg from '../../../../package.json' with { type: 'json' };
  import FcIcon from './fc-icon.svelte';

  const { open, onclose }: { open: boolean; onclose: () => void } = $props();

  let closeButton: HTMLButtonElement | undefined = $state();

  $effect(() => {
    if (open && closeButton) {
      closeButton.focus();
    }
  });
</script>

<svelte:window
  onkeydown={(e) => {
    if (open && e.key === 'Escape') {
      onclose();
    }
  }}
/>

{#if open}
  <div
    class="fc-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) onclose();
    }}
  >
    <div
      class="fc-about-dialog"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      aria-labelledby="fc-about-title"
    >
      <div class="fc-about-header">
        <div class="fc-about-logo" aria-hidden="true">
          <FcIcon name="workbench" size={30} />
        </div>
        <div>
          <h2 id="fc-about-title">svelte-tiler</h2>
          <p class="fc-about-version">Version {pkg.version}</p>
        </div>
      </div>

      <div class="fc-about-body">
        <p>
          {pkg.description} It provides a serializable tile tree, type-safe
          model extension, and drag-and-drop powered by
          <strong>@x0k/svelte-dnd</strong>.
        </p>
        <p class="fc-about-note">
          This documentation workspace uses svelte-tiler with window chrome
          inspired by FreeCAD's Qt dock widget interface.
        </p>

        <dl class="fc-about-facts">
          <div>
            <dt>Library</dt>
            <dd>svelte-tiler {pkg.version}</dd>
          </div>
          <div>
            <dt>License</dt>
            <dd>{pkg.license}</dd>
          </div>
          <div>
            <dt>Layout engine</dt>
            <dd>Serializable tile tree + @x0k/svelte-dnd</dd>
          </div>
        </dl>
      </div>

      <div class="fc-about-actions">
        <button
          type="button"
          class="fc-btn fc-btn-primary"
          bind:this={closeButton}
          onclick={onclose}
        >
          Close
        </button>
      </div>
    </div>
  </div>
{/if}

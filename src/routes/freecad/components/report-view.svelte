<script lang="ts">
  export type LogEntry = {
    id: number;
    time?: string;
    text: string;
  };

  const { entries }: { entries: LogEntry[] } = $props();

  let listEl: HTMLDivElement | undefined;

  $effect(() => {
    const count = entries.length;
    if (count > 0 && listEl) {
      listEl.scrollTop = listEl.scrollHeight;
    }
  });
</script>

<div class="fc-report" role="log" aria-label="Report view" bind:this={listEl}>
  {#each entries as entry (entry.id)}
    <div class="fc-report-line">
      {#if entry.time}
        <span class="fc-report-time">{entry.time}</span>
      {/if}
      <span>{entry.text}</span>
    </div>
  {/each}
</div>

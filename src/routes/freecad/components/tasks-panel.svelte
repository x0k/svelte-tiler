<script lang="ts" module>
  import type { FcIconName } from './fc-icon.svelte';

  export type TaskItem = {
    id: string;
    label: string;
    icon: FcIconName;
    active?: boolean;
    hint?: string;
    onSelect: () => void;
  };

  export type TaskSection = {
    id: string;
    title: string;
    icon: FcIconName;
    items: TaskItem[];
  };
</script>

<script lang="ts">
  import FcIcon from './fc-icon.svelte';

  const { sections }: { sections: TaskSection[] } = $props();

  let openSections = $state<Record<string, boolean>>({ documents: true });
</script>

<div class="fc-tasks">
  {#each sections as section (section.id)}
    <div class="fc-task-section">
      <button
        type="button"
        class="fc-task-header"
        aria-expanded={Boolean(openSections[section.id])}
        onclick={() => {
          openSections = {
            ...openSections,
            [section.id]: !openSections[section.id],
          };
        }}
      >
        <FcIcon name={section.icon} size={19} />
        <span class="fc-task-header-title">{section.title}</span>
        <span class="fc-task-chevron">
          <FcIcon
            name={openSections[section.id] ? 'chevron-up' : 'chevron-down'}
            size={14}
          />
        </span>
      </button>
      {#if openSections[section.id]}
        <div class="fc-task-items">
          {#each section.items as item (item.id)}
            <button
              type="button"
              class="fc-task-item"
              data-active={item.active ? 'true' : undefined}
              title={item.hint}
              onclick={item.onSelect}
            >
              <FcIcon name={item.icon} size={18} />
              <span class="fc-task-item-label">{item.label}</span>
              {#if item.active}
                <FcIcon name="check" size={15} className="fc-task-check" />
              {/if}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/each}
</div>

<script lang="ts" module>
  export type FcIconName =
    | 'doc'
    | 'folder'
    | 'folder-open'
    | 'file'
    | 'file-code'
    | 'file-json'
    | 'component'
    | 'copy'
    | 'playground'
    | 'refresh'
    | 'panel-right'
    | 'float'
    | 'close'
    | 'close-all'
    | 'check'
    | 'chevron-right'
    | 'chevron-down'
    | 'chevron-up'
    | 'workbench'
    | 'gear'
    | 'cube'
    | 'tree'
    | 'info'
    | 'theme';

  export function fcFileIconName(filename: string): FcIconName {
    const extension = filename.includes('.')
      ? filename.slice(filename.lastIndexOf('.') + 1).toLowerCase()
      : '';
    switch (extension) {
      case 'md':
        return 'doc';
      case 'json':
        return 'file-json';
      case 'svelte':
        return 'component';
      case 'ts':
      case 'js':
      case 'css':
        return 'file-code';
      default:
        return 'file';
    }
  }
</script>

<script lang="ts">
  let {
    name,
    size = 16,
    className = '',
  }: { name: FcIconName; size?: number; className?: string } = $props();
</script>

<svg
  class="fc-icon {className}"
  width={size}
  height={size}
  viewBox="0 0 16 16"
  aria-hidden="true"
  focusable="false"
>
  {#if name === 'doc'}
    <path
      d="M3.5 1.5h6l3 3v10h-9z"
      fill="#e4e9ee"
      stroke="#354250"
      stroke-width="1"
    />
    <path d="M9.5 1.5v3h3" fill="#9cb4cb" stroke="#354250" stroke-width="1" />
    <circle cx="7.5" cy="9.5" r="2.5" fill="#2f6fb5" />
    <path d="M6.1 9.5h2.8M7.5 8.1v2.8" stroke="#f0f4f8" stroke-width="1.1" />
  {:else if name === 'folder'}
    <path
      d="M1.5 4.2h4.3l1.3 1.5h7.4v7.6h-13z"
      fill="#d7ae35"
      stroke="#695117"
      stroke-width="1"
    />
    <path d="M1.5 4.2h4.3l1.3 1.5h7.4v1.2H1.5z" fill="#ecc656" />
  {:else if name === 'folder-open'}
    <path
      d="M1.5 4.2h4.3l1.3 1.5h7.4v1.3h-13z"
      fill="#d7ae35"
      stroke="#695117"
      stroke-width="1"
    />
    <path
      d="M2.2 7h12.6l-1.6 6.4H1.2z"
      fill="#ecc656"
      stroke="#695117"
      stroke-width="1"
    />
  {:else if name === 'file'}
    <path
      d="M3.5 1.5h6l3 3v10h-9z"
      fill="#eef1f4"
      stroke="#4a5663"
      stroke-width="1"
    />
    <path d="M9.5 1.5v3h3" fill="#b8c6d4" stroke="#4a5663" stroke-width="1" />
    <path
      d="M5.5 7h5M5.5 9.2h5M5.5 11.4h3.4"
      stroke="#71808f"
      stroke-width="1"
    />
  {:else if name === 'file-code'}
    <path
      d="M3 1.5h6.5l3 3v10H3z"
      fill="#e8edf2"
      stroke="#3d4a57"
      stroke-width="1"
    />
    <path d="M9.5 1.5v3h3" fill="#a9bccd" stroke="#3d4a57" stroke-width="1" />
    <path
      d="M6.4 7.2L4.4 9.5l2 2.3M9.4 7.2l2 2.3-2 2.3"
      fill="none"
      stroke="#366fa8"
      stroke-width="1.2"
      stroke-linecap="round"
    />
  {:else if name === 'file-json'}
    <path
      d="M3 1.5h6.5l3 3v10H3z"
      fill="#eee9da"
      stroke="#4b4638"
      stroke-width="1"
    />
    <path d="M9.5 1.5v3h3" fill="#c9be9d" stroke="#4b4638" stroke-width="1" />
    <path
      d="M6.2 7.2c-.9 0-1 .5-1 1.2 0 .7-.2 1-.8 1.3.6.3.8.6.8 1.3 0 .7.1 1.2 1 1.2M9.8 7.2c.9 0 1 .5 1 1.2 0 .7.2 1 .8 1.3-.6.3-.8.6-.8 1.3 0 .7-.1 1.2-1 1.2"
      fill="none"
      stroke="#b48728"
      stroke-width="1.1"
      stroke-linecap="round"
    />
  {:else if name === 'component'}
    <path
      d="M3 1.5h6.5l3 3v10H3z"
      fill="#f2ede8"
      stroke="#4c4137"
      stroke-width="1"
    />
    <path d="M9.5 1.5v3h3" fill="#d3bfa8" stroke="#4c4137" stroke-width="1" />
    <path
      d="M9.8 7.4c-.5-.5-1.2-.8-2-.8-1.2 0-2 .6-2 1.4 0 2 4 1.1 4 3 0 .8-.9 1.4-2.2 1.4-.9 0-1.7-.3-2.2-.8"
      fill="none"
      stroke="#d2542d"
      stroke-width="1.3"
      stroke-linecap="round"
    />
  {:else if name === 'copy'}
    <rect
      x="5.5"
      y="1.8"
      width="8"
      height="9.5"
      fill="#dbe3ea"
      stroke="#46525e"
    />
    <rect
      x="2.5"
      y="4.8"
      width="8"
      height="9.5"
      fill="#f2f4f6"
      stroke="#46525e"
    />
    <path d="M4.5 7.4h4.5M4.5 9.4h4.5M4.5 11.4h3" stroke="#7a8794" />
  {:else if name === 'playground'}
    <rect
      x="2"
      y="2.8"
      width="12"
      height="10.4"
      fill="#eceff2"
      stroke="#3c4752"
    />
    <rect
      x="2"
      y="2.8"
      width="12"
      height="2.9"
      fill="#3c6d9f"
      stroke="#3c4752"
    />
    <path d="M6.6 7.2l3.6 2.1-3.6 2.1z" fill="#5c9c58" />
  {:else if name === 'refresh'}
    <path
      d="M12.6 8.2a4.7 4.7 0 1 1-1.4-3.5"
      fill="none"
      stroke="#77b06f"
      stroke-width="1.8"
      stroke-linecap="round"
    />
    <path d="M11.4 1.7v3.5H7.9z" fill="#77b06f" />
  {:else if name === 'panel-right'}
    <rect
      x="1.5"
      y="2.5"
      width="13"
      height="11"
      fill="#4b4b4b"
      stroke="#1e1e1e"
    />
    <rect x="9.5" y="3.5" width="4" height="9" fill="#4f8ac7" />
    <path d="M9 3.5v9" stroke="#1e1e1e" />
  {:else if name === 'float'}
    <rect x="2" y="2" width="9.5" height="8" fill="#6c7681" stroke="#20252a" />
    <rect
      x="4.5"
      y="5"
      width="9.5"
      height="8"
      fill="#d7dee5"
      stroke="#20252a"
    />
    <rect x="4.5" y="5" width="9.5" height="2.2" fill="#4a79aa" />
  {:else if name === 'close'}
    <path
      d="M4 4l8 8M12 4l-8 8"
      stroke="currentColor"
      stroke-width="1.4"
      stroke-linecap="round"
    />
  {:else if name === 'close-all'}
    <path
      d="M2.8 2.8l4.4 4.4M7.2 2.8L2.8 7.2M8.8 8.8l4.4 4.4M13.2 8.8l-4.4 4.4"
      stroke="currentColor"
      stroke-width="1.3"
      stroke-linecap="round"
    />
  {:else if name === 'check'}
    <path
      d="M2.8 8.2l3.2 3.2 7-7.2"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
    />
  {:else if name === 'chevron-right'}
    <path
      d="M6 3.5l4.5 4.5L6 12.5"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
    />
  {:else if name === 'chevron-down'}
    <path
      d="M3.5 6L8 10.5 12.5 6"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
    />
  {:else if name === 'chevron-up'}
    <path
      d="M3.5 10L8 5.5 12.5 10"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
    />
  {:else if name === 'workbench'}
    <path
      d="M8 1.4l5.7 3.1v7L8 14.6l-5.7-3.1v-7z"
      fill="#315d8c"
      stroke="#172433"
    />
    <path d="M2.3 4.5L8 7.6l5.7-3.1L8 1.4z" fill="#ecc150" stroke="#172433" />
    <path d="M2.3 4.5L8 7.6v7l-5.7-3.1z" fill="#4d8bc8" stroke="#172433" />
    <path d="M13.7 4.5L8 7.6v7l5.7-3.1z" fill="#2f6ca6" stroke="#172433" />
  {:else if name === 'gear'}
    <path
      d="M8 1.3l1.3 1.5 2-.4.5 2 1.8 1.1-1 1.8 1 1.8-1.8 1.1-.5 2-2-.4L8 14.7l-1.3-1.5-2 .4-.5-2-1.8-1.1 1-1.8-1-1.8 1.8-1.1.5-2 2 .4z"
      fill="#d5a440"
      stroke="#695016"
    />
    <circle cx="8" cy="8" r="2.2" fill="#3a3a3a" stroke="#695016" />
  {:else if name === 'cube'}
    <path
      d="M8 1.8l5.2 2.9v6.4L8 14l-5.2-2.9V4.7z"
      fill="#d5dde5"
      stroke="#33404d"
    />
    <path d="M2.8 4.7L8 7.6l5.2-2.9L8 1.8z" fill="#e8bf52" stroke="#33404d" />
    <path d="M2.8 4.7L8 7.6V14l-5.2-2.9z" fill="#4d88c4" stroke="#33404d" />
    <path d="M13.2 4.7L8 7.6V14l5.2-2.9z" fill="#34649a" stroke="#33404d" />
  {:else if name === 'tree'}
    <path
      d="M5 3.2h5M4.2 4.6v7.2h3.2M7.5 7.2h2"
      stroke="#8d98a4"
      stroke-width="1.1"
      fill="none"
    />
    <rect
      x="1.5"
      y="1.8"
      width="4"
      height="3"
      fill="#4f8ac7"
      stroke="#1e2a36"
    />
    <rect
      x="8.6"
      y="5.6"
      width="4.2"
      height="3"
      fill="#e2b84b"
      stroke="#4c3d16"
    />
    <rect
      x="7.2"
      y="9.8"
      width="4.5"
      height="3.2"
      fill="#7bb06a"
      stroke="#33471c"
    />
  {:else if name === 'info'}
    <circle cx="8" cy="8" r="6.2" fill="#3f7fbf" stroke="#1d3b5c" />
    <path d="M8 7v4" stroke="#fff" stroke-width="1.6" />
    <circle cx="8" cy="4.9" r="0.9" fill="#fff" />
  {:else if name === 'theme'}
    <circle
      cx="8"
      cy="8"
      r="5.8"
      fill="none"
      stroke="currentColor"
      stroke-width="1.4"
    />
    <path d="M8 2.2a5.8 5.8 0 0 1 0 11.6z" fill="currentColor" />
  {/if}
</svg>

<style>
  .fc-icon {
    display: block;
    flex-shrink: 0;
  }
</style>

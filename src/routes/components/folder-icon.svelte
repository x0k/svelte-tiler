<script lang="ts" module>
  import type { Component } from 'svelte';
  import Folder from '~icons/codicon/folder';
  import FolderOpen from '~icons/codicon/folder-opened';
  import MaterialIconThemeFolderComponents from '~icons/material-icon-theme/folder-components';
  import MaterialIconThemeFolderComponentsOpen from '~icons/material-icon-theme/folder-components-open';
  import MaterialIconThemeFolderDocs from '~icons/material-icon-theme/folder-docs';
  import MaterialIconThemeFolderDocsOpen from '~icons/material-icon-theme/folder-docs-open';
  import MaterialIconThemeFolderExamples from '~icons/material-icon-theme/folder-examples';
  import MaterialIconThemeFolderExamplesOpen from '~icons/material-icon-theme/folder-examples-open';
  import MaterialIconThemeFolderLib from '~icons/material-icon-theme/folder-lib';
  import MaterialIconThemeFolderLibOpen from '~icons/material-icon-theme/folder-lib-open';
  import MaterialIconThemeFolderShared from '~icons/material-icon-theme/folder-shared';
  import MaterialIconThemeFolderSharedOpen from '~icons/material-icon-theme/folder-shared-open';
  import MaterialIconThemeFolderTarget from '~icons/material-icon-theme/folder-target';
  import MaterialIconThemeFolderTargetOpen from '~icons/material-icon-theme/folder-target-open';
  import MaterialIconThemeFolderUi from '~icons/material-icon-theme/folder-ui';
  import MaterialIconThemeFolderUiOpen from '~icons/material-icon-theme/folder-ui-open';

  const icons: Record<string, [Component, Component]> = {
    components: [
      MaterialIconThemeFolderComponents,
      MaterialIconThemeFolderComponentsOpen,
    ],
    lib: [MaterialIconThemeFolderLib, MaterialIconThemeFolderLibOpen],
    dnd: [MaterialIconThemeFolderTarget, MaterialIconThemeFolderTargetOpen],
    docs: [MaterialIconThemeFolderDocs, MaterialIconThemeFolderDocsOpen],
    shared: [MaterialIconThemeFolderShared, MaterialIconThemeFolderSharedOpen],
    tiles: [MaterialIconThemeFolderUi, MaterialIconThemeFolderUiOpen],
    examples: [
      MaterialIconThemeFolderExamples,
      MaterialIconThemeFolderExamplesOpen,
    ],
  };
  const defaultIcons = [Folder, FolderOpen];
</script>

<script lang="ts">
  const { name, open }: { name: string; open: boolean } = $props();

  const Icon = $derived((icons[name] ?? defaultIcons)[open ? 1 : 0]);
</script>

<Icon />

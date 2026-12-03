<script setup lang="ts">
import { computed } from 'vue';
import {
  BlockDiagramModel,
  BlockDiagramSvgRenderer,
  ViBlockDiagram,
  type ViFile,
} from '@tomsoftware/vi-lib';

const props = defineProps<{
  vi: ViFile | null;
}>();

const rootModel = computed(() => {
  if (props.vi == null) {
    return null;
  }
  const diagram = new ViBlockDiagram(props.vi);
  return BlockDiagramModel.fromHeapTree(diagram.tree, props.vi.getDFDS());
});

const diagramSvg = computed(() => {
  return rootModel.value == null
    ? ''
    : BlockDiagramSvgRenderer.renderModel(rootModel.value);
});

function downloadSvg(): void {
  if (diagramSvg.value.length === 0) {
    return;
  }

  const blob = new Blob([diagramSvg.value], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const viName = props.vi?.fileName.asAscii ?? 'block-diagram';
  const safeName = viName.replace(/[\\/]/g, '_').replace(/\.vi$/i, '') || 'block-diagram';

  link.href = url;
  link.download = `${safeName}.svg`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
</script>

<template>
  <div>
    <div v-if="diagramSvg" class="diagram-toolbar">
      <button
        class="download-button"
        type="button"
        title="Download"
        aria-label="Download SVG"
        @click="downloadSvg"
      >
        ⬇
      </button>
    </div>
    <div v-if="diagramSvg" class="block-diagram" v-html="diagramSvg" />
    <div v-else>No Block Diagram.</div>
  </div>
</template>

<style scoped>
.diagram-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  padding: 0.25rem 0.5rem;
  background: #333;
}

.download-button {
  background-color: #555;
  border: 1px solid #888;
  color: #fff;
  padding: 4px 8px;
  border-radius: 3px;
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
}

.download-button:hover {
  background-color: #666;
}

.block-diagram {
  min-width: 320px;
  overflow: auto;
  background: #fff;
}

.block-diagram :deep(svg) {
  display: block;
  min-width: 100%;
}
</style>

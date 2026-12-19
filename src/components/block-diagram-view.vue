<script setup lang="ts">
import { computed } from 'vue';
import {
  BlockDiagramModel,
  BlockDiagramSvgRenderer,
  ViBlockDiagram,
  type ViFile,
} from '@tomsoftware/vi-lib';
import DownloadButton from './download-button.vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{
  vi: ViFile | null;
}>();

const { t } = useI18n();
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
</script>

<template>
  <div class="downloadable-view">
    <DownloadButton
      :content="diagramSvg"
      :file-name="props.vi?.fileName.asAscii"
      fallback-name="block-diagram"
      extension="svg"
      mime-type="image/svg+xml;charset=utf-8"
      download-label="Download SVG"
    />
    <div v-if="diagramSvg" class="block-diagram" v-html="diagramSvg" />
    <div v-else>{{ t('editor.noBlockDiagram') }}</div>
  </div>
</template>

<style scoped>
.downloadable-view {
  position: relative;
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

<script setup lang="ts">
import { computed } from 'vue';
import { ViBlockDiagram, type ViFile } from '@tomsoftware/vi-lib';
import DownloadButton from './download-button.vue';

const props = defineProps<{
  vi: ViFile | null;
}>();

const xmlText = computed(() => {
  if (props.vi == null) {
    return '';
  }
  const blockDiagram = new ViBlockDiagram(props.vi);
  const out = JSON.stringify(blockDiagram.tree, null, " ");
  return out;
});
</script>

<template>
  <div class="downloadable-view">
    <DownloadButton
      :content="xmlText"
      :file-name="props.vi?.fileName.asAscii"
      fallback-name="block-diagram-raw"
      extension="json"
      mime-type="application/json;charset=utf-8"
      download-label="Download JSON"
    />
    <pre v-if="xmlText">{{ xmlText }}</pre>
    <div v-else>No Block Diagram.</div>
  </div>
</template>

<style scoped>
.downloadable-view {
  position: relative;
}
</style>

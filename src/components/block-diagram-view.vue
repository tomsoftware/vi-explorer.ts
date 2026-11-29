<script setup lang="ts">
import { computed } from 'vue';
import { BlockDiagramSvgRenderer, type ViFile } from '@tomsoftware/vi-lib';

const props = defineProps<{
  vi: ViFile | null;
}>();

const diagramSvg = computed(() => {
  if (props.vi == null) {
    return '';
  }
  return BlockDiagramSvgRenderer.render(props.vi) ?? '';
});
</script>

<template>
  <div>
    <div v-if="diagramSvg" class="block-diagram" v-html="diagramSvg" />
    <div v-else>No Block Diagram.</div>
  </div>
</template>

<style scoped>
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

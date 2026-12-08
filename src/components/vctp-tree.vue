<script setup lang="ts">
import { computed } from 'vue';
import type { ViFile } from '@tomsoftware/vi-lib';
import DownloadButton from './download-button.vue';

const props = defineProps<{
  vi: ViFile | null;
}>();

const xmlText = computed(() => {
  const vctp = props.vi?.getVCTP();
  return vctp ? vctp.toXml() : '';
});
</script>

<template>
  <div class="downloadable-view">
    <DownloadButton
      :content="xmlText"
      :file-name="props.vi?.fileName.asAscii"
      fallback-name="vctp"
      extension="xml"
      mime-type="application/xml;charset=utf-8"
      download-label="Download XML"
    />
    <pre v-if="xmlText">{{ xmlText }}</pre>
    <div v-else>No VCTP generated.</div>
  </div>
</template>

<style scoped>
.downloadable-view {
  position: relative;
}
</style>

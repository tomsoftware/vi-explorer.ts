<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ViBlockDiagram, type ViFile } from '@tomsoftware/vi-lib';
import DownloadButton from './download-button.vue';

type OutputFormat = 'xml' | 'json';

const props = defineProps<{
  vi: ViFile | null;
}>();

const { t } = useI18n();
const format = ref<OutputFormat>('json');
const previewUrl = ref<string | null>(null);

const outputText = computed(() => {
  if (props.vi == null) {
    return '';
  }
  const blockDiagram = new ViBlockDiagram(props.vi);
  if (format.value === 'json') {
    return JSON.stringify(blockDiagram.tree, null, ' ');
  }
  return blockDiagram.tree.map((node) => node.toXml()).join('\n');
});

watch(outputText, (content, _previous, onCleanup) => {
  if (!content) {
    previewUrl.value = null;
    return;
  }

  const mimeType = format.value === 'xml' ? 'text/xml;charset=utf-8' : 'application/json';
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  previewUrl.value = url;
  onCleanup(() => URL.revokeObjectURL(url));
}, { immediate: true });

function openInNewWindow(): void {
  const url = previewUrl.value;
  if (url != null) {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
</script>

<template>
  <div class="downloadable-view">
    <select
      v-model="format"
      :aria-label="t('blockDiagramRaw.format')"
      :title="t('blockDiagramRaw.format')"
    >
      <option value="xml">XML</option>
      <option value="json">JSON</option>
    </select>
    <DownloadButton
      :content="outputText"
      :file-name="props.vi?.fileName.asAscii"
      fallback-name="block-diagram-raw"
      :extension="format"
      :mime-type="format === 'xml' ? 'application/xml;charset=utf-8' : 'application/json;charset=utf-8'"
      :download-label="t('blockDiagramRaw.download', { format: format.toUpperCase() })"
    />
    <button
      v-if="previewUrl"
      class="open-preview-button"
      type="button"
      @click="openInNewWindow"
      :aria-label="t('blockDiagramRaw.openInNewWindow')"
      :title="t('blockDiagramRaw.openInNewWindow')"
    >
      ↗
    </button>
    <iframe
      v-if="previewUrl"
      class="format-preview"
      :src="previewUrl"
      :title="t('blockDiagramRaw.previewTitle', { format: format.toUpperCase() })"
    />
    <div v-else>{{ t('editor.noBlockDiagram') }}</div>
  </div>
</template>

<style scoped>
.downloadable-view {
  position: relative;
}

.open-preview-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  margin-left: 0.5rem;
  border: 1px solid currentColor;
  border-radius: 0.25rem;
  padding: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.format-preview {
  display: block;
  width: 100%;
  min-height: 80vh;
  border: 1px solid #ccc;
}
</style>

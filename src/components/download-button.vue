<script setup lang="ts">
const props = defineProps<{
  content: string;
  fileName: string | null | undefined;
  fallbackName: string;
  extension: string;
  mimeType: string;
  downloadLabel: string;
}>();

function download(): void {
  if (props.content.length === 0) {
    return;
  }

  const blob = new Blob([props.content], { type: props.mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = (props.fileName ?? props.fallbackName)
    .replace(/[\\/]/g, '_')
    .replace(/\.vi$/i, '') || props.fallbackName;

  link.href = url;
  link.download = `${safeName}.${props.extension}`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
</script>

<template>
  <div v-if="content.length > 0" class="download-toolbar">
    <button
      class="download-button"
      type="button"
      title="Download"
      :aria-label="downloadLabel"
      @click="download"
    >
      ⬇
    </button>
  </div>
</template>

<style scoped>
.download-toolbar {
  position: absolute;
  top: 0px;
  right: 0.5rem;
  z-index: 1;
  display: flex;
  align-items: center;
}

.download-button {
  background-color: var(--color-background-emphasized);
  border: 0;
  color: var(--color-foreground);
  padding: 8px;
  margin: 0px;
  border-radius: 3px;
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
}

.download-button:hover {
  background: var(--hover-background-color);
}
</style>

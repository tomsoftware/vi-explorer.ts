<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ViFile, type ViResourceContainer } from '@tomsoftware/vi-lib';
import { VirtualFS } from '@tomsoftware/virtual-fs';

interface HexViewElement extends HTMLElement {
  setData(data: Uint8Array, fileName?: string): void;
  setMarkers(markers: Map<number, { length: number; label: string }>): void;
}

type HexMarker = { length: number; label: string };

const props = defineProps<{
  path: string;
  directory: string;
  fsPromise: Promise<VirtualFS>;
}>();

const router = useRouter();
const sourceVi = ref<ViFile | null>(null);
const compareVi = ref<ViFile | null>(null);
const compareFiles = ref<string[]>([]);
const compareFile = ref('');
const resourceName = ref('');
const errorMessage = ref('');
const leftHexView = ref<HexViewElement | null>(null);
const rightHexView = ref<HexViewElement | null>(null);

function joinPath(directory: string, name: string): string {
  return directory ? `${directory}/${name}` : name;
}

function fileName(path: string): string {
  return path.split('/').pop() ?? path;
}

function clearHexViews() {
  leftHexView.value?.setData(new Uint8Array(), '');
  leftHexView.value?.setMarkers(new Map());
  rightHexView.value?.setData(new Uint8Array(), '');
  rightHexView.value?.setMarkers(new Map());
}

function findDifferenceMarkers(left: Uint8Array, right: Uint8Array): Map<number, HexMarker> {
  const markers = new Map<number, HexMarker>();
  const length = Math.max(left.length, right.length);
  let start: number | null = null;

  const addMarker = (end: number) => {
    if (start === null) {
      return;
    }

    markers.set(start, {
      length: end - start,
      label: `Difference ${markers.size + 1}`,
    });
    start = null;
  };

  for (let offset = 0; offset < length; offset++) {
    const differs = left[offset] !== right[offset];
    if (differs && start === null) {
      start = offset;
    } else if (!differs) {
      addMarker(offset);
    }
  }
  addMarker(length);

  return markers;
}

const resourceOptions = computed(() => {
  const sourceResources = sourceVi.value?.resources?.resources ?? [];
  const compareResources = compareVi.value?.resources?.resources ?? [];

  return sourceResources.map((resource) => {
    const compareResource = compareResources.find((item) => item.name === resource.name);
    return {
      name: resource.name,
      sourceSize: resource.firstSize,
      compareSize: compareResource?.firstSize ?? null,
    };
  });
});

async function loadVi(filePath: string): Promise<ViFile> {
  const fs = await props.fsPromise;
  const virtualFile = await fs.readFile(filePath);
  if (!virtualFile) {
    throw new Error(`Could not read file: ${filePath}`);
  }
  return new ViFile(virtualFile);
}

async function loadSourceAndFiles() {
  errorMessage.value = '';
  sourceVi.value = null;
  compareVi.value = null;
  resourceName.value = '';
  compareFile.value = '';
  compareFiles.value = [];
  clearHexViews();

  try {
    const [vi, fs] = await Promise.all([loadVi(props.path), props.fsPromise]);
    sourceVi.value = vi;
    compareFiles.value = fs.getFiles(props.directory).filter(
      (name) => joinPath(props.directory, name) !== props.path
    );
    compareFile.value = compareFiles.value[0] ?? '';
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : String(error);
  }
}

watch(
  () => [props.path, props.directory] as const,
  () => void loadSourceAndFiles(),
  { immediate: true }
);

watch(compareFile, async (name) => {
  const selectedResource = resourceName.value;
  compareVi.value = null;
  errorMessage.value = '';
  clearHexViews();

  if (!name) {
    resourceName.value = '';
    return;
  }

  try {
    compareVi.value = await loadVi(joinPath(props.directory, name));
    resourceName.value = selectedResource || resourceOptions.value[0]?.name || '';
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : String(error);
  }
});

function getResourceData(container: ViResourceContainer): Uint8Array {
  const reader = container.getReader(true, 0) ?? container.getReader(false, 0);
  if (!reader) {
    throw new Error(`Could not read resource: ${container.name}`);
  }

  return reader.getBytes(0, reader.length());
}

watch(
  [resourceName, sourceVi, compareVi],
  async ([name, leftVi, rightVi]) => {
    if (!name || !leftVi || !rightVi) {
      clearHexViews();
      return;
    }

    const leftResource = leftVi.resources?.getResourceByName(name);
    if (!leftResource) {
      clearHexViews();
      return;
    }

    try {
      const leftData = getResourceData(leftResource);
      const rightResource = rightVi.resources?.getResourceByName(name);
      const rightData = rightResource ? getResourceData(rightResource) : new Uint8Array();
      const differenceMarkers = rightResource
        ? findDifferenceMarkers(leftData, rightData)
        : new Map<number, HexMarker>();
      await nextTick();
      leftHexView.value?.setData(leftData, `${fileName(props.path)}:${name}`);
      leftHexView.value?.setMarkers(differenceMarkers);
      rightHexView.value?.setData(
        rightData,
        rightResource ? `${compareFile.value}:${name}` : ''
      );
      rightHexView.value?.setMarkers(differenceMarkers);
      errorMessage.value = rightResource
        ? ''
        : `Resource ${name} is not present in ${compareFile.value}.`;
    } catch (error) {
      clearHexViews();
      errorMessage.value = error instanceof Error ? error.message : String(error);
    }
  },
  { flush: 'post' }
);
</script>

<template>
  <main class="compare-view">
    <header class="toolbar">
      <button type="button" @click="router.push('/')">Back to browser</button>
      <h1>Compare resources</h1>
      <label>
        Compare with
        <select v-model="compareFile" :disabled="compareFiles.length === 0">
          <option value="" disabled>Select a file</option>
          <option v-for="name in compareFiles" :key="name" :value="name">{{ name }}</option>
        </select>
      </label>
      <label>
        Resource
        <select v-model="resourceName" :disabled="resourceOptions.length === 0">
          <option value="" disabled>Select a resource</option>
          <option v-for="resource in resourceOptions" :key="resource.name" :value="resource.name">
            {{ resource.name }} ({{ resource.sourceSize }} / {{ resource.compareSize ?? '-' }} bytes)
          </option>
        </select>
      </label>
    </header>

    <p class="file-labels">
      <span>{{ fileName(path) }}</span>
      <span>{{ compareFile || 'No comparison file available' }}</span>
    </p>

    <p v-if="errorMessage" class="error">{{ errorMessage }}</p>
    <p v-else-if="!compareFile" class="empty">
      No other files are available in this folder.
    </p>

    <section class="hex-panels">
      <hex-view ref="leftHexView" class="hex-view"></hex-view>
      <hex-view ref="rightHexView" class="hex-view"></hex-view>
    </section>
  </main>
</template>

<style scoped>
.compare-view { padding: 1rem }
.toolbar { display:flex; align-items:center; gap:1rem; flex-wrap:wrap }
.toolbar h1 { margin:0 auto 0 0; font-size:1.4rem }
label { display:flex; align-items:center; gap:0.5rem }
select { max-width:20rem }
.file-labels { display:grid; grid-template-columns:1fr 1fr; gap:1rem; font-weight:600 }
.hex-panels { display:grid; grid-template-columns:1fr 1fr; gap:1rem }
.hex-view { height:600px; min-width:0 }
.empty { color:#666 }
.error { color:#b00020 }
@media (max-width: 800px) {
  .hex-panels { grid-template-columns:1fr }
}
</style>

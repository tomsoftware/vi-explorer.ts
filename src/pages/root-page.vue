<script setup lang="ts">
import { ref, shallowRef, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { ViFile } from '@tomsoftware/vi-lib';
import FileProperties from '../components/file-properties.vue';
import BlockDiagramView from '../components/block-diagram-view.vue';
import BlockDiagramRawView from '../components/block-diagram-raw-view.vue';
import ParsingLogView from '../components/parsing-log-view.vue';
import ResourcesView from '../components/resources-view.vue';
import VctpTree from '../components/vctp-tree.vue';
import DfdsView from '../components/dfds-view.vue';
import { useRouter } from 'vue-router';
import { Logger } from '@tomsoftware/logger';
import { LocalFileProvider, VirtualFS } from '@tomsoftware/virtual-fs';
import {
  changeLocale,
  isSupportedLocale,
  supportedLocales,
} from '../i18n';

const props = defineProps<{
  fsPromise: Promise<VirtualFS>;
  localProvider: LocalFileProvider;
}>();

const { t, locale } = useI18n();

const logger = new Logger('root-page');
const path = ref<string>('');
const directories = ref<string[]>([]);
const files = ref<string[]>([]);
const fileSizes = ref<Record<string, number>>({});
const selectedFile = ref<string | null>(null);
const selectedVi = shallowRef<ViFile | null>(null);
const activeEditor = ref('properties');
const isLoadingFile = ref(false);
const fileError = ref('');
const localeError = ref('');
const isChangingLocale = ref(false);
const isDragging = ref(false);
let fileLoadRequest = 0;

const editorTabs = [
  { id: 'properties', label: 'editor.tabs.properties' },
  { id: 'block-diagram', label: 'editor.tabs.blockDiagram' },
  { id: 'resources', label: 'editor.tabs.resources' },
  { id: 'type-definitions', label: 'editor.tabs.typeDefinitions' },
  { id: 'parsing-log', label: 'editor.tabs.parsingLog' },
  { id: 'raw-diagram', label: 'editor.tabs.rawDiagram' },
  { id: 'dfds', label: 'editor.tabs.dfds' },
];

async function onLocaleChange(event: Event) {
  const requestedLocale = (event.target as HTMLSelectElement).value;
  if (!isSupportedLocale(requestedLocale)) {
    localeError.value = t('language.unsupported');
    return;
  }

  localeError.value = '';
  isChangingLocale.value = true;
  try {
    await changeLocale(requestedLocale);
  } catch (error) {
    console.error('Failed to change application language', error);
    localeError.value = t('language.loadError');
  } finally {
    isChangingLocale.value = false;
  }
}

function joinPath(base: string, name: string) {
  if (!base) return name
  return `${base}/${name}`
}

async function loadPath(p: string) {
  path.value = p;

  const fs = await props.fsPromise;

  const dirList = fs.getDirectories(p);
  const fileList = fs.getFiles(p);
  directories.value = dirList || [];
  files.value = fileList || [];

  const sizes: Record<string, number> = {}
  for (const f of files.value) {
    try {
      const vf = await fs.readFile(joinPath(p, f));
      sizes[f] = vf ? vf.length() : 0
    } catch(e) {
      logger.error('Fail to read files', e);
      sizes[f] = 0;
    }
  }
  fileSizes.value = sizes;
  fileLoadRequest++;
  selectedFile.value = null;
  selectedVi.value = null;
  activeEditor.value = 'properties';
  isLoadingFile.value = false;
  fileError.value = '';
}

function enterDirectory(name: string) {
  const nextPath = joinPath(path.value, name);
  loadPath(nextPath);
}

function goUp() {
  if (!path.value) {
    return;
  }
  const parts = path.value.split('/');
  parts.pop();
  const nextPath = parts.join('/');
  loadPath(nextPath);
}

async function selectFile(name: string) {
  const filePath = joinPath(path.value, name);
  const request = ++fileLoadRequest;
  selectedFile.value = filePath;
  selectedVi.value = null;
  activeEditor.value = 'properties';
  fileError.value = '';
  isLoadingFile.value = true;

  try {
    const fs = await props.fsPromise;
    const virtualFile = await fs.readFile(filePath);
    if (!virtualFile) {
      throw new Error(t('fileManager.cannotReadFile', { path: filePath }));
    }

    const vi = new ViFile(virtualFile);
    if (request === fileLoadRequest) {
      selectedVi.value = vi;
    }
  } catch (error) {
    if (request === fileLoadRequest) {
      fileError.value = error instanceof Error ? error.message : String(error);
    }
  } finally {
    if (request === fileLoadRequest) {
      isLoadingFile.value = false;
    }
  }
}

async function addLocalFiles(fileList: FileList | File[]) {
  if (!fileList || fileList.length === 0) {
    return;
  }

  props.localProvider.addFiles(fileList);
  await loadPath(path.value);
}

function triggerInput(inputName: 'files' | 'folder') {
  const selector = inputName === 'files' ? 'input[data-role=files-input]' : 'input[data-role=folder-input]';
  const input = document.querySelector(selector) as HTMLInputElement | null;
  input?.click();
}

function onFilesSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.files) {
    return;
  }

  void addLocalFiles(input.files);
  input.value = '';
}

function onFolderSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.files) {
    return;
  }

  void addLocalFiles(input.files);
  input.value = '';
}

function onDragOver(event: DragEvent) {
  event.preventDefault()
  isDragging.value = true
}

function onDragLeave(event: DragEvent) {
  if (event.currentTarget instanceof HTMLElement && event.relatedTarget instanceof Node) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      isDragging.value = false
    }
    return
  }

  isDragging.value = false
}

async function onDrop(event: DragEvent) {
  event.preventDefault();
  isDragging.value = false;

  const files = event.dataTransfer?.files;
  if (!files || files.length === 0) {
    return;
  }

  await addLocalFiles(files);
}

onMounted(async () => {
  await loadPath('');
})

const router = useRouter();

function onCompareResources(p: string) {
  router.push({
    name: 'compare-resource-view',
    query: { path: p, directory: path.value }
  });
}
</script>

<template>
  <div
    class="root-grid"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
    :class="{ dragging: isDragging }"
  >
    <aside class="file-manager pane">
      <header class="pane-header">
        <div class="pane-title">
          <h1>{{ t('fileManager.title') }}</h1>
          <span class="item-count">{{ t('fileManager.itemCount', files.length + directories.length) }}</span>
        </div>
        <div class="toolbar">
          <button type="button" @click="triggerInput('files')">{{ t('fileManager.addFiles') }}</button>
          <button type="button" @click="triggerInput('folder')">{{ t('fileManager.addFolder') }}</button>
          <input data-role="files-input" type="file" multiple hidden @change="onFilesSelected" />
          <input data-role="folder-input" type="file" multiple hidden webkitdirectory directory @change="onFolderSelected" />
        </div>
        <div class="path-controls">
          <button
            v-if="path"
            class="up-button"
            type="button"
            :aria-label="t('fileManager.parentFolder')"
            @click="goUp"
          >←</button>
          <span class="current-path" :title="path || '/'">{{ path || '/' }}</span>
        </div>
      </header>

      <section class="list" :aria-label="t('fileManager.entriesLabel')">
        <ul>
          <li v-if="path" class="entry dir" @click="goUp()">
            <span class="icon">📁</span>
            <span class="name">..</span>
          </li>
          <li
            v-for="d in directories"
            :key="d"
            class="entry dir"
            @click="enterDirectory(d)"
          >
            <span class="icon">📁</span>
            <span class="name">{{ d }}</span>
          </li>
          <li
            v-for="f in files"
            :key="f"
            class="entry file"
            :class="{ selected: selectedFile === joinPath(path, f) }"
            :aria-current="selectedFile === joinPath(path, f) ? 'true' : undefined"
            @click="selectFile(f)"
          >
            <span class="icon">📄</span>
            <span class="name">{{ f }}</span>
            <span class="size">{{ t('fileManager.bytes', { count: fileSizes[f] ?? 0 }) }}</span>
          </li>
          <li v-if="directories.length === 0 && files.length === 0" class="empty-list">
            {{ t('fileManager.empty') }}
          </li>
        </ul>
      </section>
    </aside>

    <main class="editor pane">
      <header class="pane-header editor-header">
        <div class="editor-heading">
          <div class="editor-top-row">
            <div class="pane-title">
              <h2>{{ t('editor.title') }}</h2>
              <span v-if="selectedFile" class="selected-file" :title="selectedFile">
                {{ selectedFile.split('/').pop() }}
              </span>
            </div>
            <label class="language-control">
              <span>{{ t('language.label') }}</span>
              <select
                :value="locale"
                :disabled="isChangingLocale"
                @change="onLocaleChange"
              >
                <option v-for="language in supportedLocales" :key="language.code" :value="language.code">
                  {{ language.name }}
                </option>
              </select>
            </label>
          </div>
          <p v-if="localeError" class="language-error" role="alert">{{ localeError }}</p>
          <nav class="editor-tabs" :aria-label="t('editor.viewsLabel')" role="tablist">
            <button
              v-for="tab in editorTabs"
              :key="tab.id"
              type="button"
              role="tab"
              :aria-selected="activeEditor === tab.id"
              :class="{ active: activeEditor === tab.id }"
              :disabled="!selectedVi"
              @click="activeEditor = tab.id"
            >
              {{ t(tab.label) }}
            </button>
          </nav>
        </div>
      </header>

      <section class="editor-content">
        <div v-if="isLoadingFile" class="editor-message" role="status">
          {{ t('fileManager.loading') }}
        </div>
        <p v-else-if="fileError" class="editor-message error" role="alert">{{ fileError }}</p>
        <div v-else-if="!selectedFile" class="editor-message">
          {{ t('fileManager.selectPrompt') }}
        </div>
        <div v-else-if="selectedVi" class="editor-view">
          <FileProperties
            v-if="activeEditor === 'properties'"
            :filePath="selectedFile"
            :fsPromise="fsPromise"
            :viFile="selectedVi"
            :fileSize="fileSizes[selectedFile.split('/').pop() ?? selectedFile]"
            @compare-resources="onCompareResources"
          />
          <BlockDiagramView v-else-if="activeEditor === 'block-diagram'" :vi="selectedVi" />
          <ParsingLogView v-else-if="activeEditor === 'parsing-log'" :vi="selectedVi" />
          <BlockDiagramRawView v-else-if="activeEditor === 'raw-diagram'" :vi="selectedVi" />
          <ResourcesView v-else-if="activeEditor === 'resources'" :vi="selectedVi" />
          <VctpTree v-else-if="activeEditor === 'type-definitions'" :vi="selectedVi" />
          <DfdsView v-else-if="activeEditor === 'dfds'" :vi="selectedVi" />
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.root-grid {
  display: grid;
  grid-template-columns: minmax(250px, 300px) minmax(0, 1fr);
  min-height: 100vh;
  width: 100%;
  box-sizing: border-box;
  background: var(--color-background);
  color: var(--color-foreground);
}
.root-grid.dragging {
  outline: 2px dashed #4b7bec;
  background: rgba(75, 123, 236, 0.05);
}
.pane {
  min-width: 0;
  min-height: 0;
}
.file-manager {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--color-border);
}
.pane-header { padding: 1rem; border-bottom: 1px solid var(--color-border); }
.pane-title { display:flex; align-items:center; gap:0.65rem; min-width:0; }
.pane-title h1, .pane-title h2 { margin:0; font-size:1.05rem; font-weight:650; }
.item-count { color: #777; font-size:0.8rem; }
.toolbar {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  flex-wrap: wrap;
  margin: 0.85rem 0;
}
.toolbar button, .up-button, .editor-tabs button {
  border: 1px solid var(--color-border);
  border-radius: 5px;
  background: var(--color-background);
  color: inherit;
  cursor: pointer;
}
.toolbar button { padding:0.45rem 0.6rem; font-size:0.82rem; }
.toolbar button:hover, .up-button:hover { background:var(--color-background-subtle); }
.path-controls { display:flex; align-items:center; gap:0.5rem; min-width:0; }
.up-button { width:1.75rem; height:1.75rem; font-size:1rem; }
.current-path { overflow:hidden; color:#777; font-size:0.82rem; text-overflow:ellipsis; white-space:nowrap; }
.list { flex:1; overflow:auto; padding:0.5rem; }
.list ul { margin:0; padding:0; list-style:none; }
.entry { display:flex; gap:0.55rem; align-items:center; min-height:2.2rem; padding:0 0.55rem; border-radius:5px; cursor:pointer; }
.entry:hover { background:var(--color-background-subtle); }
.entry.selected { background:var(--hover-background-color); }
.dir .icon { color:#d19a66; }
.file .icon { color:#6aa3d6; }
.name { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.size { color:#777; font-size:0.75rem; white-space:nowrap; }
.empty-list { padding:0.6rem; color:#777; font-size:0.85rem; }
.editor { display:flex; flex-direction:column; }
.editor-header { padding-bottom:0; }
.editor-heading { display:flex; flex-direction:column; gap:0.7rem; }
.editor-top-row { display:flex; align-items:center; justify-content:space-between; gap:1rem; }
.selected-file { overflow:hidden; color:#777; font-size:0.85rem; text-overflow:ellipsis; white-space:nowrap; }
.language-control { display:flex; align-items:center; gap:0.45rem; color:#777; font-size:0.8rem; white-space:nowrap; }
.language-control select { padding:0.35rem 0.5rem; border:1px solid var(--color-border); border-radius:5px; background:var(--color-background); color:var(--color-foreground); }
.language-error { margin:0; color:#b00020; font-size:0.8rem; }
.editor-tabs { display:flex; gap:0.25rem; overflow-x:auto; }
.editor-tabs button { flex:none; padding:0.55rem 0.7rem; border-color:transparent; border-radius:5px 5px 0 0; color:#666; font-size:0.82rem; white-space:nowrap; }
.editor-tabs button:hover:not(:disabled) { background:var(--color-background-subtle); }
.editor-tabs button.active { border-color:var(--color-border); border-bottom-color:var(--color-background); color:var(--color-foreground); font-weight:600; }
.editor-tabs button:disabled { cursor:not-allowed; opacity:0.5; }
.editor-content { flex:1; min-height:0; overflow:auto; padding:1rem; }
.editor-view { min-width:0; }
.editor-message { margin:0; padding:2rem 1rem; color:#777; text-align:center; }
.error { color:#b00020; }
@media (max-width: 760px) {
  .root-grid { grid-template-columns:minmax(180px, 35%) minmax(0, 1fr); }
  .pane-header { padding:0.75rem; }
  .editor-content { padding:0.75rem; }
  .size { display:none; }
}
@media (max-width: 520px) {
  .root-grid { grid-template-columns:minmax(130px, 38%) minmax(0, 1fr); }
  .toolbar { gap:0.3rem; }
  .toolbar button { padding:0.4rem; font-size:0.75rem; }
  .language-control span { display:none; }
  .editor-tabs button { padding:0.5rem; font-size:0.75rem; }
}
</style>

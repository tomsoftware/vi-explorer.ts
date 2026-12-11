<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { IconReader, TerminalPattern, ViFile, ViPassword } from '@tomsoftware/vi-lib';
import { VirtualFS } from '@tomsoftware/virtual-fs';

const props = defineProps<{
  filePath: string;
  fsPromise: Promise<VirtualFS>;
  viFile?: ViFile | null;
  fileSize?: number;
}>();

const emit = defineEmits<{
  (e: 'compare-resources', path: string): void
}>();

const { t } = useI18n();

type passwordInfos = {
  psw: string,
  hash: string
}

const size = ref<number | null>(null);
const img = ref<string | null>(null);
const imgTerminal = ref<string | null>(null);
const passwordHash = ref<passwordInfos>({psw: '', hash: ''});
const version = ref<string>('');
const libPasswordHash = ref<string>('');
const vi = ref<ViFile | null>(null);
const description = ref<string>('');

/** Read and convert the icon from the VI */
function getIconImage(vi: ViFile): string | null {
    try {
      const iconReader = new IconReader(vi);
      const icon = iconReader.findIcon();
      return icon ? icon.generate() : null;

    } catch (e) {
      console.error(e);
    }

    return null;
}

/** return a SVG image of the terminal pattern */
function getTerminalImage(vi: ViFile): string | null {
  const typeDef = vi.getTerminalDefinition();
  if (typeDef == null) {
    return null;
  }

  const pattern = new TerminalPattern();
  return pattern.toSvg(
    typeDef.terminalPattern, typeDef.terminalRotation, typeDef.terminalFlip,
    (index) => typeDef.children[index].target
  );
}

/** Read password information */
function getPasswordInfo(vi: ViFile): passwordInfos {
  const viPassword = new ViPassword(vi);

  const reCalculated = viPassword.calcHashesForFile();
  void reCalculated;

  if (viPassword.fileHasPassword) {
    return {
      psw: viPassword.passwordHashHex,
      hash: ''
    }
  }

  return {
    psw: '',
    hash: ''
  };
}

/** Read / process all properties from VI */
async function loadFileProperties() {
  size.value = props.fileSize ?? null

  try {
    let viFile = props.viFile;

    if (!viFile) {
      const fs = await props.fsPromise;
      const vf = await fs.readFile(props.filePath);
      if (!vf) {
        return;
      }

      viFile = new ViFile(vf);
      size.value = vf.length();
    }

    vi.value = viFile;

    description.value = viFile.getStringDescription().description.asUtf8;
    img.value = getIconImage(viFile);
    passwordHash.value = getPasswordInfo(viFile);

    imgTerminal.value = getTerminalImage(viFile);

    const lvsr = viFile.getSaveRecord();
    /** read the file version of the VI */
    version.value = viFile.version.toString();
    if (lvsr.fileHasLibraryPassword) {
      libPasswordHash.value = lvsr.libraryPasswordTohHex;
    }
    else {
      libPasswordHash.value = '';
    }
    
  } catch (e) {
    console.error(e);
  }
}

watch(
  () => [props.filePath, props.viFile, props.fileSize] as const,
  loadFileProperties,
  { immediate: true }
);

function compareResources() {
  emit('compare-resources', props.filePath)
}

</script>

<template>
  <div class="props">
    <h2>{{ t('properties.title') }}</h2>
    <p><strong>{{ t('properties.path') }}:</strong> {{ props.filePath }}</p>
    <p><strong>{{ t('properties.size') }}:</strong> {{ t('fileManager.bytes', { count: size ?? '-' }) }}</p>

    <img v-if="img" :src="img" :alt="t('properties.iconAlt')" />
    
    <div v-if="imgTerminal" v-html="imgTerminal"></div>

    <h3>{{ t('properties.viInfo') }}</h3>
    <div class="vi-info">

      <p><strong>{{ t('properties.description') }}: </strong>{{ description }}</p>
      <p><strong>{{ t('properties.labViewVersion') }}: </strong>{{ version }}</p>

      <p>
        <strong>{{ t('properties.password') }}: </strong>
        <i v-if="passwordHash.psw === ''">{{ t('properties.notSet') }}</i>
        <span v-else>{{ passwordHash.psw }}</span>
      </p>

      <p>
        <strong>{{ t('properties.libraryPassword') }}: </strong>
        <i v-if="libPasswordHash === ''">{{ t('properties.notSet') }}</i>
        <span v-else>{{ libPasswordHash }}</span>
      </p>

    </div>

    <div class="actions">
      <button @click="compareResources">{{ t('properties.compareResources') }}</button>
    </div>
  </div>
</template>

<style scoped>
.props { border:1px solid #ddd; padding:1rem; border-radius:6px }
.actions { margin-top:1rem; display:flex; gap:0.5rem }
pre { background:#f7f7f7; padding:0.5rem }
.vi-info { margin-left: 10pt}
</style>

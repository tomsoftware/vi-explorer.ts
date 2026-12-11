<script setup lang="ts">
import { computed } from 'vue';
import type { DFDSValue, ViFile } from '@tomsoftware/vi-lib';
import type { VCTPObjectBase } from '@tomsoftware/vi-lib';
import { VCTPType } from '@tomsoftware/vi-lib';

const props = defineProps<{
  vi: ViFile | null;
}>();

const result = computed(() => {
  if (props.vi == null) {
    return { entries: [] as readonly DFDSValue[], unavailable: true, error: null };
  }

  try {
    const dfds = props.vi.getDFDS();
    return {
      entries: dfds?.entries ?? [],
      unavailable: dfds == null,
      error: null,
    };
  } catch (error) {
    return {
      entries: [] as readonly DFDSValue[],
      unavailable: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
});

const signedWidths = new Map<number, number>([
  [VCTPType.NumberI8, 1],
  [VCTPType.NumberI16, 2],
  [VCTPType.NumberI32, 4],
  [VCTPType.NumberI64, 8],
  [VCTPType.UnitI8, 1],
  [VCTPType.UnitI16, 2],
  [VCTPType.UnitI32, 4],
  [VCTPType.UnitI64, 8],
]);
const unsignedWidths = new Map<number, number>([
  [VCTPType.NumberU8, 1],
  [VCTPType.NumberU16, 2],
  [VCTPType.NumberU32, 4],
  [VCTPType.NumberU64, 8],
  [VCTPType.UnitU8, 1],
  [VCTPType.UnitU16, 2],
  [VCTPType.UnitU32, 4],
  [VCTPType.UnitU64, 8],
]);

function unwrapType(type: VCTPObjectBase): VCTPObjectBase {
  let current = type;
  const visited = new Set<number>();
  while (
    (current.type === VCTPType.TypeDef || current.type === VCTPType.TypeBlock)
    && !visited.has(current.index)
  ) {
    visited.add(current.index);
    const child = current.children[0]?.target;
    if (child == null) {
      break;
    }
    current = child;
  }
  return current;
}

function decodePrimitive(entry: DFDSValue): string | null {
  const type = unwrapType(entry.type);
  const bytes = entry.bytes;
  if (bytes.length === 0) {
    return '(no serialized payload)';
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signedWidth = signedWidths.get(type.type);
  if (signedWidth === bytes.length) {
    if (signedWidth === 1) return String(view.getInt8(0));
    if (signedWidth === 2) return String(view.getInt16(0, false));
    if (signedWidth === 4) return String(view.getInt32(0, false));
    return view.getBigInt64(0, false).toString();
  }

  const unsignedWidth = unsignedWidths.get(type.type);
  if (unsignedWidth === bytes.length) {
    if (unsignedWidth === 1) return String(view.getUint8(0));
    if (unsignedWidth === 2) return String(view.getUint16(0, false));
    if (unsignedWidth === 4) return String(view.getUint32(0, false));
    return view.getBigUint64(0, false).toString();
  }

  if ((type.type === VCTPType.NumberSGL || type.type === VCTPType.UnitSGL) && bytes.length === 4) {
    return String(view.getFloat32(0, false));
  }
  if ((type.type === VCTPType.NumberDBL || type.type === VCTPType.UnitDBL) && bytes.length === 8) {
    return String(view.getFloat64(0, false));
  }
  if (type.type === VCTPType.Bool && bytes.length === 1) {
    return view.getUint8(0) === 0 ? 'false' : 'true';
  }
  if (type.type === VCTPType.BoolU16 && bytes.length === 2) {
    return view.getUint16(0, false) === 0 ? 'false' : 'true';
  }
  if (
    type.type === VCTPType.String
    && bytes.length >= 4
  ) {
    const length = view.getUint32(0, false);
    if (length <= bytes.length - 4) {
      return JSON.stringify(new TextDecoder('utf-8').decode(bytes.subarray(4, 4 + length)));
    }
  }
  return null;
}

function formatBytes(bytes: Uint8Array): string {
  const shown = bytes.subarray(0, 256);
  const hex = Array.from(shown, (byte) => byte.toString(16).padStart(2, '0')).join(' ');
  const remaining = bytes.length - shown.length;
  return remaining > 0 ? `${hex} … (${remaining} more bytes)` : hex || '(empty)';
}

function typeXml(entry: DFDSValue): string {
  return props.vi?.getVCTP().toXmlForType(entry.type) ?? '';
}

function formatFlags(flags: number): string {
  return `0x${flags.toString(16).padStart(4, '0')}`;
}
</script>

<template>
  <section class="dfds-view">
    <p v-if="result.error" class="error">
      Could not parse DFDS: {{ result.error }}
    </p>
    <p v-else-if="result.unavailable">
      DFDS is not available for this VI or LabVIEW version.
    </p>
    <p v-else-if="result.entries.length === 0">
      No DFDS values found.
    </p>
    <template v-else>
      <p>{{ result.entries.length }} parsed DFDS values</p>
      <details v-for="entry in result.entries" :key="entry.typeId" class="dfds-entry">
        <summary>
          TypeID {{ entry.typeId }} · {{ entry.type.typeName }} · flags {{ formatFlags(entry.flags) }}
        </summary>
        <dl>
          <dt>Value</dt>
          <dd>{{ decodePrimitive(entry) ?? 'Structured value; see type and bytes below.' }}</dd>
          <dt>VCTP type</dt>
          <dd><pre>{{ typeXml(entry) }}</pre></dd>
          <dt>Raw bytes ({{ entry.bytes.length }})</dt>
          <dd><code>{{ formatBytes(entry.bytes) }}</code></dd>
        </dl>
      </details>
    </template>
  </section>
</template>

<style scoped>
.dfds-view {
  min-width: 0;
}

.dfds-entry {
  margin: 0.5rem 0;
  padding: 0.5rem;
  border: 1px solid var(--color-border);
  border-radius: 4px;
}

.dfds-entry summary {
  cursor: pointer;
  font-weight: 600;
}

dl {
  display: grid;
  grid-template-columns: minmax(7rem, auto) minmax(0, 1fr);
  gap: 0.5rem 1rem;
  margin: 0.75rem 0 0;
}

dt {
  font-weight: 600;
}

dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}

pre {
  max-height: 18rem;
  overflow: auto;
}

code {
  overflow-wrap: anywhere;
}

.error {
  color: #b42318;
}
</style>

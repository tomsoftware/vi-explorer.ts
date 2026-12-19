import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BufferedFile } from '@tomsoftware/virtual-fs';
import { describe, expect, it } from 'vitest';
import { HeapFileVersion } from '../src/heap-storage/heap-importer-context';
import { HeapImporter } from '../src/heap-storage/heap-importer';
import { HeapNodeRect } from '../src/heap-storage/heap-node-rect';
import { ViFile } from '../src/vi-file';

const fixturePath2 = fileURLToPath(new URL('../../../public/test-files/86_test-vi_bin2.vi', import.meta.url));
const fixturePath3 = fileURLToPath(new URL('../../../public/test-files/86_test-vi_bin3.vi', import.meta.url));

function parseBlockDiagram(fixturePath: string, version: HeapFileVersion): HeapImporter {
  const vi = new ViFile(new BufferedFile(new Uint8Array(readFileSync(fixturePath)), fixturePath));
  const type = vi.getBlockDiagramType();
  const reader = type == null ? null : vi.resources.getReaderByName(type.type, true);
  if (reader == null) {
    throw new Error(`Could not read block diagram from ${fixturePath}`);
  }

  return new HeapImporter(reader, version);
}

describe('HeapImporter', () => {
  it('creates the same heap-node tree from both 8.6 VI fixtures', () => {
    const versionB = parseBlockDiagram(fixturePath2, HeapFileVersion.B);
    const versionC = parseBlockDiagram(fixturePath3, HeapFileVersion.C);
    const treeB = JSON.parse(JSON.stringify(versionB.roots));
    const treeC = JSON.parse(JSON.stringify(versionC.roots));

    expect(treeC).toEqual(treeB);
  });

  it('serializes the version C heap tree as nested XML', () => {
    const importer = parseBlockDiagram(fixturePath3, HeapFileVersion.C);
    const xml = importer.roots.map((node) => node.toXml()).join('\n');

    expect(xml).toContain('<SL__rootObject class="oHExt" uid="2">');
    expect(xml).toMatch(/<objFlags>\d+<\/objFlags>/);
    expect(xml).toContain('<typeDesc>TypeID(');
    expect(xml).toContain('</SL__rootObject>');
  });

  it('parses the termBounds rectangle in the version C fixture', () => {
    const importer = parseBlockDiagram(fixturePath3, HeapFileVersion.C);
    const parameter = importer.nodes.find((node) =>
      node.className === 'parm' && node.getUid() === 365,
    );
    if (parameter == null) {
      throw new Error('Could not find parm node with UID 365 in version C fixture');
    }

    const bounds = parameter.findChild('termBounds');
    if (!(bounds instanceof HeapNodeRect)) {
      throw new Error('Could not find termBounds rectangle under parm node with UID 365');
    }

    expect({
      top: bounds.top,
      left: bounds.left,
      bottom: bounds.bottom,
      right: bounds.right,
    }).toEqual({ top: 0, left: 10, bottom: 17, right: 21 });
    expect(bounds.toXml()).toBe('<termBounds>(0, 10, 17, 21)</termBounds>');
  });
});

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BufferedFile } from '@tomsoftware/virtual-fs';
import { describe, expect, it } from 'vitest';
import { ViFile } from '../src/vi-file';
import { HeapFileVersion } from '../src/heap-storage/heap-node';
import { HeapImporter } from '../src/heap-storage/heap-importer';
import { HeapNodeString } from '../src/heap-storage/heap-node-string';
import { LogManager, ViDataReader } from '../src/vi-data-reader';
import { BlockDiagramModel } from '../src/diagram-models/block-diagram-model';
import { BlockDiagramSvgRenderer } from '../src/block-diagram-svg-renderer';

const fixturePath2 = fileURLToPath(new URL('../../../public/test-files/86_test-vi_bin2.vi', import.meta.url));
const fixturePath3 = fileURLToPath(new URL('../../../public/test-files/86_test-vi_bin3.vi', import.meta.url));

describe('Heap parsing', () => {
  const parseBlockDiagram = (fixturePath: string, version: HeapFileVersion): HeapImporter => {
    const vi = new ViFile(new BufferedFile(new Uint8Array(readFileSync(fixturePath)), fixturePath));
    const type = vi.getBlockDiagramType();
    const reader = type == null ? null : vi.resources.getReaderByName(type.type, true);
    if (reader == null) {
      throw new Error(`Could not read block diagram from ${fixturePath}`);
    }

    return new HeapImporter(reader, version);
  };

  it('preserves the version B block-diagram tree', () => {
    const importer = parseBlockDiagram(fixturePath2, HeapFileVersion.B);
    const root = importer.roots[0];
    const diagram = root.children[0];

    expect(root.tagId).toBe(-7);
    expect(root.attributes.map((attribute) => attribute.toJSON())).toEqual([
      { class: 'oHExt' },
      { uid: 2 },
    ]);
    expect(diagram.tagId).toBe(214);
    expect(diagram.children.slice(0, 2).map((node) => node.tagName)).toEqual(['objFlags', 'zPlaneList']);
  });

  it('renders wires and Switch frames from the version B block-diagram fixture', () => {
    const importer = parseBlockDiagram(fixturePath2, HeapFileVersion.B);
    const model = BlockDiagramModel.fromHeapTree(importer.roots);
    if (model == null) {
      throw new Error('Could not create block diagram model from version B fixture');
    }

    expect(model.wires.length).toBeGreaterThan(0);
    const svg = BlockDiagramSvgRenderer.renderModel(model);
    expect(svg).toMatch(/<path d="M /);
    expect(svg.match(/<svg\b/g)).toHaveLength(1);
    expect(svg).toContain('<foreignObject');
    expect(svg.match(/<option value="\d+" selected="selected">Frame 1<\/option>/g)).toHaveLength(1);
    expect(svg).toContain('[value="1"]:checked');
    expect(svg).toContain('transform="translate(124 426)"');
    expect(svg).toContain('d="M 90.5 51.5 L 105.5 51.5 L 105.5 58.5 L 195.5 58.5"');
    expect(model.subDiagrams).toHaveLength(1);
    expect(model.subDiagrams[0].frames).toHaveLength(2);
    expect(model.subDiagrams[0].frames.map((frame) => frame.scalarConstants.length)).toEqual([1, 1]);
    expect(model.subDiagrams[0].frames.map((frame) => frame.wires.length)).toEqual([1, 1]);
    for (const subDiagram of model.subDiagrams[0].frames) {
      expect(subDiagram.scalarConstants).toHaveLength(1);
      expect(BlockDiagramSvgRenderer.renderModel(subDiagram))
        .toContain('block-diagram-scalar-constant');
      expect(subDiagram.wires[0].routes[0].at(-1)?.x)
        .toBeGreaterThan(subDiagram.scalarConstants[0].bounds.right);
    }
  });

  it('reads version C attributes from the separate data stream', () => {
    const importer = parseBlockDiagram(fixturePath3, HeapFileVersion.C);
    const root = importer.roots[0];
    const diagram = root.children[0];

    expect(root.tagId).toBe(-7);
    expect(diagram.tagId).toBe(214);
    expect(diagram.tagName).toBe('root');
    expect(diagram.children.slice(0, 2).map((node) => node.tagName)).toEqual(['objFlags', 'zPlaneList']);
    expect(importer.nodes.some((node) => node.scopeInfo === 3)).toBe(true);
    expect(importer.nodes.at(-1)?.offset).toBeGreaterThan(6000);
  });

  it('parses the textRec tag C4 22 payload as a string', () => {
    const textBytes = new TextEncoder().encode('My Label 1');
    const bytes = Uint8Array.from([
      0x01, 0x2d,
      0xc4, 0x22, 0x0a,
      ...textBytes,
      0x09, 0x2d,
    ]);
    const reader = new ViDataReader(new BufferedFile(bytes, 'label-heap'), new LogManager());
    const importer = new HeapImporter(reader, HeapFileVersion.A);
    const textRecord = importer.roots[0];
    const textNode = textRecord.children[0];

    expect(textRecord.tagName).toBe('textRec');
    expect(textNode.tagName).toBe('activePlot');
    expect(textNode).toBeInstanceOf(HeapNodeString);
    expect((textNode as HeapNodeString).value.asAscii).toBe('My Label 1');
  });
});

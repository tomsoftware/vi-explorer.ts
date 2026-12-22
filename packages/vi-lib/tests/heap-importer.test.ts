import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BufferedFile } from '@tomsoftware/virtual-fs';
import { describe, expect, it } from 'vitest';
import { HeapFileVersion } from '../src/heap-storage/heap-importer-context';
import { HeapImporter } from '../src/heap-storage/heap-importer';
import { HeapNode } from '../src/heap-storage/heap-node';
import { HeapNodeBasicClass } from '../src/heap-storage/heap-node-basic-class';
import { HeapNodeBasicList } from '../src/heap-storage/heap-node-basic-list';
import { HeapNodeBool } from '../src/heap-storage/heap-node-bool';
import { HeapNodeColor } from '../src/heap-storage/heap-node-color';
import { HeapNodeConstants } from '../src/heap-storage/heap-node-constants';
import { HeapNodeHelper } from '../src/heap-storage/heap-node-helper';
import { HeapNodeRect } from '../src/heap-storage/heap-node-rect';
import { HeapNodeStdInt } from '../src/heap-storage/heap-node-std-int';
import { HeapNodeString } from '../src/heap-storage/heap-node-string';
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
  it('preserves field names represented by duplicate or non-identifier enum members', () => {
    expect(HeapNodeConstants.getFieldNameByTypeId(361)).toBe('name');
    expect(HeapNodeConstants.getFieldNameByTypeId(436)).toBe('name');
    expect(HeapNodeConstants.getFieldNameByTypeId(453)).toBe('terminal ID');
  });

  it('keeps value heap nodes directly under HeapNode', () => {
    expect(Object.getPrototypeOf(HeapNodeBool.prototype)).toBe(HeapNode.prototype);
    expect(Object.getPrototypeOf(HeapNodeColor.prototype)).toBe(HeapNode.prototype);
    expect(Object.getPrototypeOf(HeapNodeString.prototype)).toBe(HeapNode.prototype);
  });

  it('creates the same heap-node tree from both 8.6 VI fixtures', () => {

    /** the offset of the nodes in the file differs between different types - so we remove it for comparison */
    function removeOffset(obj: any): any {
      if (Array.isArray(obj)) {
        return obj.map(removeOffset);
      }

      if (obj !== null && typeof obj === 'object') {
        const { offset, ...rest } = obj;

        return Object.fromEntries(
          Object.entries(rest).map(([key, value]) => [
            key,
            removeOffset(value),
          ]),
        );
      }

      return obj;
    }

    const versionB = parseBlockDiagram(fixturePath2, HeapFileVersion.B);
    const versionC = parseBlockDiagram(fixturePath3, HeapFileVersion.C);
    const treeB = removeOffset(versionB.roots);
    const treeC = removeOffset(versionC.roots);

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

  it('parses and serializes image resource references in the version B fixture', () => {
    const importer = parseBlockDiagram(fixturePath2, HeapFileVersion.B);
    const image = importer.nodes.find((node) => {
      if (!(node instanceof HeapNodeBasicClass) || node.tagName !== 'image') {
        return false;
      }
      const imageResId = node.findChildByTagName('ImageResID');
      return imageResId instanceof HeapNodeStdInt && imageResId.value === -11;
    });

    if (!(image instanceof HeapNodeBasicClass)) {
      throw new Error('Could not find image node with ImageResID -11');
    }

    expect(HeapNodeBasicClass.getClassName(image)).toBe('Image');
    expect(HeapNodeHelper.findNodeByClassName(importer.roots[0], 'Image')).toBe(image);
    expect(image.toXml()).toBe(
      '<image class="Image">\n  <ImageResID>-11</ImageResID>\n</image>',
    );

    const arrayElements = importer.nodes.filter((node) => node.tagName === 'SL__arrayElement');
    expect(arrayElements.length).toBeGreaterThan(0);
    expect(arrayElements.every((node) => node instanceof HeapNodeBasicClass)).toBe(true);

    for (const tagName of ['SL__rootObject', 'root', 'dco']) {
      const nodes = importer.nodes.filter((node) => node.tagName === tagName);
      expect(nodes.length).toBeGreaterThan(0);
      expect(nodes.every((node) => node instanceof HeapNodeBasicClass)).toBe(true);
    }

    for (const tagName of [
      'zPlaneList', 'termList', 'tunnelList', 'diagramList', 'nodeList', 'signalList', 'dcoList',
    ]) {
      const nodes = importer.nodes.filter((node) => node.tagName === tagName);
      expect(nodes.length).toBeGreaterThan(0);
      expect(nodes.every((node) => node instanceof HeapNodeBasicList)).toBe(true);
    }

    const zPlaneList = importer.nodes.find((node) =>
      node instanceof HeapNodeBasicList && node.tagName === 'zPlaneList',
    );
    expect(zPlaneList).toBeInstanceOf(HeapNodeBasicList);
    if (!(zPlaneList instanceof HeapNodeBasicList)) {
      throw new Error('Could not find zPlaneList');
    }
    expect(zPlaneList.elements).toBeGreaterThan(0);
    expect(zPlaneList.toXml()).toContain(`elements="${zPlaneList.elements}"`);
  });

  it('parses and serializes foreground and background colors in the version B fixture', () => {
    const importer = parseBlockDiagram(fixturePath2, HeapFileVersion.B);
    const foreground = importer.nodes.find((node) =>
      node instanceof HeapNodeColor && node.tagName === 'fgColor',
    );
    const background = importer.nodes.find((node) =>
      node instanceof HeapNodeColor && node.tagName === 'bgColor',
    );

    expect(foreground).toBeInstanceOf(HeapNodeColor);
    expect(background).toBeInstanceOf(HeapNodeColor);
    if (!(foreground instanceof HeapNodeColor) || !(background instanceof HeapNodeColor)) {
      throw new Error('Could not find foreground and background color nodes');
    }

    expect(foreground.value).toEqual(0x01000000);
    expect([foreground.R, foreground.G, foreground.B, foreground.A]).toEqual([0, 0, 0, 1]);
    expect(foreground.toHexColor).toBe('01000000');
    expect(background.value).toEqual(0x00FFFFFF);
    expect([background.R, background.G, background.B, background.A]).toEqual([255, 255, 255, 0]);
    expect(background.toHexColor).toBe('00FFFFFF');
    expect(foreground?.toXml()).toBe('<fgColor>#01000000</fgColor>');
    expect(background?.toXml()).toBe('<bgColor>#00FFFFFF</bgColor>');
  });

  it('parses the termBounds rectangle in the version C fixture', () => {
    const importer = parseBlockDiagram(fixturePath3, HeapFileVersion.C);
    const parameter = importer.nodes.find((node) =>
      HeapNodeBasicClass.getClassName(node) === 'parm' && node.getUid() === 365,
    );
    if (parameter == null) {
      throw new Error('Could not find parm node with UID 365 in version C fixture');
    }

    const bounds = parameter.findChildByTagName('termBounds');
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

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BufferedFile } from '@tomsoftware/virtual-fs';
import { BlockDiagramModel } from '../src/diagram-models/block-diagram-model';
import { DiagramObject } from '../src/diagram-models/diagram-object';
import { DiagramClusterConstant } from '../src/diagram-models/diagram-cluster-constant';
import { DiagramFrontPanelTerminal } from '../src/diagram-models/diagram-front-panel-terminal';
import { DiagramLabel } from '../src/diagram-models/diagram-label';
import { DiagramScalarConstant } from '../src/diagram-models/diagram-scalar-constant';
import { DiagramPrimitive } from '../src/diagram-models/diagram-primitive';
import { DiagramStructureBlock } from '../src/diagram-models/diagram-structure-block';
import { DiagramUnknown } from '../src/diagram-models/diagram-unknown';
import { DiagramSvgRenderer } from '../src/diagram-renderer/diagram-svg-renderer';
import { ViBlockDiagram } from '../src/vi-block-diagram';
import { ViFile } from '../src/vi-file';
import { HeapNodeBasicClass } from '../src/heap-storage/heap-node-basic-class';
import { Rectangle } from '../src/heap-storage/rectangle';

const fixturePath = fileURLToPath(new URL('../../../public/test-files/86_test-vi_bin2.vi', import.meta.url));

/** Returns the root diagram model and all nested frame models. */
function getDiagramModels(model: BlockDiagramModel): BlockDiagramModel[] {
  return [
    model,
    ...getSubDiagrams(model).flatMap((subDiagram) =>
      subDiagram.frames.flatMap(getDiagramModels),
    ),
  ];
}

function getSubDiagrams(model: BlockDiagramModel): DiagramStructureBlock['subDiagram'][] {
  return model.objects
    .flatMap((object) => [...object.walk()])
    .filter((object): object is DiagramStructureBlock => object instanceof DiagramStructureBlock)
    .map((object) => object.subDiagram);
}

/** Returns the render category for a modeled diagram object. */
function getObjectKind(object: DiagramObject): string | null {
  if (object instanceof DiagramClusterConstant) return 'cluster-constant';
  if (object instanceof DiagramScalarConstant) return 'scalar-constant';
  if (object instanceof DiagramFrontPanelTerminal) return 'front-panel-terminal';
  if (object instanceof DiagramLabel) return 'label';
  return null;
}

/** Collects renderable objects from a diagram and its nested frames. */
function getRenderedObjects(model: BlockDiagramModel): DiagramObject[] {
  const objects: DiagramObject[] = [];
  const visitObject = (object: DiagramObject): void => {
    if (getObjectKind(object) != null) {
      objects.push(object);
    }
    if (object instanceof DiagramStructureBlock) {
      for (const frame of object.subDiagram.frames) {
        visitModel(frame);
      }
    }
    for (const child of object.children) {
      visitObject(child);
    }
  };
  const visitModel = (diagramModel: BlockDiagramModel): void => {
    for (const object of diagramModel.objects) {
      visitObject(object);
    }
  };
  visitModel(model);
  return objects;
}

describe('diagram render order', () => {
  it('retains heap element order and accounts for every list entry', () => {
    const vi = new ViFile(new BufferedFile(new Uint8Array(readFileSync(fixturePath)), fixturePath));
    const heapTree = new ViBlockDiagram(vi).tree;
    const model = BlockDiagramModel.fromHeapTree(heapTree, vi.getDFDS());
    if (model == null) {
      throw new Error('Could not find block diagram in the render-order fixture');
    }

    const zPlaneList = model.node.findChildByTagName('zPlaneList');
    const sourceElements = zPlaneList?.children ?? [];
    const sourceIndexesByUid = new Map(sourceElements.flatMap((node, index) => {
      const uid = node.getUid();
      return uid == null ? [] : [[uid, index] as const];
    }));
    const rootIndexes = model.objects.map(({ sourceNode }) => {
      const sourceIndex = sourceIndexesByUid.get(sourceNode.getUid() ?? -1);
      if (sourceIndex == null) {
        throw new Error('Diagram object does not reference a diagram list entry');
      }
      return sourceIndex;
    });
    const inScopeObjects = model.objects.flatMap((object) => [...object.walk()]);
    const frontPanelTerminals = inScopeObjects.filter(
      (object): object is DiagramFrontPanelTerminal => object instanceof DiagramFrontPanelTerminal,
    );
    const subDiagrams = getSubDiagrams(model);
    const frontPanelTerminalUids = new Set(
      frontPanelTerminals.map(({ sourceNode }) => sourceNode.getUid()),
    );
    const signalCount = model.node.findChildByTagName('signalList')?.children.filter(
      (signal) => signal instanceof HeapNodeBasicClass && signal.matchesClassName('signal'),
    ).length ?? 0;
    const renderableObjects = getRenderedObjects(model);

    expect(renderableObjects.length).toBeGreaterThan(0);
    expect(new Set(renderableObjects.map((object) => getObjectKind(object))).size).toBeGreaterThan(1);
    expect(frontPanelTerminals.length).toBeGreaterThan(0);
    expect(model.objects.filter((object) => object instanceof DiagramClusterConstant)).toHaveLength(2);
    expect(model.objects.filter(
      (object) => object instanceof DiagramScalarConstant && object.kind === 'string',
    )).toHaveLength(1);
    expect(sourceElements.some((entry) =>
      entry instanceof HeapNodeBasicClass
      && entry.className == null
      && entry.getUid() != null
      && frontPanelTerminalUids.has(entry.getUid()),
    )).toBe(true);
    expect(model.wires).toHaveLength(signalCount);
    expect(subDiagrams.length).toBeGreaterThan(0);
    expect(inScopeObjects.filter((object) => object.className === 'mux')).toHaveLength(2);
    expect(model.objects).toHaveLength(sourceElements.length);
    expect(model.objects.every(({ sourceNode }) => sourceNode instanceof HeapNodeBasicClass)).toBe(true);
    expect(inScopeObjects.every((object) => object instanceof DiagramObject)).toBe(true);
    expect(model.objects.every((object) =>
      object.relativeBounds instanceof Rectangle && object.bounds instanceof Rectangle,
    )).toBe(true);
    const primitives = inScopeObjects.filter(
      (object): object is DiagramPrimitive => object instanceof DiagramPrimitive,
    );
    expect(primitives.length).toBeGreaterThan(0);
    for (const primitive of primitives) {
      const termList = primitive.sourceNode.findChildByTagName('termList');
      const directTermUids = (termList?.children ?? [])
        .filter((term) => term instanceof HeapNodeBasicClass && term.matchesClassName('term'))
        .map((term) => term.getUid())
        .filter((uid): uid is number => uid != null);
      const terminalPositions = primitive.getTerminalPositions();
      expect(directTermUids.every((uid) => terminalPositions.has(uid))).toBe(true);
    }
    expect(model.wires.every((wire) => wire.routes.every((route) => route.length >= 2))).toBe(true);
    expect(rootIndexes).toEqual([...rootIndexes].sort((left, right) => left - right));

    const svg = DiagramSvgRenderer.renderModel(model);
    const allDiagramModels = getDiagramModels(model);
    expect(svg.match(/data-unmodeled="true"/g)?.length ?? 0).toBe(
      allDiagramModels.reduce((count, diagramModel) =>
        count + diagramModel.objects.filter(
          (object) => object instanceof DiagramUnknown && object.children.length === 0,
        ).length,
      0),
    );
    let searchOffset = 0;
    for (const object of renderableObjects) {
      const kind = getObjectKind(object);
      if (kind == null) {
        continue;
      }
      const marker = `<g class="diagram-element ${kind}">`;
      const markerIndex = svg.indexOf(marker, searchOffset);
      expect(markerIndex).toBeGreaterThanOrEqual(searchOffset);
      searchOffset = markerIndex + marker.length;
    }
  });
});

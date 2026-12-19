import { HeapNode } from '../heap-storage/heap-node';
import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { DiagramBlock } from './diagram-block';
import { DiagramClusterConstant } from './diagram-cluster-constant';
import { DiagramFrontPanelTerminal } from './diagram-front-panel-terminal';
import { DiagramLabel } from './diagram-label';
import { DiagramBounds, DiagramObject, DiagramObjectGroup, DiagramPoint } from './diagram-object';
import { DiagramScalarConstant } from './diagram-scalar-constant';
import { DiagramWire } from './diagram-wire';
import { DFDS } from '../container/dfds';
import { BaseSubDiagram } from './base-sub-diagram';
import { DiagramFlatSequence } from './diagram-flat-sequence';
import { DiagramStructureBlock } from './diagram-structure-block';
import { DiagramObjectFactory, type DiagramObjectBuildContext } from './diagram-object-factory';

/** Projects the parsed heap tree into render-ready block-diagram elements. */
export class BlockDiagramModel {
  private cachedObjects: DiagramObject[] | null = null;
  private cachedBlocks: readonly DiagramBlock[] | null = null;
  private cachedClusterConstants: readonly DiagramClusterConstant[] | null = null;
  private cachedScalarConstants: readonly DiagramScalarConstant[] | null = null;
  private cachedFrontPanelTerminals: readonly DiagramFrontPanelTerminal[] | null = null;
  private cachedLabels: readonly DiagramLabel[] | null = null;
  private cachedSubDiagrams: readonly BaseSubDiagram[] | null = null;

  public readonly objects: readonly DiagramObject[];
  public readonly wires: readonly DiagramWire[];
  public readonly extent: DiagramBounds;

  public constructor(
    public readonly node: HeapNode,
    dfds: DFDS | null = null,
    public readonly name = 'Block diagram',
    public readonly ownerNode: HeapNode | null = null,
    externalTerminalPositions: ReadonlyMap<number, DiagramPoint> = new Map(),
  ) {
    const elements = BlockDiagramModel.getDiagramElements(node);
    const buildContext: DiagramObjectBuildContext = {
      dfds,
      indicatorUids: BlockDiagramModel.getIndicatorUids(node),
      modeledTerminalNodes: new Set<HeapNode>(),
      createFrameModel: (frameNode, frameName, frameOwner, positions) =>
        new BlockDiagramModel(frameNode, dfds, frameName, frameOwner, positions),
    };
    this.objects = elements.map((element) =>
      DiagramObjectFactory.create(element, buildContext),
    );
    this.wires = BlockDiagramModel.getWires(
      node,
      elements,
      externalTerminalPositions,
      this.subDiagrams,
    );
    this.extent = BlockDiagramModel.getExtent(
      this.blocks,
      this.clusterConstants,
      this.scalarConstants,
      this.frontPanelTerminals,
      this.labels,
      this.wires,
    );
  }

  public get blocks(): readonly DiagramBlock[] {
    return this.cachedBlocks ??= this.getObjects(
      (object): object is DiagramBlock => object instanceof DiagramBlock,
    );
  }

  public get clusterConstants(): readonly DiagramClusterConstant[] {
    return this.cachedClusterConstants ??= this.getObjects(
      (object): object is DiagramClusterConstant => object instanceof DiagramClusterConstant,
    );
  }

  public get scalarConstants(): readonly DiagramScalarConstant[] {
    return this.cachedScalarConstants ??= this.getObjects(
      (object): object is DiagramScalarConstant => object instanceof DiagramScalarConstant,
    );
  }

  public get frontPanelTerminals(): readonly DiagramFrontPanelTerminal[] {
    return this.cachedFrontPanelTerminals ??= this.getObjects(
      (object): object is DiagramFrontPanelTerminal => object instanceof DiagramFrontPanelTerminal,
    );
  }

  public get labels(): readonly DiagramLabel[] {
    return this.cachedLabels ??= this.getObjects(
      (object): object is DiagramLabel => object instanceof DiagramLabel,
    );
  }

  public get subDiagrams(): readonly BaseSubDiagram[] {
    return this.cachedSubDiagrams ??= this.getObjects(
      (object): object is DiagramStructureBlock => object instanceof DiagramStructureBlock,
    )
      .map((structureBlock) => structureBlock.subDiagram);
  }

  public get unmodeledElements(): readonly HeapNode[] {
    return this.objects
      .filter((object) => object instanceof DiagramObjectGroup && object.children.length === 0)
      .map(({ sourceNode }) => sourceNode);
  }

  private getObjects<T extends DiagramObject>(
    isObjectType: (object: DiagramObject) => object is T,
  ): T[] {
    this.cachedObjects ??= this.objects.flatMap((object) => [...object.walk()]);
    return this.cachedObjects.filter(isObjectType);
  }

  public static fromHeapTree(tree: HeapNode[], dfds: DFDS | null = null): BlockDiagramModel | null {
    const diagram = BlockDiagramModel.findDiagram(tree);
    return diagram == null ? null : new BlockDiagramModel(diagram, dfds);
  }

  private static findDiagram(nodes: HeapNode[]): HeapNode | null {
    for (const node of nodes) {
      if (HeapNodeBasicClass.getClassName(node) === 'diag') {
        return node;
      }
      const nested = node.findNodeUntil('diag', BlockDiagramModel.isDiagramBoundary);
      if (nested != null) {
        return nested;
      }
    }
    return null;
  }

  private static isDiagramBoundary(node: HeapNode): boolean {
    return node.tagName === 'diagramList'
      || node.tagName === 'sequenceList'
      || HeapNodeBasicClass.getClassName(node) === 'diag';
  }

  private static getDiagramElements(diagram: HeapNode): HeapNode[] {
    const elements: HeapNode[] = [];
    for (const child of diagram.children) {
      if (child.tagName === 'zPlaneList' || child.tagName === 'nodeList') {
        elements.push(...child.children);
      }
    }
    return elements;
  }

  private static getWires(
    diagram: HeapNode,
    elements: HeapNode[],
    externalTerminalPositions: ReadonlyMap<number, DiagramPoint>,
    subDiagrams: readonly BaseSubDiagram[],
  ): DiagramWire[] {
    const terminalPositions = new Map(externalTerminalPositions);
    for (const [uid, point] of DiagramWire.getTerminalPositions(elements)) {
      terminalPositions.set(uid, point);
    }
    for (const subDiagram of subDiagrams) {
      if (!(subDiagram instanceof DiagramFlatSequence)) {
        continue;
      }

      const bounds = DiagramObject.readBounds(subDiagram.ownerNode);
      if (bounds == null) {
        continue;
      }
      subDiagram.frameNodes.forEach((frameNode, index) => {
        const offset = subDiagram.frameOffsets[index] ?? { x: 0, y: 0 };
        for (const [uid, point] of DiagramObjectFactory.getSequenceFrameTerminalPositions(frameNode)) {
          terminalPositions.set(uid, {
            x: bounds.left + offset.x + point.x,
            y: bounds.top + offset.y + point.y,
          });
        }
      });
    }

    const signalList = diagram.findChild('signalList');
    const wires: DiagramWire[] = [];
    for (const signal of signalList?.children ?? []) {
      if (HeapNodeBasicClass.getClassName(signal) !== 'signal') {
        continue;
      }
      const wire = new DiagramWire(signal, terminalPositions);
      if (wire.routes.length > 0) {
        wires.push(wire);
      }
    }
    return wires;
  }

  private static getIndicatorUids(diagram: HeapNode): Set<number> {
    const signalList = diagram.findChild('signalList');
    const indicatorUids = new Set<number>();
    for (const signal of signalList?.children ?? []) {
      if (HeapNodeBasicClass.getClassName(signal) !== 'signal') {
        continue;
      }
      const termList = signal.findChild('termList');
      // The first signal endpoint is the source; subsequent FP endpoints are indicators.
      for (const terminal of (termList?.children ?? []).slice(1)) {
        const uid = terminal.getUid();
        if (uid != null) {
          indicatorUids.add(uid);
        }
      }
    }
    return indicatorUids;
  }

  private static getExtent(
    blocks: readonly DiagramBlock[],
    clusterConstants: readonly DiagramClusterConstant[],
    scalarConstants: readonly DiagramScalarConstant[],
    frontPanelTerminals: readonly DiagramFrontPanelTerminal[],
    labels: readonly DiagramLabel[],
    wires: readonly DiagramWire[],
  ): DiagramBounds {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const { bounds } of [...blocks, ...clusterConstants, ...scalarConstants, ...frontPanelTerminals, ...labels]) {
      xs.push(bounds.left, bounds.right);
      ys.push(bounds.top, bounds.bottom);
    }
    for (const { labelBounds } of frontPanelTerminals) {
      if (labelBounds != null) {
        xs.push(labelBounds.left, labelBounds.right);
        ys.push(labelBounds.top, labelBounds.bottom);
      }
    }
    for (const { routes } of wires) {
      for (const route of routes) {
        for (const point of route) {
          xs.push(point.x);
          ys.push(point.y);
        }
      }
    }
    if (xs.length === 0) {
      return { left: 0, top: 0, right: 100, bottom: 100 };
    }
    return {
      left: Math.min(...xs),
      top: Math.min(...ys),
      right: Math.max(...xs),
      bottom: Math.max(...ys),
    };
  }
}

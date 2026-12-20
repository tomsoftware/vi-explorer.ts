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
import { HeapNodeBasicList } from '../heap-storage/heap-node-basic-list';
import { HeapNodeRect } from '../heap-storage/heap-node-rect';
import { diagramBoundsFromRect } from './diagram-object';

/** Projects the parsed heap tree into render-ready block-diagram elements. */
export class BlockDiagramModel {
  public readonly objects: readonly DiagramObject[];
  public readonly wires: readonly DiagramWire[];
  public readonly extent: DiagramBounds;

  /** Builds diagram objects from z-plane entries and resolves linked terminals. */
  public constructor(
    public readonly node: HeapNodeBasicClass,
    dfds: DFDS | null = null,
    public readonly name = 'Block diagram',
    public readonly ownerNode: HeapNodeBasicClass | null = null,
    externalTerminalPositions: ReadonlyMap<number, DiagramPoint> = new Map(),
  ) {
    const buildContext: DiagramObjectBuildContext = {
      dfds,
      indicatorUids: BlockDiagramModel.getIndicatorUids(node),
      createFrameModel: (frameNode, frameName, frameOwner, positions) =>
        new BlockDiagramModel(frameNode, dfds, frameName, frameOwner, positions),
    };
    const zPlaneList = node.findChildByTagName('zPlaneList');
    if (zPlaneList != null && !(zPlaneList instanceof HeapNodeBasicList)) {
      throw new Error('Diagram list <zPlaneList> is not a HeapNodeBasicList');
    }
    const nodeList = node.findChildByTagName('nodeList');
    const linkedTerminals = BlockDiagramModel.getFrontPanelTerminalsByUid(nodeList);
    const objects: DiagramObject[] = [];
    for (const entry of zPlaneList?.children ?? []) {
      const element = BlockDiagramModel.resolveZPlaneEntry(entry, linkedTerminals);
      objects.push(DiagramObjectFactory.create(
        element,
        buildContext,
        BlockDiagramModel.getElementOrigin(element),
      ));
    }
    this.objects = objects;
    this.wires = BlockDiagramModel.getWires(
      node,
      objects,
      externalTerminalPositions,
      this.subDiagrams,
    );
    this.extent = BlockDiagramModel.getExtent(this.objects, this.wires);
  }

  /** Returns all block objects in the diagram tree. */
  public get blocks(): readonly DiagramBlock[] {
    return this.getObjects(
      (object): object is DiagramBlock => object instanceof DiagramBlock,
    );
  }

  /** Returns all cluster constants in the diagram tree. */
  public get clusterConstants(): readonly DiagramClusterConstant[] {
    return this.getObjects(
      (object): object is DiagramClusterConstant => object instanceof DiagramClusterConstant,
    );
  }

  /** Returns all scalar constants in the diagram tree. */
  public get scalarConstants(): readonly DiagramScalarConstant[] {
    return this.getObjects(
      (object): object is DiagramScalarConstant => object instanceof DiagramScalarConstant,
    );
  }

  /** Returns all front-panel terminals in the diagram tree. */
  public get frontPanelTerminals(): readonly DiagramFrontPanelTerminal[] {
    return this.getObjects(
      (object): object is DiagramFrontPanelTerminal => object instanceof DiagramFrontPanelTerminal,
    );
  }

  /** Returns all labels in the diagram tree. */
  public get labels(): readonly DiagramLabel[] {
    return this.getObjects(
      (object): object is DiagramLabel => object instanceof DiagramLabel,
    );
  }

  /** Returns all nested subdiagrams in the diagram tree. */
  public get subDiagrams(): readonly BaseSubDiagram[] {
    const subDiagrams: BaseSubDiagram[] = [];
    for (const object of this.getObjects(
      (candidate): candidate is DiagramStructureBlock => candidate instanceof DiagramStructureBlock,
    )) {
      subDiagrams.push(object.subDiagram);
    }
    return subDiagrams;
  }

  /** Returns source nodes for unmodeled, empty root objects. */
  public get unmodeledElements(): readonly HeapNode[] {
    const nodes: HeapNode[] = [];
    for (const object of this.objects) {
      if (object instanceof DiagramObjectGroup && object.children.length === 0) {
        nodes.push(object.sourceNode);
      }
    }
    return nodes;
  }

  /** Selects objects of a requested model type while preserving tree order. */
  private getObjects<T extends DiagramObject>(
    isObjectType: (object: DiagramObject) => object is T,
  ): T[] {
    const objects: T[] = [];
    for (const root of this.objects) {
      for (const object of root.walk()) {
        if (isObjectType(object)) {
          objects.push(object);
        }
      }
    }
    return objects;
  }

  /** Creates a diagram model from a parsed heap tree, when one is present. */
  public static fromHeapTree(tree: HeapNode[], dfds: DFDS | null = null): BlockDiagramModel | null {
    const diagram = BlockDiagramModel.findDiagram(tree);
    return diagram == null ? null : new BlockDiagramModel(diagram, dfds);
  }

  /** Finds the explicit root diagram node in a heap tree. */
  private static findDiagram(nodes: HeapNode[]): HeapNodeBasicClass | null {
    for (const rootObject of nodes) {
      if (!(rootObject instanceof HeapNodeBasicClass) || rootObject.tagName !== 'SL__rootObject') {
        continue;
      }
      const root = rootObject.findChildByTagName('root');
      if (root instanceof HeapNodeBasicClass && root.matchesClassName('diag')) {
        return root;
      }
    }
    return null;
  }

  /** Resolves a classless z-plane link to its terminal in nodeList. */
  private static resolveZPlaneEntry(
    entry: HeapNode,
    linkedTerminals: ReadonlyMap<number, HeapNodeBasicClass>,
  ): HeapNodeBasicClass {
    if (!(entry instanceof HeapNodeBasicClass)) {
      throw new Error(`Diagram list entry <${entry.tagName}> is not a HeapNodeBasicClass`);
    }
    if (entry.className != null) {
      return entry;
    }

    const uid = entry.getUid();
    return uid == null ? entry : linkedTerminals.get(uid) ?? entry;
  }

  /** Indexes fPTerm children found at nodeList > sRN > termList by UID. */
  private static getFrontPanelTerminalsByUid(
    nodeList: HeapNode | null,
  ): Map<number, HeapNodeBasicClass> {
    if (nodeList == null) {
      return new Map();
    }
    if (!(nodeList instanceof HeapNodeBasicList)) {
      throw new Error('Diagram list <nodeList> is not a HeapNodeBasicList');
    }

    const terminalsByUid = new Map<number, HeapNodeBasicClass>();
    for (const node of nodeList.children) {
      if (!(node instanceof HeapNodeBasicClass) || !node.matchesClassName('sRN')) {
        continue;
      }
      const termList = node.findChildByTagName('termList');
      for (const terminal of termList?.children ?? []) {
        if (!(terminal instanceof HeapNodeBasicClass) || !terminal.matchesClassName('fPTerm')) {
          continue;
        }
        const uid = terminal.getUid();
        if (uid != null) {
          terminalsByUid.set(uid, terminal);
        }
      }
    }
    return terminalsByUid;
  }

  /** Calculates the local drawing origin for one diagram entry. */
  private static getElementOrigin(node: HeapNodeBasicClass): DiagramPoint {
    if (
      node.matchesClassName('term')
      || node.matchesClassName('sRN')
      || node.matchesClassName('hiddenFBNode')
    ) {
      return { x: 0, y: 0 };
    }

    const boundsNode = node.findChildByTagName('bounds');
    return boundsNode instanceof HeapNodeRect
      ? { x: boundsNode.left, y: boundsNode.top }
      : { x: 0, y: 0 };
  }

  /** Builds signal wires using terminal positions from this diagram scope. */
  private static getWires(
    diagram: HeapNodeBasicClass,
    objects: readonly DiagramObject[],
    externalTerminalPositions: ReadonlyMap<number, DiagramPoint>,
    subDiagrams: readonly BaseSubDiagram[],
  ): DiagramWire[] {
    const terminalPositions = new Map(externalTerminalPositions);
    for (const [uid, point] of DiagramWire.getTerminalPositions(
      BlockDiagramModel.getSourceNodes(objects),
    )) {
      terminalPositions.set(uid, point);
    }
    for (const subDiagram of subDiagrams) {
      if (!(subDiagram instanceof DiagramFlatSequence)) {
        continue;
      }

      const boundsNode = subDiagram.ownerNode.findChildByTagName('bounds');
      const bounds = boundsNode instanceof HeapNodeRect
        ? diagramBoundsFromRect(boundsNode)
        : null;
      if (bounds == null) {
        continue;
      }
      subDiagram.frameNodes.forEach((frameNode, index) => {
        const offset = subDiagram.frameOffsets[index] ?? { x: 0, y: 0 };
        for (const [uid, point] of DiagramFlatSequence.getSequenceFrameTerminalPositions(frameNode)) {
          terminalPositions.set(uid, {
            x: bounds.left + offset.x + point.x,
            y: bounds.top + offset.y + point.y,
          });
        }
      });
    }

    const signalList = diagram.findChildByTagName('signalList');
    const wires: DiagramWire[] = [];
    for (const signal of signalList?.children ?? []) {
      if (!(signal instanceof HeapNodeBasicClass) || !signal.matchesClassName('signal')) {
        continue;
      }
      const wire = new DiagramWire(signal, terminalPositions);
      if (wire.routes.length > 0) {
        wires.push(wire);
      }
    }
    return wires;
  }

  /** Enumerates source nodes for top-level diagram objects. */
  private static *getSourceNodes(objects: readonly DiagramObject[]): Generator<HeapNodeBasicClass> {
    for (const object of objects) {
      yield object.sourceNode;
    }
  }

  /** Collects terminal UIDs used to identify indicators. */
  private static getIndicatorUids(diagram: HeapNodeBasicClass): Set<number> {
    const signalList = diagram.findChildByTagName('signalList');
    const indicatorUids = new Set<number>();
    for (const signal of signalList?.children ?? []) {
      if (!(signal instanceof HeapNodeBasicClass) || !signal.matchesClassName('signal')) {
        continue;
      }
      const termList = signal.findChildByTagName('termList');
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

  /** Calculates the diagram bounds from renderable objects and wire routes. */
  private static getExtent(
    objects: readonly DiagramObject[],
    wires: readonly DiagramWire[],
  ): DiagramBounds {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const root of objects) {
      for (const object of root.walk()) {
        if (
          object instanceof DiagramBlock
          || object instanceof DiagramClusterConstant
          || object instanceof DiagramScalarConstant
          || object instanceof DiagramFrontPanelTerminal
          || object instanceof DiagramLabel
        ) {
          xs.push(object.bounds.left, object.bounds.right);
          ys.push(object.bounds.top, object.bounds.bottom);
        }
        if (object instanceof DiagramFrontPanelTerminal && object.labelBounds != null) {
          xs.push(object.labelBounds.left, object.labelBounds.right);
          ys.push(object.labelBounds.top, object.labelBounds.bottom);
        }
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

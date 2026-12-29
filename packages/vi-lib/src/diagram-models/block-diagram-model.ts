import { HeapNode } from '../heap-storage/heap-node';
import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { DiagramObject } from './diagram-object';
import { DiagramFrontPanelTerminal } from './diagram-front-panel-terminal';
import { Rectangle } from '../heap-storage/rectangle';
import { Point } from '../heap-storage/point';
import { DiagramWire } from './diagram-wire';
import { DiagramStructureBlock } from './diagram-structure-block';
import { DiagramFlatSequence } from './diagram-flat-sequence';
import { DFDS } from '../container/dfds';
import { DiagramObjectFactory, type DiagramObjectBuildContext } from './diagram-object-factory';
import { HeapNodeBasicList } from '../heap-storage/heap-node-basic-list';
import { HeapNodeRect } from '../heap-storage/heap-node-rect';

/** Projects the parsed heap tree into render-ready block-diagram elements. */
export class BlockDiagramModel {
  public readonly objects: readonly DiagramObject[];
  public readonly wires: readonly DiagramWire[];
  public readonly extent: Rectangle;

  /** Builds diagram objects from z-plane entries and resolves linked nodes. */
  public constructor(
    public readonly node: HeapNodeBasicClass,
    dfds: DFDS | null = null,
    public readonly name = 'Block diagram',
    public readonly ownerNode: HeapNodeBasicClass | null = null,
    externalTerminalPositions: ReadonlyMap<number, Point> = new Map(),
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
    const linkedNodes = BlockDiagramModel.getTermListNodesByUid(nodeList);
    const objects: DiagramObject[] = [];
    for (const entry of zPlaneList?.children ?? []) {
      const element = BlockDiagramModel.resolveZPlaneEntry(entry, linkedNodes);
      const diagramObject = DiagramObjectFactory.create(
        element,
        buildContext,
        BlockDiagramModel.getElementOrigin(element),
      );

      if (diagramObject == null) {
        continue;
      }

      objects.push(diagramObject);
    }
    this.objects = objects;
    this.wires = BlockDiagramModel.getWires(
      node,
      objects,
      externalTerminalPositions,
    );
    this.extent = BlockDiagramModel.getExtent(this.objects, this.wires);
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

  /** Resolves a classless z-plane link to its object in nodeList. */
  private static resolveZPlaneEntry(
    entry: HeapNode,
    linkedNodes: ReadonlyMap<number, HeapNodeBasicClass>,
  ): HeapNodeBasicClass {
    if (!(entry instanceof HeapNodeBasicClass)) {
      throw new Error(`Diagram list entry <${entry.tagName}> is not a HeapNodeBasicClass`);
    }
    if (entry.className != null) {
      return entry;
    }

    const uid = entry.getUid();
    return uid == null ? entry : linkedNodes.get(uid) ?? entry;
  }

  /** Indexes classed nodes under nodeList > sRN > termList by UID. */
  private static getTermListNodesByUid(
    nodeList: HeapNode | null,
  ): Map<number, HeapNodeBasicClass> {
    if (nodeList == null) {
      return new Map();
    }
    if (!(nodeList instanceof HeapNodeBasicList)) {
      throw new Error('Diagram list <nodeList> is not a HeapNodeBasicList');
    }

    const nodesByUid = new Map<number, HeapNodeBasicClass>();
    for (const node of nodeList.children) {
      if (!(node instanceof HeapNodeBasicClass) || !node.matchesClassName('sRN')) {
        continue;
      }
      const termList = node.findChildByTagName('termList');
      for (const term of termList?.children ?? []) {
        if (!(term instanceof HeapNodeBasicClass) || term.className == null) {
          continue;
        }
        const uid = term.getUid();
        if (uid != null) {
          nodesByUid.set(uid, term);
        }
      }
    }
    return nodesByUid;
  }

  /** Calculates the local drawing origin for one diagram entry. */
  private static getElementOrigin(node: HeapNodeBasicClass): Point {
    if (
      node.matchesClassName('term')
      || node.matchesClassName('sRN')
      || node.matchesClassName('hiddenFBNode')
    ) {
      return Point.zero;
    }

    const boundsNode = node.findChildByTagName('bounds');
    return boundsNode instanceof HeapNodeRect
      ? boundsNode.rect.topLeft
      : Point.zero;
  }

  /** Builds signal wires using terminal positions from this diagram scope. */
  private static getWires(
    diagram: HeapNodeBasicClass,
    objects: readonly DiagramObject[],
    externalTerminalPositions: ReadonlyMap<number, Point>,
  ): DiagramWire[] {
    const terminalPositions = new Map(externalTerminalPositions);
    for (const object of objects) {
      for (const [uid, point] of object.getTerminalPositions()) {
        terminalPositions.set(uid, point);
      }
    }
    const diagramObjects = objects.flatMap((object) => [...object.walk()]);
    for (const object of diagramObjects) {
      if (!(object instanceof DiagramStructureBlock)) {
        continue;
      }
      const subDiagram = object.subDiagram;
      if (!(subDiagram instanceof DiagramFlatSequence)) {
        continue;
      }

      const boundsNode = subDiagram.ownerNode.findChildByTagName('bounds');
      const bounds = boundsNode instanceof HeapNodeRect
        ? boundsNode.rect
        : null;
      if (bounds == null) {
        continue;
      }
      subDiagram.frameNodes.forEach((frameNode, index) => {
        const offset = subDiagram.frameOffsets[index] ?? { x: 0, y: 0 };
        for (const [uid, point] of DiagramFlatSequence.getSequenceFrameTerminalPositions(frameNode)) {
          terminalPositions.set(
            uid,
            point.add(new Point(bounds.left + offset.x, bounds.top + offset.y)),
          );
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
  ): Rectangle {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const root of objects) {
      for (const object of root.walk()) {
        xs.push(object.bounds.left, object.bounds.right);
        ys.push(object.bounds.top, object.bounds.bottom);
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
      return Rectangle.fromWidthHeight(0, 0, 100, 100);
    }
    return Rectangle.fromBounds(
      Math.min(...ys),
      Math.min(...xs),
      Math.max(...ys),
      Math.max(...xs),
    );
  }
}

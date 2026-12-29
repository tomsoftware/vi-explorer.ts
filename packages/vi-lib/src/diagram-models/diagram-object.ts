import { Logger } from '@tomsoftware/logger';
import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { HeapNodeRect } from '../heap-storage/heap-node-rect';
import { Rectangle } from '../heap-storage/rectangle';
import { Point } from '../heap-storage/point';
import { HeapNode } from '../heap-storage/heap-node';
import { HeapNodeHelper } from '../heap-storage/heap-node-helper';
import { HeapNodeString } from '../heap-storage/heap-node-string';

export type DiagramTerminalPositions = ReadonlyMap<number, Point>;

/** A base class for all diagram objects and the fallback model for unrecognized nodes. */
export class DiagramObject {
  private static readonly logging = new Logger('DiagramObject');
  /** The source heap node from which this diagram object was created. */
  public readonly sourceNode: HeapNodeBasicClass;
  /** The child diagram nodes used for rendering */
  public readonly children: readonly DiagramObject[] = [];
  /** parent diagram node used for rendering */
  public readonly parent: DiagramObject | null = null;

  /** An additional offset for positioning the diagram object */
  public readonly positionOffset: Point = Point.zero;

  /** returns the class name of the diagram object */
  public get className(): string {
    return this.sourceNode.className ?? '';
  }

  /** returns the relative bounds of the diagram object */
  public readonly relativeBounds: Rectangle;
  
  /** returns the absolute bounds of the diagram object, taking into account the parent bounds */
  public get bounds(): Rectangle {
    return this.relativeBounds
      .translate(this.parent?.bounds.topLeft ?? Point.zero)
      .translate(this.positionOffset);
  }

  public readonly label: string;

  private static readLabel(sourceNode: HeapNodeBasicClass): string {
    for (const tagName of ['nodeName', 'name', 'methName', 'text']) {
      const value = HeapNodeHelper.findNodeUntil(sourceNode, tagName, DiagramObject.isDiagramBoundary);
      if (value instanceof HeapNodeString) {
        const label = value.value.asAscii.trim();
        if (label.length > 0) {
          return label;
        }
      }
    }
    return '';
  }

  /** Returns terminal coordinates contributed by this object. */
  public getTerminalPositions(): Map<number, Point> {
    const nodeClassName = this.className;
    const terminals = [
      ...HeapNodeHelper.findNodesUntil(this.sourceNode, 'term', DiagramObject.isDiagramBoundary),
      ...HeapNodeHelper.findNodesUntil(this.sourceNode, 'fPTerm', DiagramObject.isDiagramBoundary),
    ];
    if (nodeClassName === 'term' || nodeClassName === 'fPTerm') {
      terminals.unshift(this.sourceNode);
    }

    const base = nodeClassName !== 'sRN' && nodeClassName !== 'hiddenFBNode'
      ? this.bounds.topLeft
      : Point.zero;
    const positions = new Map<number, Point>();
    for (const terminal of terminals) {
      const position = this.getTerminalPosition(terminal);
      if (position == null) {
        continue;
      }
      const terminalClassName = HeapNodeBasicClass.getClassName(terminal);
      const absolute = terminalClassName === 'fPTerm'
        ? position
        : position.add(base);
      for (const uid of DiagramObject.getUids(terminal)) {
        positions.set(uid, absolute);
      }
    }
    return positions;
  }

  public *walk(): Generator<DiagramObject> {
    yield this;
    for (const child of this.children) {
      yield* child.walk();
    }
  }

  public static fallbackFromHeapNode(node: HeapNodeBasicClass): DiagramObject {
    return new DiagramObject(node);
  }

  private static boundsFromNode(sourceNode: HeapNodeBasicClass): Rectangle {
    const boundsNode = sourceNode.findChildByTagName('bounds');
    if (boundsNode instanceof HeapNodeRect) {
      return boundsNode.rect;
    }
    DiagramObject.logging.warn(`Diagram object ${sourceNode.className ?? sourceNode.tagName} has no bounds`);
    return Rectangle.zero;
  }

  public constructor(
    sourceNode: HeapNodeBasicClass,
    parent: DiagramObject | null = null,
    children: readonly DiagramObject[] = [],
    positionOffset: Point = Point.zero,
    relativeBounds?: Rectangle,
  ) {
    this.sourceNode = sourceNode;
    this.children = children;
    this.parent = parent;
    this.positionOffset = positionOffset;
    this.relativeBounds = relativeBounds ?? DiagramObject.boundsFromNode(sourceNode);
    this.label = DiagramObject.readLabel(sourceNode);
  }

  protected getTerminalPosition(node: HeapNode): Point | null {
    if (HeapNodeBasicClass.getClassName(node) === 'fPTerm') {
      const bounds = node.findChildByTagName('bounds');
      return bounds instanceof HeapNodeRect ? bounds.rect.center : null;
    }

    const parameter = HeapNodeHelper.findChildByClassName(node, 'parm');
    const parameterBounds = parameter?.findChildByTagName('termBounds');
    if (parameterBounds instanceof HeapNodeRect) {
      return parameterBounds.rect.center;
    }
    const dco = node.findChildByTagName('dco');
    const dcoBounds = dco?.findChildByTagName('termBounds');
    if (dcoBounds instanceof HeapNodeRect) {
      return dcoBounds.rect.center;
    }

    const display = dco?.findChildByTagName('ddo');
    if (display != null) {
      const cluster = HeapNodeBasicClass.getClassName(display) === 'stdClust'
        ? display
        : HeapNodeHelper.findChildByClassName(display, 'stdClust');
      const clusterBounds = cluster?.findChildByTagName('bounds');
      if (clusterBounds instanceof HeapNodeRect) {
        return clusterBounds.rect.center;
      }
    }

    if (node instanceof HeapNodeBasicClass) {
      const bounds = node.findChildByTagName('bounds');
      return bounds instanceof HeapNodeRect ? bounds.rect.center : null;
    }
    return null;
  }

  private static getUids(node: HeapNode): number[] {
    const uids = new Set<number>();
    for (const current of [node, ...node.findNodesType(HeapNode)]) {
      const uid = current.getUid();
      if (uid != null) {
        uids.add(uid);
      }
    }
    return [...uids];
  }

  protected static isDiagramBoundary(node: HeapNode): boolean {
    return node.tagName === 'diagramList'
      || node.tagName === 'sequenceList'
      || HeapNodeBasicClass.getClassName(node) === 'diag';
  }
}

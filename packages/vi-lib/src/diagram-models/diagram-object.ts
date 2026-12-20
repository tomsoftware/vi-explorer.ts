import { HeapNode } from "../heap-storage/heap-node";
import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeHelper } from "../heap-storage/heap-node-helper";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";

export interface DiagramBounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface DiagramPoint {
  readonly x: number;
  readonly y: number;
}

export abstract class DiagramObject {
  public constructor(
    public readonly sourceNode: HeapNodeBasicClass,
    public readonly children: readonly DiagramObject[] = [],
  ) {}

  public *walk(): Generator<DiagramObject> {
    yield this;
    for (const child of this.children) {
      yield* child.walk();
    }
  }

  public static readBounds(node: HeapNode): DiagramBounds | null {
    const rect = node.findChildByTagName('bounds') ?? HeapNodeHelper.findNodeUntil(
      node,
      'bounds',
      (child) => child.tagName === 'diagramList'
        || child.tagName === 'sequenceList'
        || HeapNodeBasicClass.getClassName(child) === 'diag',
    );
    if (!(rect instanceof HeapNodeRect)) {
      return null;
    }
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
    };
  }

  public requireBounds(node: HeapNode = this.sourceNode): DiagramBounds {
    const bounds = DiagramObject.readBounds(node);
    if (bounds == null) {
      throw new Error(`Diagram element ${HeapNodeBasicClass.getClassName(node) ?? node.tagName} has no bounds`);
    }
    return bounds;
  }
}

export class DiagramObjectGroup extends DiagramObject {}
import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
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

export function diagramBoundsFromRect(rect: HeapNodeRect): DiagramBounds {
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
  };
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

}

export class DiagramObjectGroup extends DiagramObject {}
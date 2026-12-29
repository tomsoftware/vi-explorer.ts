import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { BaseSubDiagram } from './base-sub-diagram';
import { DiagramObject } from './diagram-object';
import { Rectangle } from '../heap-storage/rectangle';
import { Point } from '../heap-storage/point';

export class DiagramStructureBlock extends DiagramObject {
  public constructor(
    node: HeapNodeBasicClass,
    children: readonly DiagramObject[],
    subDiagram: BaseSubDiagram,
    bounds?: Rectangle,
  ) {
    super(node, null, children, Point.zero, bounds);
    this.subDiagram = subDiagram;
  }

  public readonly subDiagram: BaseSubDiagram;
}

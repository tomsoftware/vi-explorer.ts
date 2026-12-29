import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { BaseSubDiagram } from './base-sub-diagram';
import { DiagramObject } from './diagram-block';
import { DiagramObject } from './diagram-object';

export class DiagramStructureBlock extends DiagramObject {
  public constructor(
    node: HeapNodeBasicClass,
    children: readonly DiagramObject[],
    subDiagram: BaseSubDiagram,
  ) {
    super(node, children);
    this.subDiagram = subDiagram;
  }

  public readonly subDiagram: BaseSubDiagram;
}

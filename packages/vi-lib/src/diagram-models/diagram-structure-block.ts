import { HeapNode } from '../heap-storage/heap-node';
import { BaseSubDiagram } from './base-sub-diagram';
import { DiagramBlock } from './diagram-block';
import { DiagramObject } from './diagram-object';

export class DiagramStructureBlock extends DiagramBlock {
  public constructor(
    node: HeapNode,
    children: readonly DiagramObject[],
    subDiagram: BaseSubDiagram,
    bounds: DiagramBlock['bounds'],
  ) {
    super(node, children, bounds);
    this.subDiagram = subDiagram;
  }

  public readonly subDiagram: BaseSubDiagram;
}

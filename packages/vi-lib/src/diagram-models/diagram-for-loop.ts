import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { BaseSubDiagram } from './base-sub-diagram';
import type { BlockDiagramModel } from './block-diagram-model';

/** A loop body has one diagram frame, executed once per iteration. */
export class DiagramForLoop extends BaseSubDiagram {
  public constructor(
    ownerNode: HeapNodeBasicClass,
    frameNodes: HeapNodeBasicClass[],
    frames: BlockDiagramModel[],
  ) {
    super(ownerNode, frameNodes.slice(0, 1), frames.slice(0, 1));
  }
}

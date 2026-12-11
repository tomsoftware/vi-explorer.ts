import { HeapNode } from '../heap-storage/heap-node';
import { BaseSubDiagram } from './base-sub-diagram';
import type { BlockDiagramModel } from './block-diagram-model';

/** A loop body has one diagram frame, executed once per iteration. */
export class DiagramForLoop extends BaseSubDiagram {
  public constructor(
    ownerNode: HeapNode,
    frameNodes: HeapNode[],
    frames: BlockDiagramModel[],
  ) {
    super(ownerNode, frameNodes.slice(0, 1), frames.slice(0, 1));
  }
}

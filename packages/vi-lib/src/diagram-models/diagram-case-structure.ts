import { HeapNode } from '../heap-storage/heap-node';
import { BaseSubDiagram } from './base-sub-diagram';
import type { BlockDiagramModel } from './block-diagram-model';

/** A case-style structure exposes one selectable frame at a time. */
export class DiagramCaseStructure extends BaseSubDiagram {
  public constructor(
    ownerNode: HeapNode,
    frameNodes: HeapNode[],
    frames: BlockDiagramModel[],
  ) {
    super(ownerNode, frameNodes, frames);
  }
}

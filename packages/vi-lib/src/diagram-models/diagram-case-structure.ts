import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { BaseSubDiagram } from './base-sub-diagram';
import type { BlockDiagramModel } from './block-diagram-model';

/** A case-style structure exposes one selectable frame at a time. */
export class DiagramCaseStructure extends BaseSubDiagram {
  public constructor(
    ownerNode: HeapNodeBasicClass,
    frameNodes: HeapNodeBasicClass[],
    frames: BlockDiagramModel[],
  ) {
    super(ownerNode, frameNodes, frames);
  }
}

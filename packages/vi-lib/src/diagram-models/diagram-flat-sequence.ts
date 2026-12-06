import { HeapNode } from '../heap-storage/heap-node';
import { DiagramPoint } from './diagram-object';
import { BaseSubDiagram } from './base-sub-diagram';
import type { BlockDiagramModel } from './block-diagram-model';

/** A flat sequence displays all its frames side by side. */
export class DiagramFlatSequence extends BaseSubDiagram {
  public readonly frameOffsets: DiagramPoint[];

  public constructor(
    ownerNode: HeapNode,
    frameNodes: HeapNode[],
    frames: BlockDiagramModel[],
  ) {
    super(ownerNode, frameNodes, frames);
    this.frameOffsets = this.getFrameOffsets();
  }

  public get dividers(): number[] {
    return this.frameOffsets.slice(1).map(({ x }) => x);
  }
}

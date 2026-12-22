import { HeapNodeBasicList } from '../heap-storage/heap-node-basic-list';
import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { BaseSubDiagram } from './base-sub-diagram';
import { DiagramBlock } from './diagram-block';
import { DiagramStructureBlock } from './diagram-structure-block';
import type { DiagramObjectBuildContext } from './diagram-object-factory';
import type { BlockDiagramModel } from './block-diagram-model';
import { HeapNodeHelper } from '../heap-storage/heap-node-helper';

/** A loop body has one diagram frame, executed once per iteration. */
export class DiagramForLoop extends BaseSubDiagram {
  public static fromHeapNode(
    node: HeapNodeBasicClass,
    context: DiagramObjectBuildContext,
  ): DiagramStructureBlock | null {
    const diagramList = node.findChildByTagName('diagramList');
    const bounds = DiagramBlock.getRenderableBounds(node);
    if (!(diagramList instanceof HeapNodeBasicList) || bounds == null) {
      return null;
    }

    const frameNode = HeapNodeHelper.findChildByClassName(diagramList, 'diag')
    const frameEntries = frameNode instanceof HeapNodeBasicClass
      ? [{ frameNode, frameDiagram: frameNode, index: 0 }]
      : [];
    const frameNodes = frameEntries.map(({ frameNode }) => frameNode);
    const frames = this.createFrameModels(node, frameEntries, context);
    const subDiagram = new DiagramForLoop(node, frameNodes, frames);
    return new DiagramStructureBlock(node, [], subDiagram, bounds);
  }

  public constructor(
    ownerNode: HeapNodeBasicClass,
    frameNodes: HeapNodeBasicClass[],
    frames: BlockDiagramModel[],
  ) {
    super(ownerNode, frameNodes.slice(0, 1), frames.slice(0, 1));
  }
}

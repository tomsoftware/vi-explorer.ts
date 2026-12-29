import { HeapNodeBasicList } from '../heap-storage/heap-node-basic-list';
import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { BaseSubDiagram } from './base-sub-diagram';
import { DiagramObject } from './diagram-block';
import { DiagramStructureBlock } from './diagram-structure-block';
import type { DiagramObjectBuildContext } from './diagram-object-factory';
import type { BlockDiagramModel } from './block-diagram-model';
import { HeapNodeHelper } from '../heap-storage/heap-node-helper';

/** A case-style structure exposes one selectable frame at a time. */
export class DiagramCaseStructure extends BaseSubDiagram {
  public static fromHeapNode(
    node: HeapNodeBasicClass,
    context: DiagramObjectBuildContext,
  ): DiagramStructureBlock | null {
    const diagramList = node.findChildByTagName('diagramList');
    const bounds = DiagramObject.getRenderableBounds(node);
    if (!(diagramList instanceof HeapNodeBasicList) || bounds == null) {
      return null;
    }

    const frameEntries = HeapNodeHelper.findChildrenByClassName(diagramList, 'diag')
      .flatMap((frameNode, index) =>
        frameNode instanceof HeapNodeBasicClass
          ? [{ frameNode, frameDiagram: frameNode, index }]
          : [],
      );
    const frameNodes = frameEntries.map(({ frameNode }) => frameNode);
    const frames = this.createFrameModels(node, frameEntries, context);
    const subDiagram = new DiagramCaseStructure(node, frameNodes, frames);
    return new DiagramStructureBlock(node, [], subDiagram, bounds);
  }

  public constructor(
    ownerNode: HeapNodeBasicClass,
    frameNodes: HeapNodeBasicClass[],
    frames: BlockDiagramModel[],
  ) {
    super(ownerNode, frameNodes, frames);
  }
}

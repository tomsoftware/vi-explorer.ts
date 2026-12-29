import { HeapNode } from '../heap-storage/heap-node';
import { HeapNodeBasicList } from '../heap-storage/heap-node-basic-list';
import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { HeapNodeRect } from '../heap-storage/heap-node-rect';
import { BaseSubDiagram } from './base-sub-diagram';
import { DiagramObject } from './diagram-block';
import { DiagramStructureBlock } from './diagram-structure-block';
import { DiagramWire } from './diagram-wire';
import { Rectangle } from './diagram-object';
import type { DiagramObjectBuildContext } from './diagram-object-factory';
import type { BlockDiagramModel } from './block-diagram-model';
import { HeapNodeHelper } from '../heap-storage/heap-node-helper';

/** A flat sequence displays all its frames side by side. */
export class DiagramFlatSequence extends BaseSubDiagram {
  public readonly frameOffsets: Rectangle[];

  public static fromHeapNode(
    node: HeapNodeBasicClass,
    context: DiagramObjectBuildContext,
  ): DiagramStructureBlock | null {
    const sequenceList = node.findChildByTagName('sequenceList');

    if (!(sequenceList instanceof HeapNodeBasicList)) {
      return null;
    }

    const frameEntries = sequenceList.children.flatMap((frameNode, index) => {
      if (!(frameNode instanceof HeapNodeBasicClass)) {
        return [];
      }
      const diagramList = frameNode.findChildByTagName('diagramList');
      if (diagramList == null) {
        return [];
      }
      const frameDiagram = HeapNodeHelper.findChildByClassName(diagramList, 'diag') ?? null;
      return frameDiagram instanceof HeapNodeBasicClass
        ? [{ frameNode, frameDiagram, index }]
        : [];
    });
    const frameNodes = frameEntries.map(({ frameNode }) => frameNode);
    const frames = this.createFrameModels(
      node,
      frameEntries,
      context,
      DiagramFlatSequence.getSequenceFrameTerminalPositions,
    );
    const subDiagram = new DiagramFlatSequence(node, frameNodes, frames);
    return new DiagramStructureBlock(node, [], subDiagram);
  }

  public static getSequenceFrameTerminalPositions(frameNode: HeapNode): Map<number, Rectangle> {
    const boundsNode = frameNode.findChildByTagName('bounds');
    const bounds = boundsNode instanceof HeapNodeRect
      ? diagramBoundsFromRect(boundsNode)
      : null;
    const origin = bounds ?? { left: 0, top: 0 };
    return new Map([...DiagramWire.getTerminalPositions([frameNode])].map(([uid, point]) => [
      uid,
      { x: point.x - origin.left, y: point.y - origin.top },
    ]));
  }

  public constructor(
    ownerNode: HeapNodeBasicClass,
    frameNodes: HeapNodeBasicClass[],
    frames: BlockDiagramModel[],
  ) {
    super(ownerNode, frameNodes, frames);
    this.frameOffsets = this.getFrameOffsets();
  }

  public get dividers(): number[] {
    return this.frameOffsets.slice(1).map(({ x }) => x);
  }
}

import { HeapNode } from '../heap-storage/heap-node';
import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { HeapNodeRect } from '../heap-storage/heap-node-rect';
import { BaseSubDiagram } from './base-sub-diagram';
import { DiagramBlock } from './diagram-block';
import { DiagramCaseStructure } from './diagram-case-structure';
import { DiagramFlatSequence } from './diagram-flat-sequence';
import { DiagramForLoop } from './diagram-for-loop';
import { diagramBoundsFromRect, DiagramBounds, DiagramObject, DiagramPoint } from './diagram-object';
import { DiagramWire } from './diagram-wire';
import type { DiagramObjectBuildContext } from './diagram-object-factory';

export class DiagramStructureBlock extends DiagramBlock {
  public static createStructure(
    node: HeapNodeBasicClass,
    context: DiagramObjectBuildContext,
  ): DiagramStructureBlock | null {
    const diagramList = node.findChildByTagName('diagramList');
    const sequenceList = node.findChildByTagName('sequenceList');
    if (diagramList == null && sequenceList == null) {
      return null;
    }

    const bounds = this.getRenderableBounds(node);
    if (bounds == null) {
      return null;
    }
    const subDiagram = this.createSubDiagram(node, context, diagramList, sequenceList);
    return subDiagram == null
      ? null
      : new DiagramStructureBlock(node, [], subDiagram, bounds);
  }

  public constructor(
    node: HeapNodeBasicClass,
    children: readonly DiagramObject[],
    subDiagram: BaseSubDiagram,
    bounds: DiagramBlock['bounds'],
  ) {
    super(node, children, bounds);
    this.subDiagram = subDiagram;
  }

  public readonly subDiagram: BaseSubDiagram;

  public static getSequenceFrameTerminalPositions(frameNode: HeapNode): Map<number, DiagramPoint> {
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

  private static createSubDiagram(
    ownerNode: HeapNodeBasicClass,
    context: DiagramObjectBuildContext,
    diagramList: HeapNode | null,
    sequenceList: HeapNode | null,
  ): BaseSubDiagram | null {
    const candidateFrameNodes = sequenceList == null
      ? diagramList?.findChildrenByTagName('diag') ?? []
      : sequenceList.children;
    const frameEntries: {
      readonly frameNode: HeapNodeBasicClass;
      readonly frameDiagram: HeapNodeBasicClass;
      readonly index: number;
    }[] = [];

    candidateFrameNodes.forEach((frameNode, index) => {
      if (!(frameNode instanceof HeapNodeBasicClass)) {
        return;
      }
      const frameDiagram = sequenceList == null
        ? frameNode
        : frameNode.findChildByTagName('diagramList')?.findChildByTagName('diag') ?? null;
      if (frameDiagram instanceof HeapNodeBasicClass) {
        frameEntries.push({ frameNode, frameDiagram, index });
      }
    });

    const frameNodes = frameEntries.map(({ frameNode }) => frameNode);
    const ownerClassName = ownerNode.className;
    const frames = frameEntries.map(({ frameNode, frameDiagram, index }) =>
      context.createFrameModel(
        frameDiagram,
        `${ownerClassName ?? 'Structure'} — frame ${index + 1}`,
        ownerNode,
        this.getSubDiagramTerminalPositions(
          ownerNode,
          sequenceList == null ? null : frameNode,
        ),
      ),
    );

    if (ownerClassName === 'forLoop' || ownerClassName === 'whileLoop') {
      return new DiagramForLoop(ownerNode, frameNodes, frames);
    }
    if (ownerClassName === 'flatSequence' || sequenceList != null) {
      return new DiagramFlatSequence(ownerNode, frameNodes, frames);
    }
    return new DiagramCaseStructure(ownerNode, frameNodes, frames);
  }

  private static getSubDiagramTerminalPositions(
    ownerNode: HeapNodeBasicClass,
    sequenceFrame: HeapNodeBasicClass | null,
  ): Map<number, DiagramPoint> {
    const boundsNode = ownerNode.findChildByTagName('bounds');
    const bounds = boundsNode instanceof HeapNodeRect
      ? diagramBoundsFromRect(boundsNode)
      : null;
    const positions = new Map<number, DiagramPoint>();
    if (bounds != null) {
      for (const [uid, point] of DiagramWire.getTerminalPositions([ownerNode])) {
        positions.set(uid, { x: point.x - bounds.left, y: point.y - bounds.top });
      }
    }

    if (sequenceFrame != null) {
      for (const [uid, point] of this.getSequenceFrameTerminalPositions(sequenceFrame)) {
        positions.set(uid, point);
      }
    }

    return positions;
  }
}

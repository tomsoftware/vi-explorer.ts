import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { HeapNodeRect } from '../heap-storage/heap-node-rect';
import { DiagramWire } from './diagram-wire';
import { diagramBoundsFromRect, DiagramObject, DiagramPoint } from './diagram-object';
import type { DiagramObjectBuildContext } from './diagram-object-factory';
import type { BlockDiagramModel } from './block-diagram-model';

export interface SubDiagramFrameEntry {
  readonly frameNode: HeapNodeBasicClass;
  readonly frameDiagram: HeapNodeBasicClass;
  readonly index: number;
}

/** Common structure data shared by nested block-diagram models. */
export abstract class BaseSubDiagram extends DiagramObject {
  public readonly name: string;

  protected constructor(
    public readonly ownerNode: HeapNodeBasicClass,
    public readonly frameNodes: HeapNodeBasicClass[],
    public readonly frames: BlockDiagramModel[],
  ) {
    super(ownerNode);
    this.name = ownerNode.className ?? 'Structure';
  }

  protected static createFrameModels(
    ownerNode: HeapNodeBasicClass,
    frameEntries: readonly SubDiagramFrameEntry[],
    context: DiagramObjectBuildContext,
    getAdditionalTerminalPositions: (
      frameNode: HeapNodeBasicClass,
    ) => ReadonlyMap<number, DiagramPoint> = () => new Map(),
  ): BlockDiagramModel[] {
    const boundsNode = ownerNode.findChildByTagName('bounds');
    const bounds = boundsNode instanceof HeapNodeRect
      ? diagramBoundsFromRect(boundsNode)
      : null;
    const ownerTerminalPositions = new Map<number, DiagramPoint>();
    if (bounds != null) {
      for (const [uid, point] of DiagramWire.getTerminalPositions([ownerNode])) {
        ownerTerminalPositions.set(uid, {
          x: point.x - bounds.left,
          y: point.y - bounds.top,
        });
      }
    }

    return frameEntries.map(({ frameNode, frameDiagram, index }) => {
      const terminalPositions = new Map(ownerTerminalPositions);
      for (const [uid, point] of getAdditionalTerminalPositions(frameNode)) {
        terminalPositions.set(uid, point);
      }
      return context.createFrameModel(
        frameDiagram,
        `${ownerNode.className ?? 'Structure'} — frame ${index + 1}`,
        ownerNode,
        terminalPositions,
      );
    });
  }

  protected getFrameOffsets(): DiagramPoint[] {
    const firstBoundsNode = this.frameNodes[0]?.findChildByTagName('bounds');
    const firstBounds = firstBoundsNode instanceof HeapNodeRect
      ? diagramBoundsFromRect(firstBoundsNode)
      : null;
    return this.frameNodes.map((frameNode) => {
      const boundsNode = frameNode.findChildByTagName('bounds');
      const bounds = boundsNode instanceof HeapNodeRect
        ? diagramBoundsFromRect(boundsNode)
        : null;
      if (firstBounds == null || bounds == null) {
        return { x: 0, y: 0 };
      }
      return {
        x: bounds.left - firstBounds.left,
        y: bounds.top - firstBounds.top,
      };
    });
  }
}

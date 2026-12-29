import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { HeapNodeRect } from '../heap-storage/heap-node-rect';
import { DiagramObject } from './diagram-object';
import type { DiagramObjectBuildContext } from './diagram-object-factory';
import type { BlockDiagramModel } from './block-diagram-model';
import { Point } from '../heap-storage/point';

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
    ) => ReadonlyMap<number, Point> = () => new Map(),
  ): BlockDiagramModel[] {
    const owner = new DiagramObject(ownerNode);
    const ownerBounds = owner.bounds;
    const ownerTerminalPositions = new Map<number, Point>();
    for (const [uid, point] of owner.getTerminalPositions()) {
      ownerTerminalPositions.set(uid, point.add(new Point(-ownerBounds.left, -ownerBounds.top)));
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

  protected getFrameOffsets(): Point[] {
    const firstBoundsNode = this.frameNodes[0]?.findChildByTagName('bounds');
    const firstBounds = firstBoundsNode instanceof HeapNodeRect
      ? firstBoundsNode.rect
      : null;
    return this.frameNodes.map((frameNode) => {
      const boundsNode = frameNode.findChildByTagName('bounds');
      const bounds = boundsNode instanceof HeapNodeRect
        ? boundsNode.rect
        : null;
      if (firstBounds == null || bounds == null) {
        return Point.zero;
      }
      return new Point(bounds.left - firstBounds.left, bounds.top - firstBounds.top);
    });
  }
}

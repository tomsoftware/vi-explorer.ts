import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { HeapNodeRect } from '../heap-storage/heap-node-rect';
import { diagramBoundsFromRect, DiagramObject, DiagramPoint } from './diagram-object';
import type { BlockDiagramModel } from './block-diagram-model';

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

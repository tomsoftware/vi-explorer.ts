import { Logger } from '@tomsoftware/logger';
import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { HeapNodeRect } from '../heap-storage/heap-node-rect';
import { Rectangle } from '../heap-storage/rectangle';
import { Point } from '../heap-storage/point';

/** A base class for all diagram objects. */
export abstract class DiagramObject {
  private static logging = new Logger('DiagramObject');

  /** The source heap node from which this diagram object was created. */
  public readonly sourceNode: HeapNodeBasicClass;
  /** The child diagram nodes used for rendering */
  public readonly children: readonly DiagramObject[] = [];
  /** parent diagram node used for rendering */
  public readonly parent: DiagramObject | null = null;

  /** An additional offset for positioning the diagram object */
  public readonly positionOffset: Point = Point.zero;

  /** returns the class name of the diagram object */
  public get className(): string {
    return this.sourceNode.className ?? '';
  }

  /** returns the relative bounds of the diagram object */
  public readonly relativeBounds: Rectangle;
  
  /** returns the absolute bounds of the diagram object, taking into account the parent bounds */
  public get bounds(): Rectangle {
    return this.relativeBounds
      .translate(this.parent?.bounds.topLeft ?? Point.zero)
      .translate(this.positionOffset);
  }

  private static boundsFromNode(sourceNode: HeapNodeBasicClass): Rectangle {
    const boundsNode = sourceNode.findChildByTagName('bounds');
    
    const rect = boundsNode instanceof HeapNodeRect ? boundsNode : null;
    if (rect == null) {
      DiagramObject.logging.warn(`Diagram object ${sourceNode.className ?? sourceNode.tagName} has no bounds`);
      return Rectangle.zero;
    }

    return rect.rect;
  }

  public constructor(
    sourceNode: HeapNodeBasicClass,
    parent: DiagramObject | null = null,
    children: readonly DiagramObject[] = [],
    positionOffset: Point = Point.zero
  ) {
    this.sourceNode = sourceNode;
    this.children = children;
    this.parent = parent;
    this.positionOffset = positionOffset;
    this.relativeBounds = DiagramObject.boundsFromNode(sourceNode);
  }
}

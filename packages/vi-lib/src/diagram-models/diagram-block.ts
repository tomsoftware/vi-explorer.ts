import { HeapNode } from "../heap-storage/heap-node";
import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeHelper } from "../heap-storage/heap-node-helper";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";
import { HeapNodeStdInt } from "../heap-storage/heap-node-std-int";
import { HeapNodeString } from "../heap-storage/heap-node-string";
import { diagramBoundsFromRect, DiagramBounds, DiagramObject } from "./diagram-object";

const NON_BLOCK_CLASSES = new Set([
    'dCO', 'fPDCO', 'bDConstDCO', 'bDDCO', 'term', 'fPTerm', 'signal', 'wire',
    'diag', 'sRN', 'cosm', 'attachment', 'label',
]);
    

export class DiagramBlock extends DiagramObject {
  public readonly bounds: DiagramBounds;
  public readonly label: string;
  public readonly primResId: number | null;

  public get className() {
    return HeapNodeBasicClass.getClassName(this.sourceNode) ?? '';
  }

  public constructor(
    node: HeapNodeBasicClass,
    children: readonly DiagramObject[] = [],
    bounds?: DiagramBounds,
  ) {
    super(node, children);
    const boundsNode = node.findChildByTagName('bounds');
    const directBounds = boundsNode instanceof HeapNodeRect
      ? diagramBoundsFromRect(boundsNode)
      : null;
    this.bounds = bounds ?? directBounds ?? DiagramBlock.missingBounds(node);
    this.label = this.readLabel();
    const primResId = node.findChildByTagName('primResID');
    this.primResId = primResId instanceof HeapNodeStdInt
      ? primResId.value
      : null;
  }

  public static fromHeapNode(
    node: HeapNodeBasicClass,
  ): DiagramBlock | null {
    const bounds = this.getRenderableBounds(node);
    if (bounds == null) {
      return null;
    }
    return new DiagramBlock(node, [], bounds);
  }

  public static getRenderableBounds(node: HeapNodeBasicClass): DiagramBounds | null {
    const className = HeapNodeBasicClass.getClassName(node);
    const boundsNode = node.findChildByTagName('bounds');
    const bounds = boundsNode instanceof HeapNodeRect
      ? diagramBoundsFromRect(boundsNode)
      : null;
    if (
      className == null
      || NON_BLOCK_CLASSES.has(className)
      || bounds == null
      || bounds.right <= bounds.left
      || bounds.bottom <= bounds.top
    ) {
      return null;
    }
    return bounds;
  }

  private static missingBounds(node: HeapNodeBasicClass): never {
    throw new Error(`Diagram element ${node.className ?? node.tagName} has no direct bounds`);
  }

  private static isDiagramBoundary(node: HeapNode): boolean {
    return node.tagName === 'diagramList'
      || node.tagName === 'sequenceList'
      || (node instanceof HeapNodeBasicClass && node.matchesClassName('diag'));
  }

  private readLabel(): string {
    for (const tagName of ['nodeName', 'name', 'methName', 'text']) {
      const value = HeapNodeHelper.findNodeUntil(this.sourceNode, tagName, DiagramBlock.isDiagramBoundary);
      if (value instanceof HeapNodeString) {
        const label = value.value.asAscii.trim();
        if (label.length > 0) {
          return label;
        }
      }
    }

    return '';
  }
}

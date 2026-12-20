import { HeapNode } from "../heap-storage/heap-node";
import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";
import { HeapNodeString } from "../heap-storage/heap-node-string";
import { HeapNodeStdInt } from "../heap-storage/heap-node-std-int";
import { diagramBoundsFromRect, DiagramBounds, DiagramObject } from "./diagram-object";

export interface DiagramClusterField {
  readonly bounds: DiagramBounds;
  readonly label: string;
}

export class DiagramClusterConstant extends DiagramObject {
  public readonly bounds: DiagramBounds;
  public readonly fields: DiagramClusterField[];
  public readonly collapsed: boolean;

  private constructor(
    public readonly node: HeapNodeBasicClass,
    public readonly displayNode: HeapNodeBasicClass,
    origin: { x: number; y: number },
  ) {
    super(node);
    const localBounds = DiagramClusterConstant.readOwnBounds(displayNode);
    if (localBounds == null) {
      throw new Error('Cluster constant display node has no bounds');
    }
    this.bounds = DiagramClusterConstant.translate(localBounds, origin);
    this.collapsed = DiagramClusterConstant.isCollapsed(displayNode);
    this.fields = this.collapsed ? [] : DiagramClusterConstant.readFields(displayNode, localBounds, origin);
  }

  public static fromHeapNode(
    node: HeapNodeBasicClass,
    origin: { x: number; y: number },
  ): DiagramClusterConstant | null {
    if (HeapNodeBasicClass.getClassName(node) !== 'term') {
      return null;
    }

    const dco = this.getDisplayController(node);
    const ddo = dco?.findChildByTagName('ddo') ?? null;
    const displayNode = ddo instanceof HeapNodeBasicClass && ddo.matchesClassName('stdClust')
      ? ddo
      : ddo?.findChildByTagName('stdClust') ?? null;
    if (!(displayNode instanceof HeapNodeBasicClass) || this.readOwnBounds(displayNode) == null) {
      return null;
    }

    return new DiagramClusterConstant(node, displayNode, origin);
  }

  /** Finds the direct DCO when it represents a cluster constant. */
  private static getDisplayController(node: HeapNodeBasicClass): HeapNodeBasicClass | null {
    const dco = node.findChildByTagName('dco');
    return dco instanceof HeapNodeBasicClass && dco.matchesClassName('bDConstDCO')
      ? dco
      : null;
  }

  private static readFields(
    cluster: HeapNode,
    clusterBounds: DiagramBounds,
    origin: { x: number; y: number },
  ): DiagramClusterField[] {
    const pane = cluster.children.find((child) => child.tagName === 'paneHierarchy');
    const fieldList = pane?.children.find((child) => child.tagName === 'zPlaneList');
    const fields = (fieldList?.children ?? [])
      .map((field) => {
        const bounds = this.readOwnBounds(field);
        return bounds == null ? null : { field, bounds };
      })
      .filter((entry): entry is { field: HeapNode; bounds: DiagramBounds } => entry != null);

    if (fields.length === 0) {
      return [];
    }

    const minLeft = Math.min(...fields.map(({ bounds }) => bounds.left));
    const minTop = Math.min(...fields.map(({ bounds }) => bounds.top));
    const maxRight = Math.max(...fields.map(({ bounds }) => bounds.right));
    const maxBottom = Math.max(...fields.map(({ bounds }) => bounds.bottom));
    const paneBounds = pane == null ? null : this.readOwnBounds(pane);
    const target = paneBounds == null
      ? {
          left: clusterBounds.left + 2,
          top: clusterBounds.top + 2,
          right: clusterBounds.right - 2,
          bottom: clusterBounds.bottom - 2,
        }
      : {
          left: clusterBounds.left + paneBounds.left,
          top: clusterBounds.top + paneBounds.top,
          right: clusterBounds.left + paneBounds.right,
          bottom: clusterBounds.top + paneBounds.bottom,
        };
    const fieldWidth = maxRight - minLeft;
    const fieldHeight = maxBottom - minTop;
    if (
      fieldWidth <= 0
      || fieldHeight <= 0
      || target.right <= target.left
      || target.bottom <= target.top
    ) {
      return [];
    }

    const scale = Math.min(
      (target.right - target.left) / fieldWidth,
      (target.bottom - target.top) / fieldHeight,
    );
    return fields.map(({ field, bounds }) => ({
      bounds: {
        left: origin.x + target.left + (bounds.left - minLeft) * scale,
        top: origin.y + target.top + (bounds.top - minTop) * scale,
        right: origin.x + target.left + (bounds.right - minLeft) * scale,
        bottom: origin.y + target.top + (bounds.bottom - minTop) * scale,
      },
      label: this.readFieldLabel(field),
    }));
  }

  private static readFieldLabel(field: HeapNode): string {
    for (const label of field.findChildrenByTagName('label')) {
      const value = label.findChildByTagName('textRec')?.findNodeType(HeapNodeString) ?? null;
      if (value != null) {
        const text = value.value.asAscii.trim();
        if (text.length > 0) {
          return text;
        }
      }
    }
    return '';
  }

  private static isCollapsed(node: HeapNode): boolean {
    const flags = node.children.find((child) => child.tagName === 'objFlags');
    return flags instanceof HeapNodeStdInt && (flags.value & 0x10000000) !== 0;
  }

  private static readOwnBounds(node: HeapNode): DiagramBounds | null {
    const rect = node.findChildByTagName('bounds');
    if (rect instanceof HeapNodeRect) {
      return diagramBoundsFromRect(rect);
    }
    return null;
  }

  private static translate(
    bounds: DiagramBounds,
    origin: { x: number; y: number },
  ): DiagramBounds {
    return {
      left: bounds.left + origin.x,
      top: bounds.top + origin.y,
      right: bounds.right + origin.x,
      bottom: bounds.bottom + origin.y,
    };
  }
}

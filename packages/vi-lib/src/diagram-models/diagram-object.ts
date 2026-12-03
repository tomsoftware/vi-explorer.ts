import { HeapNode } from "../heap-storage/heap-node";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";

export interface DiagramBounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface DiagramPoint {
  readonly x: number;
  readonly y: number;
}


export abstract class DiagramObject {
    protected static readBounds(node: HeapNode): DiagramBounds | null {
      const rect = node.findChild('bounds') ?? node.findNodeUntil(
        'bounds',
        (child) => child.tagName === 'diagramList'
          || child.tagName === 'sequenceList'
          || child.className === 'diag',
      );
      if (!(rect instanceof HeapNodeRect)) {
        return null;
      }
      return {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      };
    }
    
    public requireBounds(node: HeapNode): DiagramBounds {
      const bounds = DiagramObject.readBounds(node);
      if (bounds == null) {
        throw new Error(`Diagram element ${node.className ?? node.tagName} has no bounds`);
      }
      return bounds;
    }
    
}
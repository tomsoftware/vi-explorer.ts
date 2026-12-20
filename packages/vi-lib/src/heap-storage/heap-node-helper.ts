import { HeapNode } from "./heap-node";
import { HeapNodeBasicClass } from "./heap-node-basic-class";

export class HeapNodeHelper {
  /** Finds a direct child with this class name. */
  public static findChildByClassName(node: HeapNode, className: string): HeapNode | null {
    return node.children.find((child) =>
      child instanceof HeapNodeBasicClass && child.matchesClassName(className)
    ) ?? null;
  }

  /** Finds all direct children with this class name. */
  public static findChildrenByClassName(node: HeapNode, className: string): HeapNode[] {
    return node.children.filter((child) =>
      child instanceof HeapNodeBasicClass && child.matchesClassName(className)
    );
  }

  /** Finds the first descendant with this tag or class name without crossing boundaries. */
  public static findNodeUntil(
    node: HeapNode,
    tagOrClassName: string,
    isBoundary: (node: HeapNode) => boolean,
  ): HeapNode | null {
    for (const child of node.children) {
      if (this.matchesNodeName(child, tagOrClassName)) {
        return child;
      }
      if (isBoundary(child)) {
        continue;
      }
      const nested = this.findNodeUntil(child, tagOrClassName, isBoundary);
      if (nested != null) {
        return nested;
      }
    }
    return null;
  }

  /** Finds all descendants with this tag or class name without crossing boundaries. */
  public static findNodesUntil(
    node: HeapNode,
    tagOrClassName: string,
    isBoundary: (node: HeapNode) => boolean,
  ): HeapNode[] {
    const found: HeapNode[] = [];
    for (const child of node.children) {
      if (this.matchesNodeName(child, tagOrClassName)) {
        found.push(child);
      }
      if (!isBoundary(child)) {
        found.push(...this.findNodesUntil(child, tagOrClassName, isBoundary));
      }
    }
    return found;
  }

  /** Finds the first descendant with this class name. */
  public static findNodeByClassName(node: HeapNode, className: string): HeapNode | null {
    for (const child of node.children) {
      if (child instanceof HeapNodeBasicClass && child.matchesClassName(className)) {
        return child;
      }
      const nested = this.findNodeByClassName(child, className);
      if (nested != null) {
        return nested;
      }
    }
    return null;
  }

  private static matchesNodeName(node: HeapNode, tagOrClassName: string): boolean {
    return node.tagName === tagOrClassName
      || (node instanceof HeapNodeBasicClass && node.matchesClassName(tagOrClassName));
  }
}

import { HeapNode } from "../heap-storage/heap-node";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";
import { HeapNodeString } from "../heap-storage/heap-node-string";
import { DiagramBounds, DiagramObject } from "./diagram-object";

export type DiagramScalarConstantKind = "number" | "string";

export class DiagramScalarConstant extends DiagramObject {
  public readonly bounds: DiagramBounds;
  public readonly kind: DiagramScalarConstantKind;
  public readonly valueText: string | null;

  private constructor(
    public readonly node: HeapNode,
    public readonly displayNode: HeapNode,
    kind: DiagramScalarConstantKind,
    origin: { x: number; y: number },
  ) {
    super();
    const localBounds = DiagramScalarConstant.readDisplayBounds(displayNode);
    if (localBounds == null) {
      throw new Error("Scalar constant display node has no bounds");
    }

    this.kind = kind;
    this.bounds = DiagramScalarConstant.translate(localBounds, origin);
    this.valueText = DiagramScalarConstant.readValueText(node, kind);
  }

  public static fromHeapNode(
    node: HeapNode,
    origin: { x: number; y: number },
  ): DiagramScalarConstant | null {
    if (node.className !== "term") {
      return null;
    }

    const dco = node.findNode("bDConstDCO");
    const ddo = dco?.children.find((child) => child.tagName === "ddo") ?? null;
    const display = ddo?.className === "stdNum" || ddo?.className === "stdString"
      ? ddo
      : ddo?.findNode("stdNum") ?? ddo?.findNode("stdString") ?? null;
    if (display == null) {
      return null;
    }

    const kind = display.className === "stdString" ? "string" : "number";
    if (this.readDisplayBounds(display) == null) {
      return null;
    }
    return new DiagramScalarConstant(node, display, kind, origin);
  }

  private static readDisplayBounds(node: HeapNode): DiagramBounds | null {
    const boundsNode = node.children.find((child) => child.tagName === "bounds");
    const bounds = boundsNode instanceof HeapNodeRect
      ? this.asBounds(boundsNode)
      : this.readBounds(node);
    if (bounds == null) {
      return null;
    }

    const partsList = node.children.find((child) => child.tagName === "partsList");
    const parts = (partsList?.children ?? [])
      .filter((part) => part.className !== "label")
      .map((part) => this.readBounds(part))
      .filter((partBounds): partBounds is DiagramBounds => partBounds != null);
    if (parts.length === 0) {
      return bounds;
    }

    const valueBounds = {
      left: Math.max(bounds.left, Math.min(...parts.map((part) => part.left))),
      top: Math.max(bounds.top, Math.min(...parts.map((part) => part.top))),
      right: Math.min(bounds.right, Math.max(...parts.map((part) => part.right))),
      bottom: Math.min(bounds.bottom, Math.max(...parts.map((part) => part.bottom))),
    };
    return valueBounds.right > valueBounds.left && valueBounds.bottom > valueBounds.top
      ? valueBounds
      : bounds;
  }

  private static readValueText(
    node: HeapNode,
    kind: DiagramScalarConstantKind,
  ): string | null {
    const dco = node.findNode("bDConstDCO");
    const data = dco?.findNode("DefaultData")
      ?? dco?.children.find((child) => child instanceof HeapNodeString);
    if (!(data instanceof HeapNodeString)) {
      return null;
    }

    const bytes = data.value.buffer;
    if (kind === "string") {
      return this.decodeString(bytes);
    }

    if (bytes.length === 0 || bytes.some((byte) => byte < 0x20 || byte > 0x7e)) {
      return null;
    }
    const text = data.value.asAscii.trim();
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)
      ? text
      : null;
  }

  private static decodeString(bytes: Uint8Array): string {
    if (bytes.length >= 4) {
      const length = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, false);
      if (length <= bytes.length - 4) {
        return new TextDecoder("utf-8").decode(bytes.subarray(4, 4 + length));
      }
    }
    return new TextDecoder("utf-8").decode(bytes);
  }

  private static asBounds(rect: HeapNodeRect): DiagramBounds {
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
    };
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

import { HeapNode } from "../heap-storage/heap-node";
import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";
import { HeapNodeStdInt } from "../heap-storage/heap-node-std-int";
import { HeapNodeString } from "../heap-storage/heap-node-string";
import { DFDS } from "../container/dfds";
import { VCTPType } from "../vctp-parsing/vctp-types";
import { DiagramObject } from "./diagram-object";
import { Rectangle } from "../heap-storage/rectangle";
import { Point } from "../heap-storage/point";

export type DiagramScalarConstantKind = "number" | "string";

const SIGNED_INTEGER_WIDTHS = new Map<number, number>([
  [VCTPType.NumberI8, 1],
  [VCTPType.NumberI16, 2],
  [VCTPType.NumberI32, 4],
  [VCTPType.NumberI64, 8],
  [VCTPType.UnitI8, 1],
  [VCTPType.UnitI16, 2],
  [VCTPType.UnitI32, 4],
  [VCTPType.UnitI64, 8],
]);
const UNSIGNED_INTEGER_WIDTHS = new Map<number, number>([
  [VCTPType.NumberU8, 1],
  [VCTPType.NumberU16, 2],
  [VCTPType.NumberU32, 4],
  [VCTPType.NumberU64, 8],
  [VCTPType.UnitU8, 1],
  [VCTPType.UnitU16, 2],
  [VCTPType.UnitU32, 4],
  [VCTPType.UnitU64, 8],
]);

export class DiagramScalarConstant extends DiagramObject {
  public readonly kind: DiagramScalarConstantKind;
  public readonly valueText: string | null;

  private constructor(
    public readonly node: HeapNodeBasicClass,
    public readonly displayNode: HeapNodeBasicClass,
    kind: DiagramScalarConstantKind,
    origin: { x: number; y: number },
    dfds: DFDS | null,
  ) {
    const localBounds = DiagramScalarConstant.readDisplayBounds(displayNode);
    if (localBounds == null) {
      throw new Error("Scalar constant display node has no bounds");
    }
    super(node, null, [], Point.zero, DiagramScalarConstant.translate(localBounds, origin));

    this.kind = kind;
    this.valueText = DiagramScalarConstant.readValueText(node, kind, dfds);
  }

  public override getTerminalPositions(): Map<number, Point> {
    const uid = this.sourceNode.getUid();
    return uid == null ? new Map() : new Map([[uid, this.bounds.center]]);
  }

  public static fromHeapNode(
    node: HeapNodeBasicClass,
    origin: { x: number; y: number },
    dfds: DFDS | null = null,
  ): DiagramScalarConstant | null {
    if (HeapNodeBasicClass.getClassName(node) !== "term") {
      return null;
    }

    const dco = this.getDisplayController(node);
    const ddo = dco?.findChildByTagName("ddo") ?? null;
    const displayClassName = ddo == null ? null : HeapNodeBasicClass.getClassName(ddo);
    const display = displayClassName === "stdNum" || displayClassName === "stdString"
      ? ddo
      : ddo?.findChildByTagName("stdNum") ?? ddo?.findChildByTagName("stdString") ?? null;
    if (!(display instanceof HeapNodeBasicClass)) {
      return null;
    }

    const kind = HeapNodeBasicClass.getClassName(display) === "stdString" ? "string" : "number";
    if (this.readDisplayBounds(display) == null) {
      return null;
    }
    return new DiagramScalarConstant(node, display, kind, origin, dfds);
  }

  /** Finds the direct DCO when it represents a scalar constant. */
  private static getDisplayController(node: HeapNodeBasicClass): HeapNodeBasicClass | null {
    const dco = node.findChildByTagName("dco");
    return dco instanceof HeapNodeBasicClass && dco.matchesClassName("bDConstDCO")
      ? dco
      : null;
  }

  private static readDisplayBounds(node: HeapNode): Rectangle | null {
    const boundsNode = node.findChildByTagName("bounds");
    if (!(boundsNode instanceof HeapNodeRect)) {
      return null;
    }
    const bounds = boundsNode.rect;

    const partsList = node.findChildByTagName("partsList");
    const parts: Rectangle[] = [];
    for (const part of partsList?.children ?? []) {
      if (HeapNodeBasicClass.getClassName(part) === "label") {
        continue;
      }
      const partBounds = part.findChildByTagName("bounds");
      if (partBounds instanceof HeapNodeRect) {
        parts.push(partBounds.rect);
      }
    }
    if (parts.length === 0) {
      return bounds;
    }

    const valueBounds = Rectangle.fromBounds(
      Math.max(bounds.top, Math.min(...parts.map((part) => part.top))),
      Math.max(bounds.left, Math.min(...parts.map((part) => part.left))),
      Math.min(bounds.bottom, Math.max(...parts.map((part) => part.bottom))),
      Math.min(bounds.right, Math.max(...parts.map((part) => part.right))),
    );
    return valueBounds.right > valueBounds.left && valueBounds.bottom > valueBounds.top
      ? valueBounds
      : bounds;
  }

  private static readValueText(
    node: HeapNodeBasicClass,
    kind: DiagramScalarConstantKind,
    dfds: DFDS | null,
  ): string | null {
    const dco = this.getDisplayController(node);
    const data = dco?.findChildByTagName("DefaultData")
      ?? dco?.children.find((child) => child instanceof HeapNodeString);
    if (data instanceof HeapNodeString) {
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

    const tdOffsetNode = dco?.children.find((child) => child.tagName === "tdOffset");
    if (!(tdOffsetNode instanceof HeapNodeStdInt)) {
      return null;
    }

    const fill = dfds?.getValue(tdOffsetNode.value);
    if (fill == null) {
      return null;
    }
    if (kind === "string") {
      return this.decodeString(fill.bytes);
    }

    let type = fill.type;
    while (type.type === VCTPType.TypeDef || type.type === VCTPType.TypeBlock) {
      const child = type.children[0]?.target;
      if (child == null) {
        return null;
      }
      type = child;
    }
    return this.decodeNumber(type.type, fill.bytes);
  }

  private static decodeNumber(type: number, bytes: Uint8Array): string | null {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const signedWidth = SIGNED_INTEGER_WIDTHS.get(type);
    if (signedWidth != null && bytes.length === signedWidth) {
      if (signedWidth === 1) return String(view.getInt8(0));
      if (signedWidth === 2) return String(view.getInt16(0, false));
      if (signedWidth === 4) return String(view.getInt32(0, false));
      return view.getBigInt64(0, false).toString();
    }

    const unsignedWidth = UNSIGNED_INTEGER_WIDTHS.get(type);
    if (unsignedWidth != null && bytes.length === unsignedWidth) {
      if (unsignedWidth === 1) return String(view.getUint8(0));
      if (unsignedWidth === 2) return String(view.getUint16(0, false));
      if (unsignedWidth === 4) return String(view.getUint32(0, false));
      return view.getBigUint64(0, false).toString();
    }

    if ((type === VCTPType.NumberSGL || type === VCTPType.UnitSGL) && bytes.length === 4) {
      return String(view.getFloat32(0, false));
    }
    if ((type === VCTPType.NumberDBL || type === VCTPType.UnitDBL) && bytes.length === 8) {
      return String(view.getFloat64(0, false));
    }
    return null;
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

  private static translate(
    bounds: Rectangle,
    origin: { x: number; y: number },
  ): Rectangle {
    return bounds.translate(new Point(origin.x, origin.y));
  }
}

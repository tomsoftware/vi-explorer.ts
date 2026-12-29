import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeStdInt } from "../heap-storage/heap-node-std-int";
import { DiagramObject } from "./diagram-object";

export class DiagramPrimitive extends DiagramObject {
  public readonly primResId: number;

  constructor(
    node: HeapNodeBasicClass, primResId: HeapNodeStdInt
  ) {
    super(node);
    this.primResId = primResId.value;
  }

  public static fromHeapNode(node: HeapNodeBasicClass): DiagramPrimitive | null {
    const primResId = node.findChildByTagName('primResID');
    if (!(primResId instanceof HeapNodeStdInt)) {
      return null;
    }

    return new DiagramPrimitive(node, primResId);
  }
}

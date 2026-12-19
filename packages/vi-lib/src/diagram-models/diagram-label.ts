import { HeapNode } from "../heap-storage/heap-node";
import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeString } from "../heap-storage/heap-node-string";
import { DiagramBounds, DiagramObject } from "./diagram-object";

export class DiagramLabel extends DiagramObject {
  public readonly bounds: DiagramBounds;
  public readonly text: string;

  public constructor(public readonly node: HeapNode) {
    super(node);
    this.bounds = this.requireBounds(node);
    this.text = this.readText();
  }

  public static fromHeapNode(node: HeapNode): DiagramLabel | null {
    if (HeapNodeBasicClass.getClassName(node) !== 'label' || this.readBounds(node) == null) {
      return null;
    }
    const label = new DiagramLabel(node);
    return label.text.trim().length > 0 ? label : null;
  }

  private readText(): string {
    const textRecord = this.node.findChild('textRec');
    const value = textRecord?.findNodeType(HeapNodeString);
    return value?.value.asAscii ?? '';
  }
}

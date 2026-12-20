import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";
import { HeapNodeString } from "../heap-storage/heap-node-string";
import { diagramBoundsFromRect, DiagramBounds, DiagramObject } from "./diagram-object";

export class DiagramLabel extends DiagramObject {
  public readonly bounds: DiagramBounds;
  public readonly text: string;

  public constructor(public readonly node: HeapNodeBasicClass) {
    super(node);
    const boundsNode = node.findChildByTagName('bounds');
    if (!(boundsNode instanceof HeapNodeRect)) {
      throw new Error(`Diagram label ${node.className ?? node.tagName} has no direct bounds`);
    }
    this.bounds = diagramBoundsFromRect(boundsNode);
    this.text = this.readText();
  }

  public static fromHeapNode(node: HeapNodeBasicClass): DiagramLabel | null {
    const boundsNode = node.findChildByTagName('bounds');
    if (node.className !== 'label' || !(boundsNode instanceof HeapNodeRect)) {
      return null;
    }
    const label = new DiagramLabel(node);
    return label.text.trim().length > 0 ? label : null;
  }

  private readText(): string {
    const textRecord = this.node.findChildByTagName('textRec');
    const value = textRecord?.findNodeType(HeapNodeString);
    return value?.value.asAscii ?? '';
  }
}

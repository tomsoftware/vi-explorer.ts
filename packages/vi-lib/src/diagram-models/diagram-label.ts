import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";
import { HeapNodeString } from "../heap-storage/heap-node-string";
import { DiagramObject } from "./diagram-object";

/** A text label in the diagram. */
export class DiagramLabel extends DiagramObject {

  /** Gets the text content of the label. */
  public get text(): string {
    const textRecord = this.sourceNode.findChildByTagName('textRec');
    const value = textRecord?.findNodeType(HeapNodeString);
    return value?.value.asAscii ?? '';
  }

  public static fromHeapNode(node: HeapNodeBasicClass): DiagramLabel | null {
    const boundsNode = node.findChildByTagName('bounds');
    if (node.className !== 'label' || !(boundsNode instanceof HeapNodeRect)) {
      return null;
    }
    const label = new DiagramLabel(node);
    return label.text.trim().length > 0 ? label : null;
  }
}

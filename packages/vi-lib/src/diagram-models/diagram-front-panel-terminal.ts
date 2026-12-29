import { HeapNode } from "../heap-storage/heap-node";
import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";
import { HeapNodeString } from "../heap-storage/heap-node-string";
import { DiagramObject } from "./diagram-object";
import { Rectangle } from "../heap-storage/rectangle";
import { Point } from "../heap-storage/point";

export class DiagramFrontPanelTerminal extends DiagramObject {
  public declare readonly label: string;
  public readonly labelBounds: Rectangle | null;
  public readonly frontPanelDcoUid: number | null;

  public constructor(
    public readonly node: HeapNodeBasicClass,
    public readonly isIndicator: boolean,
  ) {
    super(node);
    const boundsNode = node.findChildByTagName('bounds');
    if (!(boundsNode instanceof HeapNodeRect)) {
      throw new Error(`Front-panel terminal ${node.className ?? node.tagName} has no direct bounds`);
    }
    this.frontPanelDcoUid = node.findChildByTagName('dco')?.getUid() ?? null;

    const labelNode = node.findChildByTagName('label');
    this.label = DiagramFrontPanelTerminal.readTerminalLabel(labelNode);
    this.labelBounds = DiagramFrontPanelTerminal.readLabelBounds(labelNode, this.bounds);
  }

  public static fromHeapNode(
    node: HeapNodeBasicClass,
    indicatorUids: ReadonlySet<number>,
  ): DiagramFrontPanelTerminal | null {
    const boundsNode = node.findChildByTagName('bounds');
    const bounds = boundsNode instanceof HeapNodeRect
      ? boundsNode.rect
      : null;
    if (
      HeapNodeBasicClass.getClassName(node) !== 'fPTerm'
      || bounds == null
      || bounds.right <= bounds.left
      || bounds.bottom <= bounds.top
    ) {
      return null;
    }

    return new DiagramFrontPanelTerminal(node, indicatorUids.has(node.getUid() ?? -1));
  }

  public override getTerminalPositions(): Map<number, Point> {
    const uid = this.sourceNode.getUid();
    return uid == null ? new Map() : new Map([[uid, this.bounds.center]]);
  }

  private static readTerminalLabel(node: HeapNode | null): string {
    const textRecord = node?.findChildByTagName('textRec');
    const value = textRecord?.findNodeType(HeapNodeString);
    return value?.value.asAscii.trim() ?? '';
  }

  private static readLabelBounds(
    label: HeapNode | null,
    terminalBounds: Rectangle,
  ): Rectangle | null {
    const boundsNode = label?.findChildByTagName('bounds');
    const relativeBounds = boundsNode instanceof HeapNodeRect
      ? boundsNode.rect
      : null;
    if (relativeBounds == null) {
      return null;
    }
    return relativeBounds.translate(terminalBounds.topLeft);
  }
}

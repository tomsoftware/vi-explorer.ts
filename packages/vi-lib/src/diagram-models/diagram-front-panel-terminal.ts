import { HeapNode } from "../heap-storage/heap-node";
import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";
import { HeapNodeString } from "../heap-storage/heap-node-string";
import { diagramBoundsFromRect, DiagramBounds, DiagramObject } from "./diagram-object";

export class DiagramFrontPanelTerminal extends DiagramObject {
  public readonly bounds: DiagramBounds;
  public readonly label: string;
  public readonly labelBounds: DiagramBounds | null;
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
    this.bounds = diagramBoundsFromRect(boundsNode);
    this.frontPanelDcoUid = node.findChildByTagName('dco')?.getUid() ?? null;

    const labelNode = node.findChildByTagName('label');
    this.label = DiagramFrontPanelTerminal.readLabel(labelNode);
    this.labelBounds = DiagramFrontPanelTerminal.readLabelBounds(labelNode, this.bounds);
  }

  public static fromHeapNode(
    node: HeapNodeBasicClass,
    indicatorUids: ReadonlySet<number>,
  ): DiagramFrontPanelTerminal | null {
    const boundsNode = node.findChildByTagName('bounds');
    const bounds = boundsNode instanceof HeapNodeRect
      ? diagramBoundsFromRect(boundsNode)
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

  private static readLabel(node: HeapNode | null): string {
    const textRecord = node?.findChildByTagName('textRec');
    const value = textRecord?.findNodeType(HeapNodeString);
    return value?.value.asAscii.trim() ?? '';
  }

  private static readLabelBounds(
    label: HeapNode | null,
    terminalBounds: DiagramBounds,
  ): DiagramBounds | null {
    const boundsNode = label?.findChildByTagName('bounds');
    const relativeBounds = boundsNode instanceof HeapNodeRect
      ? diagramBoundsFromRect(boundsNode)
      : null;
    if (relativeBounds == null) {
      return null;
    }
    return {
      left: terminalBounds.left + relativeBounds.left,
      top: terminalBounds.top + relativeBounds.top,
      right: terminalBounds.left + relativeBounds.right,
      bottom: terminalBounds.top + relativeBounds.bottom,
    };
  }
}

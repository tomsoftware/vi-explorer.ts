import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNode } from "../heap-storage/heap-node";
import { HeapNodeHelper } from "../heap-storage/heap-node-helper";
import { HeapNodeStdInt } from "../heap-storage/heap-node-std-int";
import { DiagramObject } from "./diagram-object";
import { DiagramScalarConstant } from "./diagram-scalar-constant";
import { Point } from "../heap-storage/point";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";

export class DiagramPrimitive extends DiagramObject {
  public constructor(
    node: HeapNodeBasicClass,
    public readonly primResId: number,
  ) {
    super(node);
  }

  public override getTerminalPositions(): Map<number, Point> {
    const positions = super.getTerminalPositions();
    const terminalNodes = this.getTerminalNodes();
    const terminalBounds = terminalNodes
      .map((terminal) => this.getTerminalBounds(terminal))
      .filter((bounds): bounds is HeapNodeRect => bounds != null);
    if (terminalBounds.length === 0) {
      return positions;
    }

    const minLeft = Math.min(...terminalBounds.map(({ rect }) => rect.left));
    const minTop = Math.min(...terminalBounds.map(({ rect }) => rect.top));
    const maxRight = Math.max(...terminalBounds.map(({ rect }) => rect.right));
    const maxBottom = Math.max(...terminalBounds.map(({ rect }) => rect.bottom));
    const offsetX = (this.relativeBounds.width - (maxRight - minLeft)) / 2 - minLeft;
    const offsetY = (this.relativeBounds.height - (maxBottom - minTop)) / 2 - minTop;
    for (const [uid, point] of positions) {
      positions.set(uid, point.add(new Point(offsetX, offsetY)));
    }
    return positions;
  }

  protected override getTerminalPosition(node: HeapNode): Point | null {
    const normalPosition = super.getTerminalPosition(node);
    if (normalPosition != null) {
      return normalPosition;
    }
    if (!(node instanceof HeapNodeBasicClass)) {
      return null;
    }
    const scalar = DiagramScalarConstant.fromHeapNode(node, Point.zero);
    return scalar?.bounds.center ?? null;
  }

  private getTerminalNodes(): HeapNode[] {
    return [
      ...HeapNodeHelper.findNodesUntil(this.sourceNode, "term", DiagramObject.isDiagramBoundary),
      ...HeapNodeHelper.findNodesUntil(this.sourceNode, "fPTerm", DiagramObject.isDiagramBoundary),
    ];
  }

  private getTerminalBounds(node: HeapNode): HeapNodeRect | null {
    if (HeapNodeBasicClass.getClassName(node) === "fPTerm") {
      const bounds = node.findChildByTagName("bounds");
      return bounds instanceof HeapNodeRect ? bounds : null;
    }
    const parameter = HeapNodeHelper.findChildByClassName(node, "parm");
    const parameterBounds = parameter?.findChildByTagName("termBounds");
    if (parameterBounds instanceof HeapNodeRect) {
      return parameterBounds;
    }
    const dco = node.findChildByTagName("dco");
    const dcoBounds = dco?.findChildByTagName("termBounds");
    return dcoBounds instanceof HeapNodeRect ? dcoBounds : null;
  }

  public static fromHeapNode(node: HeapNodeBasicClass): DiagramPrimitive | null {
    const primResId = node.findChildByTagName('primResID');
    if (!(primResId instanceof HeapNodeStdInt)) {
      return null;
    }

    return new DiagramPrimitive(node, primResId.value);
  }
}

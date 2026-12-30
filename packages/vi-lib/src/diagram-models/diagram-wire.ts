import { Logger } from "@tomsoftware/logger";
import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeCompressedWireTable } from "../heap-storage/heap-node-compressed-wire-table";
import { HeapNode } from "../heap-storage/heap-node";
import { DiagramObject } from "./diagram-object";
import { Point } from "../heap-storage/point";
import { Rectangle } from "../heap-storage/rectangle";

/** A signal and its routed paths between diagram terminals. */
export class DiagramWire extends DiagramObject {
  private static readonly wireLogging = new Logger("DiagramWire");

  public readonly routes: readonly (readonly Point[])[];

  public constructor(
    node: HeapNodeBasicClass,
    terminalPositions: ReadonlyMap<number, Point>,
  ) {
    super(node, null, [], Point.zero, Rectangle.zero);
    this.routes = this.getRoutes(terminalPositions);
  }

  private getRoutes(terminalPositions: ReadonlyMap<number, Point>): Point[][] {
    const termList = this.sourceNode.findChildByTagName("termList");
    const uids = (termList?.children ?? [])
      .map((term) => term.getUid())
      .filter((uid): uid is number => uid != null);
    if (uids.length < 2) {
      DiagramWire.wireLogging.warn(
        `Signal UID ${this.sourceNode.getUid() ?? "unknown"} has fewer than two terminal UIDs; skipping wire`,
      );
      return [];
    }

    const source = terminalPositions.get(uids[0]);
    if (source == null) {
      DiagramWire.wireLogging.warn(
        `Signal UID ${this.sourceNode.getUid() ?? "unknown"} source terminal UID ${uids[0]} has no known position; skipping wire`,
      );
      return [];
    }

    const sinkUids = uids.slice(1);
    const unresolvedSinkUids = sinkUids.filter((uid) => !terminalPositions.has(uid));
    if (unresolvedSinkUids.length > 0) {
      DiagramWire.wireLogging.warn(
        `Signal UID ${this.sourceNode.getUid() ?? "unknown"} sink terminal UID(s) ${unresolvedSinkUids.join(", ")} have no known position; skipping wire`,
      );
      return [];
    }

    const sinks: Point[] = [];
    for (const uid of sinkUids) {
      const sink = terminalPositions.get(uid);
      if (sink == null) {
        return [];
      }
      sinks.push(sink);
    }
    const table = this.sourceNode.findChildByTagName("compressedWireTable");
    const decoded = table instanceof HeapNodeCompressedWireTable
      ? table.decode(source, sinks)
      : null;
    return sinks.map((sink, index) =>
      decoded?.[index]?.map(({ x, y }) => new Point(x, y)) ?? DiagramWire.route(source, sink),
    );
  }

  private static route(start: Point, end: Point): Point[] {
    if (start.x === end.x || start.y === end.y) {
      return [start, end];
    }
    const middleX = (start.x + end.x) / 2;
    return DiagramWire.removeDuplicatePoints([
      start,
      new Point(middleX, start.y),
      new Point(middleX, end.y),
      end,
    ]);
  }

  private static removeDuplicatePoints(points: Point[]): Point[] {
    return points.filter((point, index) =>
      index === 0 || point.x !== points[index - 1].x || point.y !== points[index - 1].y,
    );
  }
}

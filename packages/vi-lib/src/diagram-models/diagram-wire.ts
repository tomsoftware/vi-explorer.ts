import { Logger } from "@tomsoftware/logger";
import { HeapNode } from "../heap-storage/heap-node";
import { HeapNodeBasicClass } from "../heap-storage/heap-node-basic-class";
import { HeapNodeCompressedWireTable } from "../heap-storage/heap-node-compressed-wire-table";
import { HeapNodeHelper } from "../heap-storage/heap-node-helper";
import { HeapNodeRect } from "../heap-storage/heap-node-rect";
import { diagramBoundsFromRect, DiagramObject, DiagramPoint } from "./diagram-object";
import { DiagramScalarConstant } from "./diagram-scalar-constant";

export class DiagramWire extends DiagramObject {
  private static readonly logging = new Logger("DiagramWire");

  public readonly routes: readonly (readonly DiagramPoint[])[];
  public readonly node: HeapNodeBasicClass;

  public constructor(node: HeapNodeBasicClass,
    terminalPositions: ReadonlyMap<number, DiagramPoint>,
  ) {
    super(node);
    this.node = node;
    this.routes = this.getRoutes(terminalPositions);
  }

  public static getTerminalPositions(elements: Iterable<HeapNode>): Map<number, DiagramPoint> {
    const terminalPositions = new Map<number, DiagramPoint>();
    for (const node of elements) {
      const boundsNode = node.findChildByTagName('bounds');
      const bounds = boundsNode instanceof HeapNodeRect
        ? diagramBoundsFromRect(boundsNode)
        : null;
      const nodeClassName = HeapNodeBasicClass.getClassName(node);
      const terms = [
        ...HeapNodeHelper.findNodesUntil(node, 'term', DiagramWire.isDiagramBoundary),
        ...HeapNodeHelper.findNodesUntil(node, 'fPTerm', DiagramWire.isDiagramBoundary),
      ];
      const diagramTerms = nodeClassName === 'term' || nodeClassName === 'fPTerm'
        ? [node, ...terms]
        : terms;
      const termRects = diagramTerms
        .map((term) => DiagramWire.getTerminalBounds(term))
        .filter((rect): rect is HeapNodeRect => rect instanceof HeapNodeRect);
      const minLeft = termRects.length > 0 ? Math.min(...termRects.map((rect) => rect.left)) : 0;
      const minTop = termRects.length > 0 ? Math.min(...termRects.map((rect) => rect.top)) : 0;
      const maxRight = termRects.length > 0 ? Math.max(...termRects.map((rect) => rect.right)) : 0;
      const maxBottom = termRects.length > 0 ? Math.max(...termRects.map((rect) => rect.bottom)) : 0;
      const offsetX = HeapNodeBasicClass.getClassName(node) === 'prim' && bounds != null
        ? (bounds.right - bounds.left - (maxRight - minLeft)) / 2 - minLeft
        : 0;
      const offsetY = HeapNodeBasicClass.getClassName(node) === 'prim' && bounds != null
        ? (bounds.bottom - bounds.top - (maxBottom - minTop)) / 2 - minTop
        : 0;
      const baseX = bounds != null && nodeClassName !== 'sRN' && nodeClassName !== 'hiddenFBNode'
        ? bounds.left
        : 0;
      const baseY = bounds != null && nodeClassName !== 'sRN' && nodeClassName !== 'hiddenFBNode'
        ? bounds.top
        : 0;

      for (const term of diagramTerms) {
        const isFrontPanelTerminal = HeapNodeBasicClass.getClassName(term) === 'fPTerm';
        const rect = DiagramWire.getTerminalBounds(term);
        let point: DiagramPoint;
        if (rect instanceof HeapNodeRect) {
          point = {
            x: (isFrontPanelTerminal ? 0 : baseX) + offsetX + (rect.left + rect.right) / 2,
            y: (isFrontPanelTerminal ? 0 : baseY) + offsetY + (rect.top + rect.bottom) / 2,
          };
        } else {
          const dco = term.findChildByTagName('dco');
          const ddo = dco instanceof HeapNodeBasicClass && dco.matchesClassName('bDConstDCO')
            ? dco.findChildByTagName('ddo')
            : null;
          const cluster = ddo != null && HeapNodeBasicClass.getClassName(ddo) === 'stdClust'
            ? ddo
            : ddo == null
              ? null
              : HeapNodeHelper.findChildByClassName(ddo, 'stdClust');
          const clusterBoundsNode = cluster?.findChildByTagName('bounds') ?? null;
          if (clusterBoundsNode instanceof HeapNodeRect) {
            point = {
              x: baseX + (clusterBoundsNode.left + clusterBoundsNode.right) / 2,
              y: baseY + (clusterBoundsNode.top + clusterBoundsNode.bottom) / 2,
            };
          } else {
            const scalar = term instanceof HeapNodeBasicClass
              ? DiagramScalarConstant.fromHeapNode(term, { x: 0, y: 0 })
              : null;
            if (scalar == null) {
              continue;
            }
            point = {
              x: baseX + (scalar.bounds.left + scalar.bounds.right) / 2,
              y: baseY + (scalar.bounds.top + scalar.bounds.bottom) / 2,
            };
          }
        }
        for (const uid of DiagramWire.getUids(term)) {
          terminalPositions.set(uid, point);
        }
      }
    }
    return terminalPositions;
  }

  /** Reads terminal geometry from the direct fPTerm, parm, or DCO path. */
  private static getTerminalBounds(term: HeapNode): HeapNodeRect | null {
    if (HeapNodeBasicClass.getClassName(term) === 'fPTerm') {
      const bounds = term.findChildByTagName('bounds');
      return bounds instanceof HeapNodeRect ? bounds : null;
    }

    const parameter = HeapNodeHelper.findChildByClassName(term, 'parm');
    const parameterBounds = parameter?.findChildByTagName('termBounds');
    if (parameterBounds instanceof HeapNodeRect) {
      return parameterBounds;
    }

    const dco = term.findChildByTagName('dco');
    const dcoBounds = dco?.findChildByTagName('termBounds');
    return dcoBounds instanceof HeapNodeRect ? dcoBounds : null;
  }

  private getRoutes(terminalPositions: ReadonlyMap<number, DiagramPoint>): DiagramPoint[][] {
    const termList = this.node.findChildByTagName('termList');
    const uids = (termList?.children ?? [])
      .map((term) => term.getUid())
      .filter((uid): uid is number => uid != null);
    if (uids.length < 2) {
      DiagramWire.logging.warn(
        `Signal UID ${this.node.getUid() ?? 'unknown'} has fewer than two terminal UIDs; skipping wire`,
      );
      return [];
    }
    const source = terminalPositions.get(uids[0]);
    if (source == null) {
      DiagramWire.logging.warn(
        `Signal UID ${this.node.getUid() ?? 'unknown'} source terminal UID ${uids[0]} has no known position; skipping wire`,
      );
      return [];
    }
    const sinkUids = uids.slice(1);
    const unresolvedSinkUids = sinkUids.filter((uid) => !terminalPositions.has(uid));
    if (unresolvedSinkUids.length > 0) {
      DiagramWire.logging.warn(
        `Signal UID ${this.node.getUid() ?? 'unknown'} sink terminal UID(s) ${unresolvedSinkUids.join(', ')} have no known position; skipping wire`,
      );
      return [];
    }
    const sinks = sinkUids.map((uid) => terminalPositions.get(uid));
    const resolvedSinks = sinks.filter((sink): sink is DiagramPoint => sink != null);
    const table = this.node.findChildByTagName('compressedWireTable');
    const decoded = table instanceof HeapNodeCompressedWireTable
      ? table.decode(source, resolvedSinks)
      : null;
    return resolvedSinks.map((sink, index) =>
      decoded?.[index] ?? DiagramWire.route(source, sink),
    );
  }

  private static route(start: DiagramPoint, end: DiagramPoint): DiagramPoint[] {
    if (start.x === end.x || start.y === end.y) {
      return [start, end];
    }
    const middleX = (start.x + end.x) / 2;
    return DiagramWire.removeDuplicatePoints([
      start,
      { x: middleX, y: start.y },
      { x: middleX, y: end.y },
      end,
    ]);
  }

  private static removeDuplicatePoints(points: DiagramPoint[]): DiagramPoint[] {
    return points.filter((point, index) =>
      index === 0 || point.x !== points[index - 1].x || point.y !== points[index - 1].y,
    );
  }

  private static getUids(node: HeapNode): number[] {
    const uids = new Set<number>();
    for (const current of [node, ...node.findNodesType(HeapNode)]) {
      const uid = current.getUid();
      if (uid != null) {
        uids.add(uid);
      }
    }
    return [...uids];
  }

  private static isDiagramBoundary(node: HeapNode): boolean {
    return node.tagName === 'diagramList'
      || node.tagName === 'sequenceList'
      || HeapNodeBasicClass.getClassName(node) === 'diag';
  }

}

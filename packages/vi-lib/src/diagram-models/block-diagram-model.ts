import { HeapNode } from '../heap-storage/heap-node';
import { DiagramBlock } from './diagram-block';
import { DiagramClusterConstant } from './diagram-cluster-constant';
import { DiagramFrontPanelTerminal } from './diagram-front-panel-terminal';
import { DiagramLabel } from './diagram-label';
import { DiagramBounds, DiagramObject, DiagramPoint } from './diagram-object';
import { DiagramScalarConstant } from './diagram-scalar-constant';
import { DiagramWire } from './diagram-wire';
import { DFDS } from '../container/dfds';
import { BaseSubDiagram } from './base-sub-diagram';
import { DiagramCaseStructure } from './diagram-case-structure';
import { DiagramFlatSequence } from './diagram-flat-sequence';
import { DiagramForLoop } from './diagram-for-loop';


/** Projects the parsed heap tree into render-ready block-diagram elements. */
export class BlockDiagramModel extends DiagramObject {
  public readonly blocks: DiagramBlock[];
  public readonly clusterConstants: DiagramClusterConstant[];
  public readonly scalarConstants: DiagramScalarConstant[];
  public readonly frontPanelTerminals: DiagramFrontPanelTerminal[];
  public readonly labels: DiagramLabel[];
  public readonly wires: DiagramWire[];
  public readonly subDiagrams: BaseSubDiagram[];
  public readonly extent: DiagramBounds;

  public constructor(
    public readonly node: HeapNode,
    dfds: DFDS | null = null,
    public readonly name = 'Block diagram',
    public readonly ownerNode: HeapNode | null = null,
    externalTerminalPositions: ReadonlyMap<number, DiagramPoint> = new Map(),
  ) {
    super();

    const elements = BlockDiagramModel.getDiagramElements(node);
    this.blocks = elements
      .map((element) => DiagramBlock.fromHeapNode(element))
      .filter((block): block is DiagramBlock => block != null);

    this.clusterConstants = elements.flatMap((element) => {
      const bounds = BlockDiagramModel.readBounds(element);
      const origin = element.className === 'term'
        || element.className === 'sRN'
        || element.className === 'hiddenFBNode'
        ? { x: 0, y: 0 }
        : { x: bounds?.left ?? 0, y: bounds?.top ?? 0 };
      const terms = element.className === 'term'
        ? [element]
        : element.findNodesUntil('term', BlockDiagramModel.isDiagramBoundary);
      return terms
        .map((term) => DiagramClusterConstant.fromHeapNode(term, origin))
        .filter((cluster): cluster is DiagramClusterConstant => cluster != null);
    });

    this.scalarConstants = elements.flatMap((element) => {
      const bounds = BlockDiagramModel.readBounds(element);
      const origin = element.className === 'term'
        || element.className === 'sRN'
        || element.className === 'hiddenFBNode'
        ? { x: 0, y: 0 }
        : { x: bounds?.left ?? 0, y: bounds?.top ?? 0 };
      const terms = element.className === 'term'
        ? [element]
        : element.findNodesUntil('term', BlockDiagramModel.isDiagramBoundary);
      return terms
        .map((term) => DiagramScalarConstant.fromHeapNode(term, origin, dfds))
        .filter((constant): constant is DiagramScalarConstant => constant != null);
    });

    const indicatorUids = BlockDiagramModel.getIndicatorUids(node);
    this.frontPanelTerminals = [...new Set(elements.flatMap((element) =>
      element.className === 'fPTerm'
        ? [element]
        : element.findNodesUntil('fPTerm', BlockDiagramModel.isDiagramBoundary),
    ))]
      .map((element) => DiagramFrontPanelTerminal.fromHeapNode(element, indicatorUids))
      .filter((terminal): terminal is DiagramFrontPanelTerminal => terminal != null);

    this.labels = elements
      .map((element) => DiagramLabel.fromHeapNode(element))
      .filter((label): label is DiagramLabel => label != null);

    this.subDiagrams = BlockDiagramModel.getSubDiagrams(elements, dfds);
    this.wires = BlockDiagramModel.getWires(
      node,
      elements,
      externalTerminalPositions,
      this.subDiagrams,
    );
    this.extent = BlockDiagramModel.getExtent(
      this.blocks,
      this.clusterConstants,
      this.scalarConstants,
      this.frontPanelTerminals,
      this.labels,
      this.wires,
    );
  }

  public static fromHeapTree(tree: HeapNode[], dfds: DFDS | null = null): BlockDiagramModel | null {
    const diagram = BlockDiagramModel.findDiagram(tree);
    return diagram == null ? null : new BlockDiagramModel(diagram, dfds);
  }

  private static findDiagram(nodes: HeapNode[]): HeapNode | null {
    for (const node of nodes) {
      if (node.className === 'diag') {
        return node;
      }
      const nested = node.findNodeUntil('diag', BlockDiagramModel.isDiagramBoundary);
      if (nested != null) {
        return nested;
      }
    }
    return null;
  }

  private static getDiagramElements(diagram: HeapNode): HeapNode[] {
    return ['zPlaneList', 'nodeList'].flatMap((listName) => {
      const list = diagram.findChild(listName);
      return list?.children ?? [];
    });
  }

  private static getSubDiagrams(
    elements: HeapNode[],
    dfds: DFDS | null,
  ): BaseSubDiagram[] {
    const subDiagrams: BaseSubDiagram[] = [];
    for (const element of elements) {
      const diagramList = element.findChild('diagramList');
      const sequenceList = element.findChild('sequenceList');
      if (diagramList == null && sequenceList == null) {
        continue;
      }

      const candidateFrameNodes = sequenceList == null
        ? diagramList?.findChildren('diag') ?? []
        : sequenceList.children;
      const frameEntries = candidateFrameNodes.flatMap((frameNode, index) => {
        const frameDiagram = sequenceList == null
          ? frameNode
          : frameNode.findChild('diagramList')?.findChild('diag') ?? null;
        return frameDiagram == null
          ? []
          : [{ frameNode, frameDiagram, index }];
      });
      const frameNodes = frameEntries.map(({ frameNode }) => frameNode);
      const frameDiagrams = frameEntries.map(({ frameNode, frameDiagram, index }) =>
        new BlockDiagramModel(
          frameDiagram,
          dfds,
          `${element.className ?? 'Structure'} — frame ${index + 1}`,
          element,
          BlockDiagramModel.getSubDiagramTerminalPositions(
            element,
            sequenceList == null ? null : frameNode,
          ),
        ),
      );

      if (element.className === 'forLoop' || element.className === 'whileLoop') {
        subDiagrams.push(new DiagramForLoop(element, frameNodes, frameDiagrams));
      } else if (element.className === 'flatSequence' || sequenceList != null) {
        subDiagrams.push(new DiagramFlatSequence(element, frameNodes, frameDiagrams));
      } else {
        subDiagrams.push(new DiagramCaseStructure(element, frameNodes, frameDiagrams));
      }
    }
    return subDiagrams;
  }

  private static isDiagramBoundary(node: HeapNode): boolean {
    return node.tagName === 'diagramList'
      || node.tagName === 'sequenceList'
      || node.className === 'diag';
  }

  private static getSubDiagramTerminalPositions(
    element: HeapNode,
    sequenceFrame: HeapNode | null = null,
  ): Map<number, DiagramPoint> {
    const bounds = BlockDiagramModel.readBounds(element);
    const positions = new Map<number, DiagramPoint>();
    if (bounds != null) {
      for (const [uid, point] of DiagramWire.getTerminalPositions([element])) {
        positions.set(uid, { x: point.x - bounds.left, y: point.y - bounds.top });
      }
    }

    if (sequenceFrame != null) {
      for (const [uid, point] of BlockDiagramModel.getSequenceFrameTerminalPositions(sequenceFrame)) {
        positions.set(uid, point);
      }
    }

    return positions;
  }

  private static getSequenceFrameTerminalPositions(frameNode: HeapNode): Map<number, DiagramPoint> {
    const bounds = BlockDiagramModel.readBounds(frameNode);
    const origin = bounds ?? { left: 0, top: 0 };
    return new Map([...DiagramWire.getTerminalPositions([frameNode])].map(([uid, point]) => [
      uid,
      { x: point.x - origin.left, y: point.y - origin.top },
    ]));
  }

  private static getWires(
    diagram: HeapNode,
    elements: HeapNode[],
    externalTerminalPositions: ReadonlyMap<number, DiagramPoint>,
    subDiagrams: BaseSubDiagram[],
  ): DiagramWire[] {
    const terminalPositions = new Map(externalTerminalPositions);
    for (const [uid, point] of DiagramWire.getTerminalPositions(elements)) {
      terminalPositions.set(uid, point);
    }
    for (const subDiagram of subDiagrams) {
      if (!(subDiagram instanceof DiagramFlatSequence)) {
        continue;
      }

      const bounds = BlockDiagramModel.readBounds(subDiagram.ownerNode);
      if (bounds == null) {
        continue;
      }
      subDiagram.frameNodes.forEach((frameNode, index) => {
        const offset = subDiagram.frameOffsets[index] ?? { x: 0, y: 0 };
        for (const [uid, point] of BlockDiagramModel.getSequenceFrameTerminalPositions(frameNode)) {
          terminalPositions.set(uid, {
            x: bounds.left + offset.x + point.x,
            y: bounds.top + offset.y + point.y,
          });
        }
      });
    }

    const signalList = diagram.findChild('signalList');
    const wires: DiagramWire[] = [];
    for (const signal of signalList?.children ?? []) {
      if (signal.className !== 'signal') {
        continue;
      }
      const wire = new DiagramWire(signal, terminalPositions);
      if (wire.routes.length > 0) {
        wires.push(wire);
      }
    }
    return wires;
  }

  private static getIndicatorUids(diagram: HeapNode): Set<number> {
    const signalList = diagram.findChild('signalList');
    const indicatorUids = new Set<number>();
    for (const signal of signalList?.children ?? []) {
      if (signal.className !== 'signal') {
        continue;
      }
      const termList = signal.findChild('termList');
      // The first signal endpoint is the source; subsequent FP endpoints are indicators.
      for (const terminal of (termList?.children ?? []).slice(1)) {
        const uid = terminal.getUid();
        if (uid != null) {
          indicatorUids.add(uid);
        }
      }
    }
    return indicatorUids;
  }

  private static getExtent(
    blocks: DiagramBlock[],
    clusterConstants: DiagramClusterConstant[],
    scalarConstants: DiagramScalarConstant[],
    frontPanelTerminals: DiagramFrontPanelTerminal[],
    labels: DiagramLabel[],
    wires: DiagramWire[],
  ): DiagramBounds {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const { bounds } of [...blocks, ...clusterConstants, ...scalarConstants, ...frontPanelTerminals, ...labels]) {
      xs.push(bounds.left, bounds.right);
      ys.push(bounds.top, bounds.bottom);
    }
    for (const { labelBounds } of frontPanelTerminals) {
      if (labelBounds != null) {
        xs.push(labelBounds.left, labelBounds.right);
        ys.push(labelBounds.top, labelBounds.bottom);
      }
    }
    for (const { routes } of wires) {
      for (const route of routes) {
        for (const point of route) {
          xs.push(point.x);
          ys.push(point.y);
        }
      }
    }
    if (xs.length === 0) {
      return { left: 0, top: 0, right: 100, bottom: 100 };
    }
    return {
      left: Math.min(...xs),
      top: Math.min(...ys),
      right: Math.max(...xs),
      bottom: Math.max(...ys),
    };
  }
}

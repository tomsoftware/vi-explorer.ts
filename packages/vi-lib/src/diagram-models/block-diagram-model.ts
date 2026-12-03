import { HeapNode } from '../heap-storage/heap-node';
import { DiagramBlock } from './diagram-block';
import { DiagramClusterConstant } from './diagram-cluster-constant';
import { DiagramFrontPanelTerminal } from './diagram-front-panel-terminal';
import { DiagramLabel } from './diagram-label';
import { DiagramBounds, DiagramObject } from './diagram-object';
import { DiagramScalarConstant } from './diagram-scalar-constant';
import { DiagramWire } from './diagram-wire';
import { DFDS } from '../container/dfds';


/** Projects the parsed heap tree into render-ready block-diagram elements. */
export class BlockDiagramModel extends DiagramObject {
  public readonly blocks: DiagramBlock[];
  public readonly clusterConstants: DiagramClusterConstant[];
  public readonly scalarConstants: DiagramScalarConstant[];
  public readonly frontPanelTerminals: DiagramFrontPanelTerminal[];
  public readonly labels: DiagramLabel[];
  public readonly wires: DiagramWire[];
  public readonly extent: DiagramBounds;

  public constructor(diagram: HeapNode, dfds: DFDS | null = null) {
    super();

    const elements = BlockDiagramModel.getDiagramElements(diagram);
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
        : element.findNodes('term');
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
        : element.findNodes('term');
      return terms
        .map((term) => DiagramScalarConstant.fromHeapNode(term, origin, dfds))
        .filter((constant): constant is DiagramScalarConstant => constant != null);
    });

    const indicatorUids = BlockDiagramModel.getIndicatorUids(diagram);
    this.frontPanelTerminals = [...new Set(elements.flatMap((element) =>
      element.className === 'fPTerm' ? [element] : element.findNodes('fPTerm'),
    ))]
      .map((element) => DiagramFrontPanelTerminal.fromHeapNode(element, indicatorUids))
      .filter((terminal): terminal is DiagramFrontPanelTerminal => terminal != null);

    this.labels = elements
      .map((element) => DiagramLabel.fromHeapNode(element))
      .filter((label): label is DiagramLabel => label != null);

    this.wires = BlockDiagramModel.getWires(diagram, elements);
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
      const nested = node.findNode('diag');
      if (nested != null) {
        return nested;
      }
    }
    return null;
  }

  private static getDiagramElements(diagram: HeapNode): HeapNode[] {
    return ['zPlaneList', 'nodeList'].flatMap((listName) => {
      const list = diagram.children.find((child) => child.tagName === listName);
      return list?.children ?? [];
    });
  }

  private static getWires(diagram: HeapNode, elements: HeapNode[]): DiagramWire[] {
    const terminalPositions = DiagramWire.getTerminalPositions(elements);
    const signalList = diagram.children.find((child) => child.tagName === 'signalList');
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
    const signalList = diagram.children.find((child) => child.tagName === 'signalList');
    const indicatorUids = new Set<number>();
    for (const signal of signalList?.children ?? []) {
      if (signal.className !== 'signal') {
        continue;
      }
      const termList = signal.children.find((child) => child.tagName === 'termList');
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

import { HeapNode } from '../heap-storage/heap-node';
import { DiagramBlock } from './diagram-block';
import { DiagramLabel } from './diagram-label';
import { DiagramBounds, DiagramObject } from './diagram-object';
import { DiagramWire } from './diagram-wire';


/** Projects the parsed heap tree into render-ready block-diagram elements. */
export class BlockDiagramModel extends DiagramObject {
  public readonly blocks: DiagramBlock[];
  public readonly labels: DiagramLabel[];
  public readonly wires: DiagramWire[];
  public readonly extent: DiagramBounds;

  public constructor(diagram: HeapNode) {
    super();

    const elements = BlockDiagramModel.getDiagramElements(diagram);
    this.blocks = elements
      .map((element) => DiagramBlock.fromHeapNode(element))
      .filter((block): block is DiagramBlock => block != null);

    this.labels = elements
      .map((element) => DiagramLabel.fromHeapNode(element))
      .filter((label): label is DiagramLabel => label != null);

    this.wires = BlockDiagramModel.getWires(diagram, elements);
    this.extent = BlockDiagramModel.getExtent(this.blocks, this.labels, this.wires);
  }

  public static fromHeapTree(tree: HeapNode[]): BlockDiagramModel | null {
    const diagram = BlockDiagramModel.findDiagram(tree);
    return diagram == null ? null : new BlockDiagramModel(diagram);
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

  private static getExtent(
    blocks: DiagramBlock[],
    labels: DiagramLabel[],
    wires: DiagramWire[],
  ): DiagramBounds {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const { bounds } of [...blocks, ...labels]) {
      xs.push(bounds.left, bounds.right);
      ys.push(bounds.top, bounds.bottom);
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

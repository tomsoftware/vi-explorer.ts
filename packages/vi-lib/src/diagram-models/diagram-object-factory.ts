import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { DiagramObject } from './diagram-block';
import { DiagramCaseStructure } from './diagram-case-structure';
import { DiagramClusterConstant } from './diagram-cluster-constant';
import { DiagramFlatSequence } from './diagram-flat-sequence';
import { DiagramForLoop } from './diagram-for-loop';
import { DiagramFrontPanelTerminal } from './diagram-front-panel-terminal';
import { DiagramLabel } from './diagram-label';
import { DiagramObject, DiagramObject, Rectangle } from './diagram-object';
import { DiagramScalarConstant } from './diagram-scalar-constant';
import type { DFDS } from '../container/dfds';
import type { BlockDiagramModel } from './block-diagram-model';
import { DiagramPrimitive } from './diagram-primitive';

export interface DiagramObjectBuildContext {
  readonly dfds: DFDS | null;
  readonly indicatorUids: ReadonlySet<number>;
  readonly createFrameModel: (
    node: HeapNodeBasicClass,
    name: string,
    ownerNode: HeapNodeBasicClass,
    externalTerminalPositions: ReadonlyMap<number, Rectangle>,
  ) => BlockDiagramModel;
}

type DiagramObjectCreator = (
  node: HeapNodeBasicClass,
  context: DiagramObjectBuildContext,
  origin: Rectangle,
) => DiagramObject | null;

export class DiagramObjectFactory {
  private static readonly knownTypes = new Map<string, DiagramObjectCreator>([
    ['label', (node) => DiagramLabel.fromHeapNode(node)],
    ['fPTerm', (node, context) => DiagramFrontPanelTerminal.fromHeapNode(node, context.indicatorUids)],
    ['term', (node, context, origin) =>
      DiagramClusterConstant.fromHeapNode(node, origin)
        ?? DiagramScalarConstant.fromHeapNode(node, origin, context.dfds)],
    ['prim', (node) => DiagramPrimitive.fromHeapNode(node)],
    ['mux', (node) => DiagramObject.fromHeapNode(node)],
    ['select', (node, context) => DiagramCaseStructure.fromHeapNode(node, context)],
    ['forLoop', (node, context) => DiagramForLoop.fromHeapNode(node, context)],
    ['whileLoop', (node, context) => DiagramForLoop.fromHeapNode(node, context)],
    ['flatSequence', (node, context) => DiagramFlatSequence.fromHeapNode(node, context)],
  ]);

  /** Builds the matching model for a heap node, or a bounded fallback block. */
  public static create(
    node: HeapNodeBasicClass,
    context: DiagramObjectBuildContext,
    origin: Rectangle,
  ): DiagramObject {
    const creator = this.knownTypes.get(node.className ?? '');
    return creator?.(node, context, origin)
      ?? DiagramObject.fromHeapNode(node)
      ?? new DiagramObject(node);
  }
}

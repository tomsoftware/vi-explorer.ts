import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { DiagramBlock } from './diagram-block';
import { DiagramCaseStructure } from './diagram-case-structure';
import { DiagramClusterConstant } from './diagram-cluster-constant';
import { DiagramFlatSequence } from './diagram-flat-sequence';
import { DiagramForLoop } from './diagram-for-loop';
import { DiagramFrontPanelTerminal } from './diagram-front-panel-terminal';
import { DiagramLabel } from './diagram-label';
import { DiagramObject, DiagramObjectGroup, DiagramPoint } from './diagram-object';
import { DiagramScalarConstant } from './diagram-scalar-constant';
import type { DFDS } from '../container/dfds';
import type { BlockDiagramModel } from './block-diagram-model';

export interface DiagramObjectBuildContext {
  readonly dfds: DFDS | null;
  readonly indicatorUids: ReadonlySet<number>;
  readonly createFrameModel: (
    node: HeapNodeBasicClass,
    name: string,
    ownerNode: HeapNodeBasicClass,
    externalTerminalPositions: ReadonlyMap<number, DiagramPoint>,
  ) => BlockDiagramModel;
}

type DiagramObjectCreator = (
  node: HeapNodeBasicClass,
  context: DiagramObjectBuildContext,
  origin: DiagramPoint,
) => DiagramObject | null;

export class DiagramObjectFactory {
  private static readonly knownTypes = new Map<string, DiagramObjectCreator>([
    ['label', (node) => DiagramLabel.fromHeapNode(node)],
    ['fPTerm', (node, context) => DiagramFrontPanelTerminal.fromHeapNode(node, context.indicatorUids)],
    ['term', (node, context, origin) =>
      DiagramClusterConstant.fromHeapNode(node, origin)
        ?? DiagramScalarConstant.fromHeapNode(node, origin, context.dfds)],
    ['prim', (node) => DiagramBlock.fromHeapNode(node)],
    ['mux', (node) => DiagramBlock.fromHeapNode(node)],
    ['select', (node, context) => DiagramCaseStructure.fromHeapNode(node, context)],
    ['forLoop', (node, context) => DiagramForLoop.fromHeapNode(node, context)],
    ['whileLoop', (node, context) => DiagramForLoop.fromHeapNode(node, context)],
    ['flatSequence', (node, context) => DiagramFlatSequence.fromHeapNode(node, context)],
  ]);

  /** Builds the matching model for a heap node, or a bounded fallback block. */
  public static create(
    node: HeapNodeBasicClass,
    context: DiagramObjectBuildContext,
    origin: DiagramPoint,
  ): DiagramObject {
    const creator = this.knownTypes.get(node.className ?? '');
    return creator?.(node, context, origin)
      ?? DiagramBlock.fromHeapNode(node)
      ?? new DiagramObjectGroup(node);
  }
}

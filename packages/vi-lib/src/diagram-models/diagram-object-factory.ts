import { HeapNode } from '../heap-storage/heap-node';
import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { HeapNodeRect } from '../heap-storage/heap-node-rect';
import { BaseSubDiagram } from './base-sub-diagram';
import { DiagramBlock } from './diagram-block';
import { DiagramCaseStructure } from './diagram-case-structure';
import { DiagramClusterConstant } from './diagram-cluster-constant';
import { DiagramFlatSequence } from './diagram-flat-sequence';
import { DiagramForLoop } from './diagram-for-loop';
import { DiagramFrontPanelTerminal } from './diagram-front-panel-terminal';
import { DiagramLabel } from './diagram-label';
import { diagramBoundsFromRect, DiagramObject, DiagramObjectGroup, DiagramPoint } from './diagram-object';
import { DiagramScalarConstant } from './diagram-scalar-constant';
import { DiagramStructureBlock } from './diagram-structure-block';
import { DiagramWire } from './diagram-wire';
import type { DFDS } from '../container/dfds';
import type { BlockDiagramModel } from './block-diagram-model';

export interface DiagramObjectBuildContext {
  readonly dfds: DFDS | null;
  readonly indicatorUids: ReadonlySet<number>;
  readonly modeledTerminalNodes: Set<HeapNode>;
  readonly createFrameModel: (
    node: HeapNodeBasicClass,
    name: string,
    ownerNode: HeapNodeBasicClass,
    externalTerminalPositions: ReadonlyMap<number, DiagramPoint>,
  ) => BlockDiagramModel;
}

export class DiagramObjectFactory {
  public static create(
    node: HeapNodeBasicClass,
    context: DiagramObjectBuildContext,
  ): DiagramObject {
    const origin = this.getOrigin(node);
    const directObject = this.createKnownObject(node, context, origin);
    if (directObject != null) {
      return directObject;
    }

    const children = this.createVisualChildren(node, context, origin);
    const bounds = DiagramBlock.getRenderableBounds(node);
    if (bounds != null) {
      const subDiagram = this.createSubDiagram(node, context);
      return subDiagram == null
        ? new DiagramBlock(node, children, bounds)
        : new DiagramStructureBlock(node, children, subDiagram, bounds);
    }

    return new DiagramObjectGroup(node, children);
  }

  private static createKnownObject(
    node: HeapNodeBasicClass,
    context: DiagramObjectBuildContext,
    origin: DiagramPoint,
  ): DiagramObject | null {
    const className = HeapNodeBasicClass.getClassName(node);
    if (className === 'label') {
      return DiagramLabel.fromHeapNode(node);
    }
    if (className === 'fPTerm') {
      if (context.modeledTerminalNodes.has(node)) {
        return null;
      }
      const terminal = DiagramFrontPanelTerminal.fromHeapNode(node, context.indicatorUids);
      if (terminal != null) {
        context.modeledTerminalNodes.add(node);
      }
      return terminal;
    }
    if (className === 'term') {
      return DiagramClusterConstant.fromHeapNode(node, origin)
        ?? DiagramScalarConstant.fromHeapNode(node, origin, context.dfds);
    }
    return null;
  }

  private static createVisualChildren(
    node: HeapNodeBasicClass,
    context: DiagramObjectBuildContext,
    origin: DiagramPoint,
  ): DiagramObject[] {
    const children: DiagramObject[] = [];
    const visit = (parent: HeapNode): void => {
      for (const child of parent.children) {
        if (this.isDiagramBoundary(child)) {
          continue;
        }
        const object = child instanceof HeapNodeBasicClass
          ? this.createKnownObject(child, context, origin)
          : null;
        if (object != null) {
          children.push(object);
        } else if (HeapNodeBasicClass.getClassName(child) !== 'fPTerm') {
          visit(child);
        }
      }
    };
    visit(node);
    return children;
  }

  private static createSubDiagram(
    ownerNode: HeapNodeBasicClass,
    context: DiagramObjectBuildContext,
  ): BaseSubDiagram | null {
    const diagramList = ownerNode.findChildByTagName('diagramList');
    const sequenceList = ownerNode.findChildByTagName('sequenceList');
    if (diagramList == null && sequenceList == null) {
      return null;
    }

    const candidateFrameNodes = sequenceList == null
      ? diagramList?.findChildrenByTagName('diag') ?? []
      : sequenceList.children;
    const frameEntries = candidateFrameNodes.flatMap((frameNode, index) => {
      if (!(frameNode instanceof HeapNodeBasicClass)) {
        return [];
      }
      const frameDiagram = sequenceList == null
        ? frameNode
        : frameNode.findChildByTagName('diagramList')?.findChildByTagName('diag') ?? null;
      return !(frameDiagram instanceof HeapNodeBasicClass)
        ? []
        : [{ frameNode, frameDiagram, index }];
    });
    const frameNodes = frameEntries.map(({ frameNode }) => frameNode);
    const ownerClassName = HeapNodeBasicClass.getClassName(ownerNode);
    const frames = frameEntries.map(({ frameNode, frameDiagram, index }) =>
      context.createFrameModel(
        frameDiagram,
        `${ownerClassName ?? 'Structure'} — frame ${index + 1}`,
        ownerNode,
        this.getSubDiagramTerminalPositions(
          ownerNode,
          sequenceList == null ? null : frameNode,
        ),
      ),
    );

    if (ownerClassName === 'forLoop' || ownerClassName === 'whileLoop') {
      return new DiagramForLoop(ownerNode, frameNodes, frames);
    }
    if (ownerClassName === 'flatSequence' || sequenceList != null) {
      return new DiagramFlatSequence(ownerNode, frameNodes, frames);
    }
    return new DiagramCaseStructure(ownerNode, frameNodes, frames);
  }

  private static getSubDiagramTerminalPositions(
    ownerNode: HeapNode,
    sequenceFrame: HeapNode | null,
  ): Map<number, DiagramPoint> {
    const boundsNode = ownerNode.findChildByTagName('bounds');
    const bounds = boundsNode instanceof HeapNodeRect
      ? diagramBoundsFromRect(boundsNode)
      : null;
    const positions = new Map<number, DiagramPoint>();
    if (bounds != null) {
      for (const [uid, point] of DiagramWire.getTerminalPositions([ownerNode])) {
        positions.set(uid, { x: point.x - bounds.left, y: point.y - bounds.top });
      }
    }

    if (sequenceFrame != null) {
      for (const [uid, point] of this.getSequenceFrameTerminalPositions(sequenceFrame)) {
        positions.set(uid, point);
      }
    }

    return positions;
  }

  public static getSequenceFrameTerminalPositions(frameNode: HeapNode): Map<number, DiagramPoint> {
    const boundsNode = frameNode.findChildByTagName('bounds');
    const bounds = boundsNode instanceof HeapNodeRect
      ? diagramBoundsFromRect(boundsNode)
      : null;
    const origin = bounds ?? { left: 0, top: 0 };
    return new Map([...DiagramWire.getTerminalPositions([frameNode])].map(([uid, point]) => [
      uid,
      { x: point.x - origin.left, y: point.y - origin.top },
    ]));
  }

  private static getOrigin(node: HeapNode): DiagramPoint {
    const className = HeapNodeBasicClass.getClassName(node);
    if (
      className === 'term'
      || className === 'sRN'
      || className === 'hiddenFBNode'
    ) {
      return { x: 0, y: 0 };
    }
    const boundsNode = node.findChildByTagName('bounds');
    const bounds = boundsNode instanceof HeapNodeRect
      ? diagramBoundsFromRect(boundsNode)
      : null;
    return { x: bounds?.left ?? 0, y: bounds?.top ?? 0 };
  }

  private static isDiagramBoundary(node: HeapNode): boolean {
    return node.tagName === 'diagramList'
      || node.tagName === 'sequenceList'
      || HeapNodeBasicClass.getClassName(node) === 'diag';
  }
}

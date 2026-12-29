import { BlockDiagramModel } from '../diagram-models/block-diagram-model';
import { DiagramObject } from '../diagram-models/diagram-object';
import { DiagramStructureBlock } from '../diagram-models/diagram-structure-block';
import { DiagramForLoop } from '../diagram-models/diagram-for-loop';
import { DiagramFlatSequence } from '../diagram-models/diagram-flat-sequence';
import { DiagramCaseStructure } from '../diagram-models/diagram-case-structure';
import { DiagramPrimitive } from '../diagram-models/diagram-primitive';
import { DiagramClusterConstant } from '../diagram-models/diagram-cluster-constant';
import { DiagramScalarConstant } from '../diagram-models/diagram-scalar-constant';
import { DiagramFrontPanelTerminal } from '../diagram-models/diagram-front-panel-terminal';
import { DiagramLabel } from '../diagram-models/diagram-label';
import { ClusterConstantRenderer } from './cluster-constant-renderer';
import { FrontPanelTerminalRenderer } from './front-panel-terminal-renderer';
import { LabelRenderer } from './label-renderer';
import { ScalarConstantRenderer } from './scalar-constant-renderer';
import { PrimitiveRenderer } from './primitive-renderer';
import { CaseStructureRenderer } from './case-structure-renderer';
import { FlatSequenceRenderer } from './flat-sequence-renderer';
import { ForLoopRenderer } from './for-loop-renderer';
import { WireRenderer } from './wire-renderer';
import { svgElement, type SvgElementNode } from './svg-node';
import type { SvgRenderContext } from './svg-render-context';

interface DiagramRendererClass {
  readonly objectClass: string;
  render(object: DiagramObject, context: SvgRenderContext): SvgElementNode | null;
}

export class DiagramContentRenderer {
  private static readonly renderers = new Map<Function, DiagramRendererClass>([
    [DiagramForLoop, ForLoopRenderer],
    [DiagramFlatSequence, FlatSequenceRenderer],
    [DiagramCaseStructure, CaseStructureRenderer],
    [DiagramPrimitive, PrimitiveRenderer],
    [DiagramClusterConstant, ClusterConstantRenderer],
    [DiagramScalarConstant, ScalarConstantRenderer],
    [DiagramFrontPanelTerminal, FrontPanelTerminalRenderer],
    [DiagramLabel, LabelRenderer],
  ]);

  public static render(
    model: BlockDiagramModel,
    context: SvgRenderContext,
  ): SvgElementNode {
    return svgElement('g', { class: 'diagram-content' }, [
      WireRenderer.render(model.wires),
      svgElement('g', { class: 'diagram-elements' }, model.objects.map((object) =>
        DiagramContentRenderer.renderObject(object, context),
      )),
    ]);
  }

  private static renderObject(
    object: DiagramObject,
    context: SvgRenderContext,
  ): SvgElementNode {
    const rendererKey = object instanceof DiagramStructureBlock
      ? object.subDiagram.constructor
      : object.constructor;
    const renderer = DiagramContentRenderer.renderers.get(rendererKey);
    if (renderer == null) {
      return svgElement('g', {
        class: 'diagram-source-element',
        'data-heap-tag': object.sourceNode.tagName,
        'data-unmodeled': 'true',
      });
    }

    const rendered = renderer.render(object, context);
    const resultElements = object.children.map((child) =>
      DiagramContentRenderer.renderObject(child, context),
    );
    if (rendered !== null) {
      resultElements.unshift(rendered);
    }

    return svgElement('g', { class: `diagram-element ${renderer.objectClass}` }, resultElements);
  }
}

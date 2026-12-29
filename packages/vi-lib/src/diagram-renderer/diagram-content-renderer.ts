import { BlockDiagramModel } from '../diagram-models/block-diagram-model';
import { ClusterConstantRenderer } from './cluster-constant-renderer';
import { FrontPanelTerminalRenderer } from './front-panel-terminal-renderer';
import { LabelRenderer } from './label-renderer';
import { ScalarConstantRenderer } from './scalar-constant-renderer';
import { DiagramClusterConstant } from '../diagram-models/diagram-cluster-constant';
import { DiagramFrontPanelTerminal } from '../diagram-models/diagram-front-panel-terminal';
import { DiagramLabel } from '../diagram-models/diagram-label';
import { DiagramScalarConstant } from '../diagram-models/diagram-scalar-constant';
import { svgElement, type SvgElementNode } from './svg-node';
import type { SvgRenderContext } from './svg-render-context';
import { WireRenderer } from './wire-renderer';
import { DiagramForLoop } from '../diagram-models/diagram-for-loop';
import { DiagramFlatSequence } from '../diagram-models/diagram-flat-sequence';
import { DiagramCaseStructure } from '../diagram-models/diagram-case-structure';
import { DiagramStructureBlock } from '../diagram-models/diagram-structure-block';
import { DiagramPrimitive } from '../diagram-models/diagram-primitive';
import { PlusMinusPrimitiveRenderer } from './plus-minus-primitive-renderer';
import { CaseStructureRenderer } from './case-structure-renderer';
import { FlatSequenceRenderer } from './flat-sequence-renderer';
import { ForLoopRenderer } from './for-loop-renderer';
import { DiagramObject } from '../diagram-models/diagram-object';

export class DiagramContentRenderer {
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

    let rendered: SvgElementNode | null;
    let objectClass: string;

    if (object instanceof DiagramStructureBlock) {
      const structure = object.subDiagram;
      if (structure instanceof DiagramForLoop) {
        rendered = ForLoopRenderer.render(object, structure, context);
      } else if (structure instanceof DiagramFlatSequence) {
        rendered = FlatSequenceRenderer.render(object, structure, context);
      } else if (structure instanceof DiagramCaseStructure) {
        rendered = CaseStructureRenderer.render(object, structure, context);
      } else {
        return svgElement('g', {
          class: 'diagram-source-element',
          'data-heap-tag': object.sourceNode.tagName,
          'data-unmodeled': 'true',
        });
      }
      objectClass = 'block';
    } else if (object instanceof DiagramPrimitive) {
      rendered =  PlusMinusPrimitiveRenderer.render(object);
      objectClass = 'block';
    } else if (object instanceof DiagramClusterConstant) {
      rendered = ClusterConstantRenderer.render(object);
      objectClass = 'cluster-constant';
    } else if (object instanceof DiagramScalarConstant) {
      rendered = ScalarConstantRenderer.render(object);
      objectClass = 'scalar-constant';
    } else if (object instanceof DiagramFrontPanelTerminal) {
      rendered = FrontPanelTerminalRenderer.render(object);
      objectClass = 'front-panel-terminal';
    } else if (object instanceof DiagramLabel) {
      rendered = LabelRenderer.render(object);
      objectClass = 'label';
    } else {
      return svgElement('g', {
        class: 'diagram-source-element',
        'data-heap-tag': object.sourceNode.tagName,
        'data-unmodeled': 'true',
      });
    }

    const resultElements = object.children.map((child) =>
      DiagramContentRenderer.renderObject(child, context),
    );

    if (rendered !== null) {
      resultElements.unshift(rendered);
    }

    return svgElement('g', { class: `diagram-element ${objectClass}` }, resultElements);
  }
}

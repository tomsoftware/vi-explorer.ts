import { BlockDiagramModel } from '../diagram-models/block-diagram-model';
import { BlockRenderer } from './block-renderer';
import { ClusterConstantRenderer } from './cluster-constant-renderer';
import { FrontPanelTerminalRenderer } from './front-panel-terminal-renderer';
import { LabelRenderer } from './label-renderer';
import { ScalarConstantRenderer } from './scalar-constant-renderer';
import { DiagramBlock } from '../diagram-models/diagram-block';
import { DiagramClusterConstant } from '../diagram-models/diagram-cluster-constant';
import { DiagramFrontPanelTerminal } from '../diagram-models/diagram-front-panel-terminal';
import { DiagramLabel } from '../diagram-models/diagram-label';
import { DiagramObject, DiagramObjectGroup } from '../diagram-models/diagram-object';
import { DiagramScalarConstant } from '../diagram-models/diagram-scalar-constant';
import { svgElement, type SvgElementNode } from './svg-node';
import type { SvgRenderContext } from './svg-render-context';
import { WireRenderer } from './wire-renderer';
import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';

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
    if (object instanceof DiagramObjectGroup) {
      const sourceClassName = HeapNodeBasicClass.getClassName(object.sourceNode);
      return svgElement('g', {
        class: 'diagram-source-element',
        'data-heap-tag': object.sourceNode.tagName,
        ...(sourceClassName == null
          ? {}
          : { 'data-heap-class': sourceClassName }),
        ...(object.children.length === 0 ? { 'data-unmodeled': 'true' } : {}),
      }, object.children.map((child) =>
        DiagramContentRenderer.renderObject(child, context),
      ));
    }

    let rendered: SvgElementNode;
    let objectClass: string;
    if (object instanceof DiagramBlock) {
      rendered = BlockRenderer.render(object, context);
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

    return svgElement('g', { class: `diagram-element ${objectClass}` }, [
      rendered,
      ...object.children.map((child) =>
        DiagramContentRenderer.renderObject(child, context),
      ),
    ]);
  }
}

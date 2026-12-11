import { BlockDiagramModel } from '../diagram-models/block-diagram-model';
import { BlockRenderer } from './block-renderer';
import { ClusterConstantRenderer } from './cluster-constant-renderer';
import { FrontPanelTerminalRenderer } from './front-panel-terminal-renderer';
import { LabelRenderer } from './label-renderer';
import { ScalarConstantRenderer } from './scalar-constant-renderer';
import { svgElement, type SvgElementNode } from './svg-node';
import type { SvgRenderContext } from './svg-render-context';
import { WireRenderer } from './wire-renderer';

export class DiagramContentRenderer {
  public static render(
    model: BlockDiagramModel,
    context: SvgRenderContext,
  ): SvgElementNode {
    return svgElement('g', { class: 'diagram-content' }, [
      WireRenderer.render(model.wires),
      svgElement('g', { class: 'blocks' }, model.blocks.map((block) =>
        BlockRenderer.render(block, model, context),
      )),
      svgElement('g', { class: 'cluster-constants' }, model.clusterConstants.map(
        ClusterConstantRenderer.render,
      )),
      svgElement('g', { class: 'scalar-constants' }, model.scalarConstants.map(
        ScalarConstantRenderer.render,
      )),
      svgElement('g', { class: 'front-panel-terminals' }, model.frontPanelTerminals.map(
        FrontPanelTerminalRenderer.render,
      )),
      svgElement('g', { class: 'labels' }, model.labels.map(LabelRenderer.render)),
    ]);
  }
}

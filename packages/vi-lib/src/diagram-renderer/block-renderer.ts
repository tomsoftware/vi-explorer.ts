import { DiagramBlock } from '../diagram-models/diagram-block';
import { DiagramCaseStructure } from '../diagram-models/diagram-case-structure';
import { DiagramFlatSequence } from '../diagram-models/diagram-flat-sequence';
import { DiagramForLoop } from '../diagram-models/diagram-for-loop';
import type { BlockDiagramModel } from '../diagram-models/block-diagram-model';
import { CaseStructureRenderer } from './case-structure-renderer';
import { FlatSequenceRenderer } from './flat-sequence-renderer';
import { ForLoopRenderer } from './for-loop-renderer';
import { PlusMinusPrimitiveRenderer } from './plus-minus-primitive-renderer';
import { svgElement, svgText, type SvgElementNode } from './svg-node';
import type { SvgRenderContext } from './svg-render-context';

export class BlockRenderer {
  public static render(
    block: DiagramBlock,
    model: BlockDiagramModel,
    context: SvgRenderContext,
  ): SvgElementNode {
    const structure = model.subDiagrams.find(({ ownerNode }) => ownerNode === block.node);
    if (structure instanceof DiagramForLoop) {
      return ForLoopRenderer.render(block, structure, context);
    }
    if (structure instanceof DiagramFlatSequence) {
      return FlatSequenceRenderer.render(block, structure, context);
    }
    if (structure instanceof DiagramCaseStructure) {
      return CaseStructureRenderer.render(block, structure, context);
    }

    const primitive = PlusMinusPrimitiveRenderer.render(block);
    if (primitive != null) {
      return primitive;
    }

    const { bounds, className, label } = block;
    const width = Math.max(1, bounds.right - bounds.left);
    const height = Math.max(1, bounds.bottom - bounds.top);
    return svgElement('g', { class: 'block-diagram-node' }, [
      svgElement('title', {}, [svgText(`${className}${label ? `: ${label}` : ''}`)]),
      svgElement('rect', {
        x: bounds.left,
        y: bounds.top,
        width,
        height,
        rx: 2,
        fill: '#fff',
        stroke: '#343a40',
        'stroke-width': 1.5,
      }),
      svgElement('text', {
        x: bounds.left + width / 2,
        y: bounds.top + height / 2,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        'font-family': 'Arial, sans-serif',
        'font-size': 12,
        fill: '#202124',
      }, [svgText(label || className)]),
    ]);
  }
}

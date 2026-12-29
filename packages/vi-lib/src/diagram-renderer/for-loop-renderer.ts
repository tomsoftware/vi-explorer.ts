import { DiagramObject } from '../diagram-models/diagram-object';
import { DiagramStructureBlock } from '../diagram-models/diagram-structure-block';
import { DiagramForLoop } from '../diagram-models/diagram-for-loop';
import { svgElement, type SvgElementNode } from './svg-node';
import { createStructureClipPath, structureBorder, structureTitle } from './structure-renderer-utils';
import type { SvgRenderContext } from './svg-render-context';

export class ForLoopRenderer {
  public static readonly objectClass = 'block';

  public static render(object: DiagramObject, context: SvgRenderContext): SvgElementNode {
    if (!(object instanceof DiagramStructureBlock)) {
      throw new Error('ForLoopRenderer requires a DiagramStructureBlock');
    }
    const block = object;
    const structure = block.subDiagram;
    if (!(structure instanceof DiagramForLoop)) {
      throw new Error('ForLoopRenderer requires a DiagramForLoop');
    }
    const { bounds } = block;
    const width = Math.max(1, bounds.right - bounds.left);
    const height = Math.max(1, bounds.bottom - bounds.top);
    const structureId = createStructureClipPath(bounds, width, height, context);
    const frame = structure.frames[0];
    const contents = frame == null
      ? []
      : [svgElement('g', {
        transform: `translate(${bounds.left} ${bounds.top})`,
      }, [context.renderDiagram(frame)])];

    return svgElement('g', { id: structureId, class: 'diagram-for-loop' }, [
      structureTitle(block),
      svgElement('rect', {
        x: bounds.left,
        y: bounds.top,
        width,
        height,
        rx: 2,
        fill: '#fff',
      }),
      svgElement('g', {
        class: 'diagram-for-loop-frame',
        'clip-path': `url(#${structureId}-clip)`,
      }, contents),
      structureBorder(block),
    ]);
  }
}

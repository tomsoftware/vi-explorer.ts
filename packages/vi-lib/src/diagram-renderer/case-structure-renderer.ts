import { DiagramObject } from '../diagram-models/diagram-object';
import { DiagramCaseStructure } from '../diagram-models/diagram-case-structure';
import { DiagramStructureBlock } from '../diagram-models/diagram-structure-block';
import { svgElement, svgText, type SvgElementNode } from './svg-node';
import { createStructureClipPath, structureBorder, structureTitle } from './structure-renderer-utils';
import type { SvgRenderContext } from './svg-render-context';

export class CaseStructureRenderer {
  public static readonly objectClass = 'block';

  public static render(object: DiagramObject, context: SvgRenderContext): SvgElementNode {
    if (!(object instanceof DiagramStructureBlock)) {
      throw new Error('CaseStructureRenderer requires a DiagramStructureBlock');
    }
    const block = object;
    const structure = block.subDiagram;
    if (!(structure instanceof DiagramCaseStructure)) {
      throw new Error('CaseStructureRenderer requires a DiagramCaseStructure');
    }
    const { bounds } = block;
    const width = Math.max(1, bounds.right - bounds.left);
    const height = Math.max(1, bounds.bottom - bounds.top);
    const headerHeight = Math.min(20, height);
    const selectorWidth = Math.max(1, Math.min(120, width - 8));
    const selectorX = bounds.left + (width - selectorWidth) / 2;
    const structureId = createStructureClipPath(bounds, width, height, context);
    const clipId = `${structureId}-clip`;

    for (let index = 1; index < structure.frames.length; index += 1) {
      context.switchStyles.push(
        `#${structureId}:has(> foreignObject .diagram-frame-select [value="${index}"]:checked) > .diagram-structure-frames > .diagram-structure-frame{display:none}`,
        `#${structureId}:has(> foreignObject .diagram-frame-select [value="${index}"]:checked) > .diagram-structure-frames > .diagram-structure-frame:nth-child(${index + 1}){display:inline}`,
      );
    }

    const options = structure.frames.map((_, index) =>
      svgElement('option', {
        value: index,
        ...(index === 0 ? { selected: 'selected' } : {}),
      }, [svgText(`Frame ${index + 1}`)]),
    );
    const frames = structure.frames.map((frame) =>
      svgElement('g', { class: 'diagram-structure-frame' }, [
        svgElement('g', {
          transform: `translate(${bounds.left} ${bounds.top})`,
        }, [context.renderDiagram(frame)]),
      ]),
    );

    return svgElement('g', { id: structureId, class: 'diagram-structure' }, [
      structureTitle(block),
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
      svgElement('g', {
        class: 'diagram-structure-frames',
        'clip-path': `url(#${clipId})`,
      }, frames),
      svgElement('foreignObject', {
        x: selectorX,
        y: bounds.top,
        width: selectorWidth,
        height: headerHeight,
      }, [
        svgElement('div', {
          xmlns: 'http://www.w3.org/1999/xhtml',
          class: 'diagram-frame-select-wrap',
        }, [
          svgElement('select', {
            class: 'diagram-frame-select',
            'aria-label': `${block.className} diagram frame`,
          }, options),
        ]),
      ]),
      structureBorder(block),
    ]);
  }
}

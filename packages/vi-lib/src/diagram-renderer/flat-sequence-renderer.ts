import { DiagramFlatSequence } from '../diagram-models/diagram-flat-sequence';
import { DiagramStructureBlock } from '../diagram-models/diagram-structure-block';
import { svgElement, type SvgElementNode, type SvgNode } from './svg-node';
import { createStructureClipPath, structureBorder, structureTitle } from './structure-renderer-utils';
import type { SvgRenderContext } from './svg-render-context';
import { DiagramObject } from '../diagram-models/diagram-object';

export class FlatSequenceRenderer {
  public static readonly objectClass = 'block';

  public static render(object: DiagramObject, context: SvgRenderContext): SvgElementNode {
    if (!(object instanceof DiagramStructureBlock)) {
      throw new Error('FlatSequenceRenderer requires a DiagramStructureBlock');
    }
    const block = object;
    const structure = block.subDiagram;
    if (!(structure instanceof DiagramFlatSequence)) {
      throw new Error('FlatSequenceRenderer requires a DiagramFlatSequence');
    }
    const { bounds } = block;
    const width = Math.max(1, bounds.right - bounds.left);
    const height = Math.max(1, bounds.bottom - bounds.top);
    const structureId = createStructureClipPath(bounds, width, height, context);
    const frames = structure.frames.map((frame, index) => {
      const offset = structure.frameOffsets[index] ?? { x: 0, y: 0 };
      return svgElement('g', {
        class: 'diagram-flat-sequence-frame',
        transform: `translate(${bounds.left + offset.x} ${bounds.top + offset.y})`,
      }, [context.renderDiagram(frame)]);
    });

    return svgElement('g', { id: structureId, class: 'diagram-flat-sequence' }, [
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
        class: 'diagram-flat-sequence-frames',
        'clip-path': `url(#${structureId}-clip)`,
      }, frames),
      ...this.renderDividers(structure.dividers, bounds, height),
      ...this.renderRails(bounds, width),
      structureBorder(block),
    ]);
  }

  private static renderDividers(
    offsets: number[],
    bounds: DiagramObject['bounds'],
    height: number,
  ): SvgElementNode[] {
    return offsets.map((offset) => svgElement('rect', {
      class: 'diagram-flat-sequence-divider',
      x: bounds.left + offset,
      y: bounds.top + 4,
      width: 5,
      height: Math.max(0, height - 8),
      fill: '#dedede',
      stroke: '#343a40',
      'stroke-width': 0.75,
    }));
  }

  private static renderRails(
    bounds: DiagramObject['bounds'],
    width: number,
  ): SvgNode[] {
    return [bounds.top + 4, bounds.bottom - 4].map((y) => {
      const holeCount = Math.max(1, Math.floor(width / 8));
      const holes = Array.from({ length: holeCount }, (_, index) => {
        const x = bounds.left + ((index + 0.5) * width) / holeCount;
        return svgElement('rect', {
          x: x - 2,
          y: y - 2,
          width: 4,
          height: 4,
          fill: '#fff',
          stroke: '#343a40',
          'stroke-width': 0.5,
        });
      });

      return svgElement('g', { class: 'diagram-flat-sequence-rail' }, [
        svgElement('rect', {
          x: bounds.left,
          y: y - 2.5,
          width,
          height: 5,
          fill: '#dedede',
          stroke: '#343a40',
          'stroke-width': 0.75,
        }),
        ...holes,
      ]);
    });
  }
}

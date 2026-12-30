import { DiagramClusterConstant } from '../diagram-models/diagram-cluster-constant';
import { DiagramObject } from '../diagram-models/diagram-object';
import { svgElement, svgText, type SvgElementNode } from './svg-node';
import type { SvgRenderContext } from './svg-render-context';

export class ClusterConstantRenderer {
  public static readonly objectClass = 'cluster-constant';

  public static render(object: DiagramObject, _context: SvgRenderContext): SvgElementNode {
    if (!(object instanceof DiagramClusterConstant)) {
      throw new Error('ClusterConstantRenderer requires a DiagramClusterConstant');
    }
    const constant = object;
    const { bounds, fields, collapsed } = constant;
    const width = bounds.right - bounds.left;
    const height = bounds.bottom - bounds.top;
    const fieldNodes = fields.map(({ bounds: fieldBounds, label }) => {
      const fieldWidth = fieldBounds.right - fieldBounds.left;
      const fieldHeight = fieldBounds.bottom - fieldBounds.top;
      const textNode = label.length > 0 && fieldWidth >= 16 && fieldHeight >= 12
        ? svgElement('text', {
          x: fieldBounds.left + 3,
          y: fieldBounds.top + 10,
          'font-family': 'Arial, sans-serif',
          'font-size': 9,
          fill: '#343a40',
        }, [svgText(label)])
        : null;
      return svgElement('g', { class: 'block-diagram-cluster-field' }, [
        svgElement('rect', {
          x: fieldBounds.left,
          y: fieldBounds.top,
          width: fieldWidth,
          height: fieldHeight,
          fill: '#fff',
          stroke: '#9c7a55',
          'stroke-width': 0.75,
        }),
        ...(textNode == null ? [] : [textNode]),
      ]);
    });

    const iconCell = Math.max(1, Math.min(8, Math.min(width, height) * 0.22));
    const iconGap = iconCell * 0.5;
    const iconX = bounds.left + width * 0.22;
    const iconY = bounds.top + height * 0.28;
    const fallbackIcon = fields.length === 0
      ? [svgElement('g', { class: 'block-diagram-cluster-icon' }, [
        svgElement('rect', {
          x: iconX,
          y: iconY,
          width: iconCell,
          height: iconCell,
          fill: '#e2c29e',
        }),
        svgElement('rect', {
          x: iconX + iconCell + iconGap,
          y: iconY,
          width: iconCell,
          height: iconCell,
          fill: '#d8a878',
        }),
        svgElement('rect', {
          x: iconX,
          y: iconY + iconCell + iconGap,
          width: iconCell,
          height: iconCell,
          fill: '#c8965a',
        }),
      ])]
      : [];

    return svgElement('g', {
      class: `block-diagram-cluster-constant${collapsed ? ' collapsed' : ''}`,
    }, [
      svgElement('title', {}, [svgText('Cluster constant')]),
      svgElement('rect', {
        x: bounds.left,
        y: bounds.top,
        width,
        height,
        rx: 2,
        fill: '#fffaf4',
        stroke: '#8a5a2b',
        'stroke-width': 1.5,
      }),
      ...fieldNodes,
      ...fallbackIcon,
    ]);
  }
}

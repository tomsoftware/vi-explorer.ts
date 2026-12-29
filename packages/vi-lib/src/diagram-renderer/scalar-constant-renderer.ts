import { DiagramScalarConstant } from '../diagram-models/diagram-scalar-constant';
import { DiagramObject } from '../diagram-models/diagram-object';
import { svgElement, svgText, type SvgElementNode } from './svg-node';
import type { SvgRenderContext } from './svg-render-context';

export class ScalarConstantRenderer {
  public static readonly objectClass = 'scalar-constant';

  public static render(object: DiagramObject, _context: SvgRenderContext): SvgElementNode {
    if (!(object instanceof DiagramScalarConstant)) {
      throw new Error('ScalarConstantRenderer requires a DiagramScalarConstant');
    }
    const constant = object;
    const { bounds, kind, valueText } = constant;
    const width = Math.max(1, bounds.right - bounds.left);
    const height = Math.max(1, bounds.bottom - bounds.top);
    const displayText = valueText ?? (kind === 'string' ? '""' : '?');
    const valueKind = kind === 'string' ? 'String' : 'Numeric';
    const title = valueText == null
      ? `${valueKind} constant (value unavailable)`
      : `${valueKind} constant: ${valueText}`;

    return svgElement('g', { class: `block-diagram-scalar-constant ${kind}` }, [
      svgElement('title', {}, [svgText(title)]),
      svgElement('rect', {
        x: bounds.left,
        y: bounds.top,
        width,
        height,
        rx: 2,
        fill: '#fff',
        stroke: '#525b63',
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
      }, [svgText(displayText)]),
    ]);
  }
}

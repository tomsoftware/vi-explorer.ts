import { DiagramLabel } from '../diagram-models/diagram-label';
import { DiagramObject } from '../diagram-models/diagram-object';
import { svgElement, svgText, type SvgElementNode } from './svg-node';
import type { SvgRenderContext } from './svg-render-context';

export class LabelRenderer {
  public static readonly objectClass = 'label';

  public static render(object: DiagramObject, _context: SvgRenderContext): SvgElementNode {
    if (!(object instanceof DiagramLabel)) {
      throw new Error('LabelRenderer requires a DiagramLabel');
    }
    const label = object;
    const lines = label.text.split(/\r\n|\r|\n/);
    const tspans = lines.map((line, index) =>
      svgElement('tspan', {
        x: label.bounds.left,
        ...(index === 0 ? {} : { dy: '1.2em' }),
      }, [svgText(line)]),
    );
    return svgElement('text', {
      class: 'block-diagram-label',
      x: label.bounds.left,
      y: label.bounds.top,
      'dominant-baseline': 'hanging',
      'font-family': 'Arial, sans-serif',
      'font-size': 14,
      fill: '#202124',
    }, tspans);
  }
}

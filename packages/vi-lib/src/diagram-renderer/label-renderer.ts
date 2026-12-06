import { DiagramLabel } from '../diagram-models/diagram-label';
import { svgElement, svgText, type SvgElementNode } from './svg-node';

export class LabelRenderer {
  public static render(label: DiagramLabel): SvgElementNode {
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

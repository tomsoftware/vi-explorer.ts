import { DiagramWire } from '../diagram-models/diagram-wire';
import { svgElement, type SvgElementNode } from './svg-node';

export class WireRenderer {
  public static render(wires: readonly DiagramWire[]): SvgElementNode {
    const paths = wires.flatMap(({ routes }) => routes.map((points) => {
      const path = points.map((point, index) =>
        `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`,
      ).join(' ');
      return svgElement('path', {
        d: path,
        fill: 'none',
        stroke: '#16823b',
        'stroke-width': 2,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      });
    }));

    return svgElement('g', { class: 'wires' }, paths);
  }
}

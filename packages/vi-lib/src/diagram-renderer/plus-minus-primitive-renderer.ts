import { DiagramBlock } from '../diagram-models/diagram-block';
import { svgElement, svgText, type SvgElementNode } from './svg-node';

const SYMBOL_BY_RESOURCE_ID = new Map<number, { name: string; symbol: string }>([
  [1050, { name: 'add', symbol: '+' }],
  [3915, { name: 'add', symbol: '+' }],
  [1051, { name: 'subtract', symbol: '-' }],
  [3916, { name: 'subtract', symbol: '-' }],
]);

export class PlusMinusPrimitiveRenderer {
  public static render(block: DiagramBlock): SvgElementNode | null {
    if (block.className !== 'prim' || block.primResId == null) {
      return null;
    }

    const primitive = SYMBOL_BY_RESOURCE_ID.get(block.primResId);
    if (primitive == null) {
      return null;
    }

    const { bounds } = block;
    const width = Math.max(1, bounds.right - bounds.left);
    const height = Math.max(1, bounds.bottom - bounds.top);
    return svgElement('g', {
      class: `block-diagram-node diagram-primitive diagram-primitive-${primitive.name}`,
    }, [
      svgElement('title', {}, [svgText(`${block.className}${block.label ? `: ${block.label}` : ''}`)]),
      svgElement('polygon', {
        points: `${bounds.left},${bounds.top} ${bounds.right},${bounds.top + height / 2} ${bounds.left},${bounds.bottom}`,
        fill: '#fff',
        stroke: '#343a40',
        'stroke-width': 1.2,
      }),
      svgElement('text', {
        x: bounds.left + width * 0.36,
        y: bounds.top + height / 2,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        'font-family': 'Arial, sans-serif',
        'font-size': 14,
        fill: '#202124',
      }, [svgText(primitive.symbol)]),
    ]);
  }
}

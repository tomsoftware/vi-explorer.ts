import { DiagramBlock } from '../diagram-models/diagram-block';
import { DiagramBounds } from '../diagram-models/diagram-object';
import { svgElement, svgText, type SvgElementNode } from './svg-node';
import type { SvgRenderContext } from './svg-render-context';

export function createStructureClipPath(
  bounds: DiagramBounds,
  width: number,
  height: number,
  context: SvgRenderContext,
): string {
  const structureId = `${context.idPrefix}-structure-${context.nextStructureId++}`;
  const clipId = `${structureId}-clip`;
  context.clipPaths.push(svgElement('clipPath', { id: clipId }, [
    svgElement('rect', {
      x: bounds.left + 1,
      y: bounds.top + 1,
      width: Math.max(0, width - 2),
      height: Math.max(0, height - 2),
    }),
  ]));
  return structureId;
}

export function structureTitle(block: DiagramBlock): SvgElementNode {
  return svgElement('title', {}, [
    svgText(`${block.className}${block.label ? `: ${block.label}` : ''}`),
  ]);
}

export function structureBorder(block: DiagramBlock): SvgElementNode {
  const { bounds } = block;
  return svgElement('rect', {
    x: bounds.left,
    y: bounds.top,
    width: Math.max(1, bounds.right - bounds.left),
    height: Math.max(1, bounds.bottom - bounds.top),
    rx: 2,
    fill: 'none',
    stroke: '#343a40',
    'stroke-width': 1.5,
    'pointer-events': 'none',
  });
}

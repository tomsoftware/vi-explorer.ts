import { BlockDiagramModel } from './diagram-models/block-diagram-model';
import type { HeapNode } from './heap-storage/heap-node';
import { ViBlockDiagram } from './vi-block-diagram';
import type { ViFile } from './vi-file';

/** Renders the high-level block-diagram model as SVG. */
export class BlockDiagramSvgRenderer {
  private static nextGridId = 0;

  public static render(vi: ViFile): string | null {
    const diagram = new ViBlockDiagram(vi);
    return BlockDiagramSvgRenderer.renderTree(diagram.tree);
  }

  /** Renders a parsed heap tree as an SVG block diagram. */
  public static renderTree(tree: HeapNode[]): string | null {
    const model = BlockDiagramModel.fromHeapTree(tree);
    if (model == null) {
      return null;
    }

    const { blocks, labels, wires, extent } = model;
    const width = Math.max(1, extent.right - extent.left);
    const height = Math.max(1, extent.bottom - extent.top);
    const padding = 12;
    const gridId = `block-diagram-grid-${BlockDiagramSvgRenderer.nextGridId++}`;

    const wireSvg = wires.flatMap(({ routes }) => routes.map((points) => {
      const path = points.map((point, index) =>
        `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`,
      ).join(' ');
      return `<path d="${path}" fill="none" stroke="#16823b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    })).join('');

    const blockSvg = blocks.map(({ className, bounds, label }) => {
      const boxWidth = Math.max(1, bounds.right - bounds.left);
      const boxHeight = Math.max(1, bounds.bottom - bounds.top);
      return `<g class="block-diagram-node"><title>${BlockDiagramSvgRenderer.escapeXml(`${className}${label ? `: ${label}` : ''}`)}</title><rect x="${bounds.left}" y="${bounds.top}" width="${boxWidth}" height="${boxHeight}" rx="2" fill="#fff" stroke="#343a40" stroke-width="1.5"/><text x="${bounds.left + boxWidth / 2}" y="${bounds.top + boxHeight / 2}" text-anchor="middle" dominant-baseline="central" font-family="Arial, sans-serif" font-size="12" fill="#202124">${BlockDiagramSvgRenderer.escapeXml(label || className)}</text></g>`;
    }).join('');

    const labelSvg = labels.map(({ bounds, text }) => {
      const labelLines = text.split(/\r\n|\r|\n/);
      const tspans = labelLines.map((line, index) =>
        `<tspan x="${bounds.left}"${index === 0 ? '' : ' dy="1.2em"'}>${BlockDiagramSvgRenderer.escapeXml(line)}</tspan>`,
      ).join('');
      return `<text class="block-diagram-label" x="${bounds.left}" y="${bounds.top}" dominant-baseline="hanging" font-family="Arial, sans-serif" font-size="14" fill="#202124">${tspans}</text>`;
    }).join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="LabVIEW block diagram" viewBox="${extent.left - padding} ${extent.top - padding} ${width + padding * 2} ${height + padding * 2}" width="100%" height="${Math.max(240, height + padding * 2)}"><defs><pattern id="${gridId}" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 H 0 V 20" fill="none" stroke="#dedede" stroke-width="1"/></pattern></defs><rect x="${extent.left - padding}" y="${extent.top - padding}" width="${width + padding * 2}" height="${height + padding * 2}" fill="#f7f7f7"/><rect x="${extent.left - padding}" y="${extent.top - padding}" width="${width + padding * 2}" height="${height + padding * 2}" fill="url(#${gridId})"/><g class="wires">${wireSvg}</g><g class="blocks">${blockSvg}</g><g class="labels">${labelSvg}</g></svg>`;
  }

  private static escapeXml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&apos;',
    })[character] ?? character);
  }
}

import { BlockDiagramModel } from './diagram-models/block-diagram-model';
import type { HeapNode } from './heap-storage/heap-node';
import { ViBlockDiagram } from './vi-block-diagram';
import type { ViFile } from './vi-file';
import type { DFDS } from './container/dfds';

/** Renders the high-level block-diagram model as SVG. */
export class BlockDiagramSvgRenderer {
  private static nextGridId = 0;

  public static render(vi: ViFile): string | null {
    const diagram = new ViBlockDiagram(vi);
    return BlockDiagramSvgRenderer.renderTree(diagram.tree, vi.getDFDS());
  }

  /** Renders a parsed heap tree as an SVG block diagram. */
  public static renderTree(tree: HeapNode[], dfds: DFDS | null = null): string | null {
    const model = BlockDiagramModel.fromHeapTree(tree, dfds);
    if (model == null) {
      return null;
    }

    const { blocks, clusterConstants, scalarConstants, frontPanelTerminals, labels, wires, extent } = model;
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

    const clusterConstantSvg = clusterConstants.map(({ bounds, fields, collapsed }) => {
      const clusterWidth = bounds.right - bounds.left;
      const clusterHeight = bounds.bottom - bounds.top;
      const fieldSvg = fields.map(({ bounds: fieldBounds, label }) => {
        const fieldWidth = fieldBounds.right - fieldBounds.left;
        const fieldHeight = fieldBounds.bottom - fieldBounds.top;
        const textSvg = label.length > 0 && fieldWidth >= 16 && fieldHeight >= 12
          ? `<text x="${fieldBounds.left + 3}" y="${fieldBounds.top + 10}" font-family="Arial, sans-serif" font-size="9" fill="#343a40">${BlockDiagramSvgRenderer.escapeXml(label)}</text>`
          : '';
        return `<g class="block-diagram-cluster-field"><rect x="${fieldBounds.left}" y="${fieldBounds.top}" width="${fieldWidth}" height="${fieldHeight}" fill="#fff" stroke="#9c7a55" stroke-width="0.75"/>${textSvg}</g>`;
      }).join('');
      const iconCell = Math.max(1, Math.min(8, Math.min(clusterWidth, clusterHeight) * 0.22));
      const iconGap = iconCell * 0.5;
      const iconX = bounds.left + clusterWidth * 0.22;
      const iconY = bounds.top + clusterHeight * 0.28;
      const fallbackSvg = fields.length === 0
        ? `<g class="block-diagram-cluster-icon"><rect x="${iconX}" y="${iconY}" width="${iconCell}" height="${iconCell}" fill="#e2c29e"/><rect x="${iconX + iconCell + iconGap}" y="${iconY}" width="${iconCell}" height="${iconCell}" fill="#d8a878"/><rect x="${iconX}" y="${iconY + iconCell + iconGap}" width="${iconCell}" height="${iconCell}" fill="#c8965a"/></g>`
        : '';
      return `<g class="block-diagram-cluster-constant${collapsed ? ' collapsed' : ''}"><title>Cluster constant</title><rect x="${bounds.left}" y="${bounds.top}" width="${clusterWidth}" height="${clusterHeight}" rx="2" fill="#fffaf4" stroke="#8a5a2b" stroke-width="1.5"/>${fieldSvg}${fallbackSvg}</g>`;
    }).join('');

    const scalarConstantSvg = scalarConstants.map(({ bounds, kind, valueText }) => {
      const width = Math.max(1, bounds.right - bounds.left);
      const height = Math.max(1, bounds.bottom - bounds.top);
      const displayText = valueText ?? (kind === 'string' ? '""' : '?');
      const title = valueText == null
        ? `${kind === 'string' ? 'String' : 'Numeric'} constant (value unavailable)`
        : `${kind === 'string' ? 'String' : 'Numeric'} constant: ${valueText}`;
      return `<g class="block-diagram-scalar-constant ${kind}"><title>${BlockDiagramSvgRenderer.escapeXml(title)}</title><rect x="${bounds.left}" y="${bounds.top}" width="${width}" height="${height}" rx="2" fill="#fff" stroke="#525b63" stroke-width="1.5"/><text x="${bounds.left + width / 2}" y="${bounds.top + height / 2}" text-anchor="middle" dominant-baseline="central" font-family="Arial, sans-serif" font-size="12" fill="#202124">${BlockDiagramSvgRenderer.escapeXml(displayText)}</text></g>`;
    }).join('');

    const frontPanelTerminalSvg = frontPanelTerminals.map((terminal) => {
      const { bounds, isIndicator, label, labelBounds } = terminal;
      const terminalWidth = bounds.right - bounds.left;
      const terminalHeight = bounds.bottom - bounds.top;
      const inset = Math.min(2, terminalWidth / 8, terminalHeight / 8);
      const centerY = (bounds.top + bounds.bottom) / 2;
      const triangleWidth = Math.min(3, terminalWidth / 5);
      const triangleHalfHeight = Math.min(4, terminalHeight / 3);
      const triangle = isIndicator
        ? `${bounds.left + inset},${centerY - triangleHalfHeight} ${bounds.left + inset},${centerY + triangleHalfHeight} ${bounds.left + inset + triangleWidth},${centerY}`
        : `${bounds.right - inset - triangleWidth},${centerY - triangleHalfHeight} ${bounds.right - inset - triangleWidth},${centerY + triangleHalfHeight} ${bounds.right - inset},${centerY}`;
      const terminalCenterX = (bounds.left + bounds.right) / 2;
      const labelCenterX = labelBounds == null
        ? terminalCenterX
        : (labelBounds.left + labelBounds.right) / 2;
      const labelX = labelBounds == null
        ? terminalCenterX
        : labelCenterX < terminalCenterX - 1
          ? labelBounds.right - 2
          : labelCenterX > terminalCenterX + 1
            ? labelBounds.left + 2
            : (labelBounds.left + labelBounds.right) / 2;
      const labelAnchor = labelBounds == null
        ? 'middle'
        : labelCenterX < terminalCenterX - 1
          ? 'end'
          : labelCenterX > terminalCenterX + 1
            ? 'start'
            : 'middle';
      const labelY = labelBounds == null
        ? bounds.top - 4
        : (labelBounds.top + labelBounds.bottom) / 2 + 4;
      const labelSvg = label.length > 0
        ? `<text class="block-diagram-terminal-label" x="${labelX}" y="${labelY}" text-anchor="${labelAnchor}" font-family="Arial, sans-serif" font-size="11" fill="#202124">${BlockDiagramSvgRenderer.escapeXml(label)}</text>`
        : '';
      return `<g class="block-diagram-front-panel-terminal ${isIndicator ? 'indicator' : 'control'}"><title>${BlockDiagramSvgRenderer.escapeXml(`${isIndicator ? 'Indicator' : 'Control'}${label ? `: ${label}` : ''}`)}</title><rect x="${bounds.left}" y="${bounds.top}" width="${terminalWidth}" height="${terminalHeight}" rx="1" fill="#eeeeee" stroke="#525b63" stroke-width="1.5"/><rect x="${bounds.left + inset}" y="${bounds.top + inset}" width="${Math.max(0, terminalWidth - inset * 2)}" height="${Math.max(0, terminalHeight - inset * 2)}" fill="none" stroke="#a0a6ab" stroke-width="0.75"/><polygon points="${triangle}" fill="#202124"/>${labelSvg}</g>`;
    }).join('');

    const labelSvg = labels.map(({ bounds, text }) => {
      const labelLines = text.split(/\r\n|\r|\n/);
      const tspans = labelLines.map((line, index) =>
        `<tspan x="${bounds.left}"${index === 0 ? '' : ' dy="1.2em"'}>${BlockDiagramSvgRenderer.escapeXml(line)}</tspan>`,
      ).join('');
      return `<text class="block-diagram-label" x="${bounds.left}" y="${bounds.top}" dominant-baseline="hanging" font-family="Arial, sans-serif" font-size="14" fill="#202124">${tspans}</text>`;
    }).join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="LabVIEW block diagram" viewBox="${extent.left - padding} ${extent.top - padding} ${width + padding * 2} ${height + padding * 2}" width="100%" height="${Math.max(240, height + padding * 2)}"><defs><pattern id="${gridId}" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 H 0 V 20" fill="none" stroke="#dedede" stroke-width="1"/></pattern></defs><rect x="${extent.left - padding}" y="${extent.top - padding}" width="${width + padding * 2}" height="${height + padding * 2}" fill="#f7f7f7"/><rect x="${extent.left - padding}" y="${extent.top - padding}" width="${width + padding * 2}" height="${height + padding * 2}" fill="url(#${gridId})"/><g class="wires">${wireSvg}</g><g class="blocks">${blockSvg}</g><g class="cluster-constants">${clusterConstantSvg}</g><g class="scalar-constants">${scalarConstantSvg}</g><g class="front-panel-terminals">${frontPanelTerminalSvg}</g><g class="labels">${labelSvg}</g></svg>`;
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

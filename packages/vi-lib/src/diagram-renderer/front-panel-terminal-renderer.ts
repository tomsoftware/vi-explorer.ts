import { DiagramFrontPanelTerminal } from '../diagram-models/diagram-front-panel-terminal';
import { DiagramObject } from '../diagram-models/diagram-object';
import { svgElement, svgText, type SvgElementNode } from './svg-node';
import type { SvgRenderContext } from './svg-render-context';

export class FrontPanelTerminalRenderer {
  public static readonly objectClass = 'front-panel-terminal';

  public static render(object: DiagramObject, _context: SvgRenderContext): SvgElementNode {
    if (!(object instanceof DiagramFrontPanelTerminal)) {
      throw new Error('FrontPanelTerminalRenderer requires a DiagramFrontPanelTerminal');
    }
    const terminal = object;
    const { bounds, isIndicator, label, labelBounds } = terminal;
    const width = bounds.right - bounds.left;
    const height = bounds.bottom - bounds.top;
    const inset = Math.min(2, width / 8, height / 8);
    const centerY = (bounds.top + bounds.bottom) / 2;
    const triangleWidth = Math.min(3, width / 5);
    const triangleHalfHeight = Math.min(4, height / 3);
    const trianglePoints = isIndicator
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
    const labelNode = label.length > 0
      ? [svgElement('text', {
        class: 'block-diagram-terminal-label',
        x: labelX,
        y: labelY,
        'text-anchor': labelAnchor,
        'font-family': 'Arial, sans-serif',
        'font-size': 11,
        fill: '#202124',
      }, [svgText(label)])]
      : [];

    return svgElement('g', {
      class: `block-diagram-front-panel-terminal ${isIndicator ? 'indicator' : 'control'}`,
    }, [
      svgElement('title', {}, [
        svgText(`${isIndicator ? 'Indicator' : 'Control'}${label ? `: ${label}` : ''}`),
      ]),
      svgElement('rect', {
        x: bounds.left,
        y: bounds.top,
        width,
        height,
        rx: 1,
        fill: '#eeeeee',
        stroke: '#525b63',
        'stroke-width': 1.5,
      }),
      svgElement('rect', {
        x: bounds.left + inset,
        y: bounds.top + inset,
        width: Math.max(0, width - inset * 2),
        height: Math.max(0, height - inset * 2),
        fill: 'none',
        stroke: '#a0a6ab',
        'stroke-width': 0.75,
      }),
      svgElement('polygon', { points: trianglePoints, fill: '#202124' }),
      ...labelNode,
    ]);
  }
}

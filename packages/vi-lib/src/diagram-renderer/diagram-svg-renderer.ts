import { BlockDiagramModel } from '../diagram-models/block-diagram-model';
import { DiagramContentRenderer } from './diagram-content-renderer';
import { SvgRenderContext } from './svg-render-context';
import { serializeSvg, svgElement, svgRaw } from './svg-node';

const BASE_STYLE = '.diagram-structure-frame{display:none}.diagram-structure-frame:first-child{display:inline}.diagram-frame-select-wrap{display:block;box-sizing:border-box;width:100%;height:100%;margin:0;padding:0;line-height:0}.diagram-frame-select{display:block;box-sizing:border-box;width:100%;height:100%;margin:0;font:10px Arial,sans-serif;color:#202124;background:#fff;border:1px solid #525b63;border-radius:2px}';

/** Converts a diagram-model tree to an SVG node tree and serializes it. */
export class DiagramSvgRenderer {
  private static nextGridId = 0;

  public static renderModel(model: BlockDiagramModel): string {
    const { extent } = model;
    const width = Math.max(1, extent.right - extent.left);
    const height = Math.max(1, extent.bottom - extent.top);
    const padding = 12;
    const gridId = `block-diagram-grid-${DiagramSvgRenderer.nextGridId++}`;
    const context = new SvgRenderContext(
      gridId,
      (diagram, renderContext) => DiagramContentRenderer.render(diagram, renderContext),
    );
    const contents = context.renderDiagram(model);
    const svg = svgElement('svg', {
      xmlns: 'http://www.w3.org/2000/svg',
      role: 'img',
      'aria-label': 'LabVIEW block diagram',
      viewBox: `${extent.left - padding} ${extent.top - padding} ${width + padding * 2} ${height + padding * 2}`,
      width: '100%',
      height: Math.max(240, height + padding * 2),
    }, [
      svgElement('defs', {}, [
        svgElement('pattern', {
          id: gridId,
          width: 20,
          height: 20,
          patternUnits: 'userSpaceOnUse',
        }, [
          svgElement('path', {
            d: 'M 20 0 H 0 V 20',
            fill: 'none',
            stroke: '#dedede',
            'stroke-width': 1,
          }),
        ]),
        ...context.clipPaths,
      ]),
      svgElement('style', {}, [
        svgRaw(`${BASE_STYLE}${context.switchStyles.join('')}`),
      ]),
      svgElement('rect', {
        x: extent.left - padding,
        y: extent.top - padding,
        width: width + padding * 2,
        height: height + padding * 2,
        fill: '#f7f7f7',
      }),
      svgElement('rect', {
        x: extent.left - padding,
        y: extent.top - padding,
        width: width + padding * 2,
        height: height + padding * 2,
        fill: `url(#${gridId})`,
      }),
      contents,
    ]);

    return serializeSvg(svg);
  }
}

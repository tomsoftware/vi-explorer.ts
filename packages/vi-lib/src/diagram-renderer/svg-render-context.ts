import type { BlockDiagramModel } from '../diagram-models/block-diagram-model';
import type { SvgElementNode } from './svg-node';

export type DiagramContentRenderer = (
  model: BlockDiagramModel,
  context: SvgRenderContext,
) => SvgElementNode;

export class SvgRenderContext {
  public readonly clipPaths: SvgElementNode[] = [];
  public readonly switchStyles: string[] = [];
  public nextStructureId = 0;

  public constructor(
    public readonly idPrefix: string,
    private readonly renderContents: DiagramContentRenderer,
  ) {}

  public renderDiagram(model: BlockDiagramModel): SvgElementNode {
    return this.renderContents(model, this);
  }
}

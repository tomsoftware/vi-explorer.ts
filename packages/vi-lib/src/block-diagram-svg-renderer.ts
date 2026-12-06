import { BlockDiagramModel } from './diagram-models/block-diagram-model';
import { DiagramSvgRenderer } from './diagram-renderer/diagram-svg-renderer';
import type { HeapNode } from './heap-storage/heap-node';
import { ViBlockDiagram } from './vi-block-diagram';
import type { DFDS } from './container/dfds';
import type { ViFile } from './vi-file';

/** Builds diagram models and delegates SVG generation to the renderer tree. */
export class BlockDiagramSvgRenderer {
  public static render(vi: ViFile): string | null {
    const diagram = new ViBlockDiagram(vi);
    return BlockDiagramSvgRenderer.renderTree(diagram.tree, vi.getDFDS());
  }

  /** Renders a parsed heap tree as an SVG block diagram. */
  public static renderTree(tree: HeapNode[], dfds: DFDS | null = null): string | null {
    const model = BlockDiagramModel.fromHeapTree(tree, dfds);
    return model == null ? null : BlockDiagramSvgRenderer.renderModel(model);
  }

  /** Renders one selected diagram level from a block-diagram model tree. */
  public static renderModel(model: BlockDiagramModel): string {
    return DiagramSvgRenderer.renderModel(model);
  }
}

import { HeapNode } from './heap-node';
import { HeapContentWrapper } from './heap-content-wrapper';
import { Logger } from '@tomsoftware/logger';
import { ViDataReader } from '../vi-data-reader';
import { HeapImporterContext } from './heap-importer-context';
import { Rectangle } from './rectangle';

/** Parses a rectangle */
export class HeapNodeRect extends HeapNode {
  private static readonly logging = new Logger('HeapNodeRect');
  public rect: Rectangle = Rectangle.zero();

  protected override getXmlText(): string {
    const r = this.rect;
    return `(${r.top}, ${r.left}, ${r.bottom}, ${r.right})`;
  }

  public override parseContent(
    content: HeapContentWrapper,
    data: ViDataReader,
    context: HeapImporterContext): void {

    if (context.isVersionC) {
      const reader = data;

      this.rect = Rectangle.fromWidthHeight(
        reader.readInt16('Rect.top'),
        reader.readInt16('Rect.left'),
        reader.readInt16('Rect.height'),
        reader.readInt16('Rect.width') 
      )
    }
    else {
      if (content.length !== 8) {
        HeapNodeRect.logging.error('Unable to parse Rect-Content - Size mismatch: ' + content.length + ' @ "' + this.tagName + '" pos: ' + content.objectHeaderOffset);
        return;
      }

      const reader = content.getReader();

      this.rect = Rectangle.fromBounds(
        reader.readInt16('Rect.top'),
        reader.readInt16('Rect.left'),
        reader.readInt16('Rect.bottom'),
        reader.readInt16('Rect.right') 
      )
    }

  }
}

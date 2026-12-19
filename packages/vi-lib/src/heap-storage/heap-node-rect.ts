import { HeapNode } from './heap-node';
import { HeapContentWrapper } from './heap-content-wrapper';
import { Logger } from '@tomsoftware/logger';
import { ViDataReader } from '../vi-data-reader';
import { HeapImporterContext } from './heap-importer-context';

/** Parses a rectangle */
export class HeapNodeRect extends HeapNode {
  private static readonly logging = new Logger('HeapNodeRect');
  public left = 0;
  public top = 0;
  public right = 0;
  public bottom = 0;

  protected override getXmlText(): string {
    return `(${this.top}, ${this.left}, ${this.bottom}, ${this.right})`;
  }

  public override parseContent(
    content: HeapContentWrapper,
    data: ViDataReader,
    context: HeapImporterContext): void {

    if (context.isVersionC) {
      const reader = data;

      const top = reader.readInt16('Rect.top');
      const left = reader.readInt16('Rect.left');

      this.top = top;
      this.left = left;
      this.bottom = reader.readInt16('Rect.bottom') + top;
      this.right = reader.readInt16('Rect.right') + left;

    }
    else {
      if (content.length !== 8) {
        HeapNodeRect.logging.error('Unable to parse Rect-Content - Size mismatch: ' + content.length + ' @ "' + this.tagName + '" pos: ' + content.objectHeaderOffset);
        return;
      }

      const reader = content.getReader();
      this.top = reader.readInt16('Rect.top');
      this.left = reader.readInt16('Rect.left');
      this.bottom = reader.readInt16('Rect.bottom');
      this.right = reader.readInt16('Rect.right');
    }
    

  }
}

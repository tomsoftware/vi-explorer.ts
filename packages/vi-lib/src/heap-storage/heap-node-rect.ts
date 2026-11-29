import { HeapNode } from './heap-node';
import { HeapContentWrapper } from './heap-content-wrapper';
import { Logger } from '@tomsoftware/logger';

/** Parses a rectangle */
export class HeapNodeRect extends HeapNode {
  private static readonly logging = new Logger('HeapNodeRect');
  public left = 0;
  public top = 0;
  public right = 0;
  public bottom = 0;

  public parseContent(content: HeapContentWrapper): void {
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

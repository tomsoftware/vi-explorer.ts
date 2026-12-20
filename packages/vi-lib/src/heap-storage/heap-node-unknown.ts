import { HeapNodeBasicClass } from './heap-node-basic-class';
import { HeapContentWrapper } from './heap-content-wrapper';
import { Logger } from '@tomsoftware/logger';

/** 
 * Fallback heap tags without a specialized value parser.
 * Do not use this class directly - create a specialized subclass instead. */
export class HeapNodeUnknown extends HeapNodeBasicClass {
  private static readonly logging = new Logger('HeapNodeUnknown');

  public override parseContent(content: HeapContentWrapper): void {
      HeapNodeUnknown.logging.warn(`Unknown heap tag ${this.tagId} (${this.tagName}) at offset ${this.offset} with content ${content.toString()}`);
  }
}

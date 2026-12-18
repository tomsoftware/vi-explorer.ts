import { HeapNode } from './heap-node';
import { HeapContentWrapper } from './heap-content-wrapper';

/** 
 * Fallback heap tags without a specialized value parser.
 * Do not use this class directly - create a specialized subclass instead. */
export class HeapNodeGeneric extends HeapNode {
  public override parseContent(_content: HeapContentWrapper): void {
  }
}

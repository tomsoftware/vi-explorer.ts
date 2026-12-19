import { HeapNodeBasicClass } from './heap-node-basic-class';
import { HeapContentWrapper } from './heap-content-wrapper';

/** 
 * Fallback heap tags without a specialized value parser.
 * Do not use this class directly - create a specialized subclass instead. */
export class HeapNodeUnknown extends HeapNodeBasicClass {
  public override parseContent(_content: HeapContentWrapper): void {
  }
}

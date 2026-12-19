import { HeapContentWrapper } from './heap-content-wrapper';
import { HeapNode } from './heap-node';

/** Container a basic node with no specific behavior. */
export class HeapNodeBasic extends HeapNode {
  public override parseContent(_content: HeapContentWrapper): void {
  }
}

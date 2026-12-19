import { SL_SYSTEM_ATTRIB_TAGS } from './heap-attribute';
import { HeapContentWrapper } from './heap-content-wrapper';
import { HeapNode } from './heap-node';

/** Basic container node whose elements count is stored in a heap attribute. */
export class HeapNodeBasicList extends HeapNode {

  /** Gets the number of elements in the list. */
  public get elements(): number | null {
    const attribute = this.attributes.find((item) =>
      item.attributeTypeId === SL_SYSTEM_ATTRIB_TAGS.SL__elements,
    );
    return attribute?.value ?? null;
  }

  public override parseContent(_content: HeapContentWrapper): void {
    // nothing to parse
  }
}

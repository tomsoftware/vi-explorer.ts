import { SL_SYSTEM_ATTRIB_TAGS } from './heap-attribute';
import { HeapNodeBasic } from './heap-node-basic';

/** Basic container node whose elements count is stored in a heap attribute. */
export class HeapNodeBasicList extends HeapNodeBasic {
  public get elements(): number | null {
    const attribute = this.attributes.find((item) =>
      item.attributeTypeId === SL_SYSTEM_ATTRIB_TAGS.SL__elements,
    );
    return attribute?.value ?? null;
  }
}

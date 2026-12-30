import { HeapNodeBasicClass } from '../heap-storage/heap-node-basic-class';
import { DiagramObject } from './diagram-object';

export class DiagramUnknown extends DiagramObject {
  static fromHeapNode(node: HeapNodeBasicClass): DiagramObject | null {
    return new DiagramUnknown(node);
  }
}

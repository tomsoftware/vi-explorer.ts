import { HeapContentWrapper } from './heap-content-wrapper';
import { HeapNode } from './heap-node';

/** Basic heap node with class-attribute support and no specific content behavior. */
export class HeapNodeBasicClass extends HeapNode {
  public static getClassName(node: HeapNode): string | null {
    const attribute = node.attributes.find((item) => item.isClass);
    return attribute?.className ?? null;
  }

  /** Gets the class name of this node. */
  public get className(): string | null {
    return HeapNodeBasicClass.getClassName(this);
  }

  protected override matchesName(name: string): boolean {
    return super.matchesName(name) || HeapNodeBasicClass.getClassName(this) === name;
  }

  public override parseContent(_content: HeapContentWrapper): void {
  }
}

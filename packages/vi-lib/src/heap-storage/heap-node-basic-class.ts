import { Logger } from '@tomsoftware/logger';
import { HeapContentWrapper } from './heap-content-wrapper';
import { HeapNode } from './heap-node';

/** Basic heap node with class-attribute support and no specific content behavior. */
export class HeapNodeBasicClass extends HeapNode {
  private static readonly loggingBaseClass = new Logger('HeapNodeBasicClass');

  private classNameCache: string | null = null;


  /** Gets the class name of this class node. */
  public get className(): string | null {
    if (this.classNameCache != null) {
      return this.classNameCache;
    }

    const attribute = this.attributes.find((item) => item.isClass);
    this.classNameCache = attribute?.className ?? null;
    return this.classNameCache;
  }

  /** Checks if this node has the given class name. */
  public matchesClassName(className: string): boolean {
    return this.className === className;
  }

  public static getClassName(node: HeapNode): string | null {
    return node instanceof HeapNodeBasicClass ? node.className : null;
  }

  public override parseContent(content: HeapContentWrapper): void {
    // No values to read here

    if (content.length > 0) {
      // check content for unexpected data
      HeapNodeBasicClass.loggingBaseClass.error(`Unexpected content for node <${this.tagName}>: ${content}`);
    }
  }
}

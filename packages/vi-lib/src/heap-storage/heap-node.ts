import { HeapNodeConstants } from "./heap-node-constants";
import { HeapContentWrapper } from "./heap-content-wrapper";
import { HeapAttribute, SL_SYSTEM_ATTRIB_TAGS } from "./heap-attribute";
import { ViDataReader } from "../vi-data-reader";
import { HeapImporterContext } from "./heap-importer-context";


export type HeapNodeValue = number | bigint | string | Uint8Array | boolean | number[] | null;

/** Base representation of a parsed heap tag and its relationships. */
export abstract class HeapNode {
  public readonly tagId: number;
  public readonly tagName: string;
  public readonly scopeInfo: number;
  //public readonly offset: number;
  public readonly attributes = new Array<HeapAttribute>();
  public readonly children: HeapNode[] = [];

  public constructor(tagId: number, scopeInfo: number, offset: number) {
    this.tagId = tagId;
    this.tagName = HeapNodeConstants.getFieldNameByTypeId(tagId);
    this.scopeInfo = scopeInfo;
    //this.offset = offset;
  }

  public abstract parseContent(content: HeapContentWrapper, data: ViDataReader, context: HeapImporterContext): void;

  /** Serializes this node and its descendants as LabVIEW-style heap XML. */
  public toXml(level = 0): string {
    const indent = '  '.repeat(level);
    const tagName = this.tagName;
    const attributes = this.attributes.map((attribute) => {
      const name = attribute.isClass ? 'class' : attribute.attributeTypeName;
      const validName = /^[A-Za-z_][\w.-]*$/.test(name) ? name : `attr_${name}`;
      const value = attribute.isClass ? attribute.className : String(attribute.value);
      return `${validName}="${HeapNode.escapeXml(value)}"`;
    });
    const xmlText = this.getXmlText();
    const children = this.children;

    const openingTag = `<${tagName}${attributes.length > 0 ? ` ${attributes.join(' ')}` : ''}`;
    if (children.length === 0) {
      return xmlText == null
        ? `${indent}${openingTag} />`
        : `${indent}${openingTag}>${HeapNode.escapeXml(xmlText)}</${tagName}>`;
    }

    const lines = [`${indent}${openingTag}>`];
    if (xmlText != null) {
      lines.push(`${'  '.repeat(level + 1)}${HeapNode.escapeXml(xmlText)}`);
    }
    for (const child of children) {
      lines.push(child.toXml(level + 1));
    }
    lines.push(`${indent}</${tagName}>`);
    return lines.join('\n');
  }

  protected getXmlText(): string | null {
    return null;
  }

  private matchesTagName(name: string): boolean {
    return this.tagName === name;
  }

  private static escapeXml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /** Finds a direct child with this tag name. */
  public findChildByTagName(tagName: string): HeapNode | null {
    return this.children.find((child) =>
      child.matchesTagName(tagName),
    ) ?? null;
  }

  /** Finds all direct children with this tag name. */
  public findChildrenByTagName(tagName: string): HeapNode[] {
    return this.children.filter((child) =>
      child.matchesTagName(tagName),
    );
  }

  /** Finds the first descendant that is an instance of the given heap-node class. */
  public findNodeType<T extends HeapNode>(nodeType: abstract new (...args: never[]) => T): T | null {
    for (const child of this.children) {
      if (child instanceof nodeType) {
        return child;
      }
      const nested = child.findNodeType(nodeType);
      if (nested != null) {
        return nested;
      }
    }
    return null;
  }

  /** Finds all descendants that are instances of the given heap-node class. */
  public findNodesType<T extends HeapNode>(nodeType: abstract new (...args: never[]) => T): T[] {
    const found: T[] = [];
    for (const child of this.children) {
      if (child instanceof nodeType) {
        found.push(child);
      }
      found.push(...child.findNodesType(nodeType));
    }
    return found;
  }

  /** Returns the UID of this node, if present. */
  public getUid(): number | null {
    const attribute = this.attributes.find((item) =>
        item.attributeTypeId === SL_SYSTEM_ATTRIB_TAGS.SL__uid,
    );
    return attribute?.value ?? null;
  }

  /** Parses attributes for version C VI files. */
  public parseAttributesC(container: ViDataReader, data: ViDataReader, importerContext: HeapImporterContext): void {
    const attributeCount = container.readVariableUInt124('heap.attributes.count');

    if (attributeCount > container.leftLength()) {
      throw new RangeError(`Heap attribute count ${attributeCount} exceeds remaining input at offset`);
    }

    for (let index = 0; index < attributeCount; index++) {
      let attributeId = container.readVariableInt124('heap.attribute.id') as SL_SYSTEM_ATTRIB_TAGS;
      let value: number;

      if (attributeId === SL_SYSTEM_ATTRIB_TAGS.SL__class) {
        // class-types are stored as values in container
        value = container.readVariableInt24('heap.attribute.value@class');
      }
      else if ((attributeId as number === -8)) {
        // type Id that just increments the value of the last ID
        value = importerContext.getNextUuid(0, this.scopeInfo);
        attributeId = SL_SYSTEM_ATTRIB_TAGS.SL__uid;
      } else  if ((attributeId === SL_SYSTEM_ATTRIB_TAGS.SL__uid)) {
        // uid values are stored as deltas in the data stream, not in the container
        const dataValue = data.readVariableInt24('data.attribute.value@uid')
        value = importerContext.getNextUuid(dataValue, this.scopeInfo);
      }
      else {
        // all other attribute values are stored in the data stream
        value = container.readVariableInt24('heap.attribute.value@other');
      }

      this.attributes.push(new HeapAttribute(attributeId, value));
    }
  }

  /** Parses attributes for version B VI files. */
  public parseAttributesB(container: ViDataReader): void {
    const attributeCount = container.readVariableUInt124('heap.attributes.count');
    if (attributeCount > container.leftLength()) {
      throw new RangeError(`Heap attribute count ${attributeCount} exceeds remaining input`);
    }

    for (let index = 0; index < attributeCount; index++) {
      let attributeId = container.readVariableInt124('heap.attribute.id') as SL_SYSTEM_ATTRIB_TAGS;
      const value = container.readVariableInt24('heap.attribute.value');

      this.attributes.push(new HeapAttribute(attributeId, value));
    }
  }

}

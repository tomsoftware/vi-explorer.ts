export type SvgAttribute = string | number;

export interface SvgTextNode {
  readonly type: 'text';
  readonly value: string;
}

export interface SvgRawNode {
  readonly type: 'raw';
  readonly value: string;
}

export interface SvgElementNode {
  readonly type: 'element';
  readonly name: string;
  readonly attributes: Readonly<Record<string, SvgAttribute>>;
  readonly children: readonly SvgNode[];
}

export type SvgNode = SvgTextNode | SvgRawNode | SvgElementNode;

export function svgText(value: string): SvgTextNode {
  return { type: 'text', value };
}

export function svgRaw(value: string): SvgRawNode {
  return { type: 'raw', value };
}

export function svgElement(
  name: string,
  attributes: Readonly<Record<string, SvgAttribute>> = {},
  children: readonly SvgNode[] = [],
): SvgElementNode {
  return { type: 'element', name, attributes, children };
}

export function serializeSvg(node: SvgNode): string {
  if (node.type === 'text') {
    return escapeXml(node.value);
  }
  if (node.type === 'raw') {
    return node.value;
  }

  const attributes = Object.entries(node.attributes)
    .map(([name, value]) => ` ${name}="${escapeXmlAttribute(String(value))}"`)
    .join('');
  const children = node.children.map(serializeSvg).join('');
  return `<${node.name}${attributes}>${children}</${node.name}>`;
}

function escapeXml(value: string): string {
  return value.replace(/[&<>]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
  })[character] ?? character);
}

function escapeXmlAttribute(value: string): string {
  return escapeXml(value)
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

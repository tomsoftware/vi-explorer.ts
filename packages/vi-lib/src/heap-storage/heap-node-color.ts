import { HeapContentWrapper } from './heap-content-wrapper';
import { HeapNode } from './heap-node';

/** Parses a LabVIEW color value stored as raw bytes. */
export class HeapNodeColor extends HeapNode {
  /** The raw color value as a byte array. */
  public value: number = 0;

  /** returns the alpha channel value or 0 if no value is set. */
  public get A(): number {
    return (this.value >> 24) & 0xFF;
  }

  /** returns the red channel value or 0 if no value is set. */
  public get R(): number {
    return (this.value >> 16) & 0xFF;
  }

  /** returns the green channel value or 0 if no value is set. */
  public get G(): number {
    return (this.value >> 8) & 0xFF;
  }

  /** returns the blue channel value or 0 if no value is set. */
  public get B(): number {
    return this.value & 0xFF;
  }

  protected override getXmlText(): string | null {
    return `#${this.toHexColor}`;
  }

  /** returns the hexadecimal color string or null if no value is set. */
  public get toHexColor(): string | null {

    return this.value
      .toString(16)
      .toUpperCase()
      .padStart(8, '0');
  }

  public override parseContent(content: HeapContentWrapper): void {
    this.value = content.getReader().readUInt32('heap-node-color.value');
  }
}

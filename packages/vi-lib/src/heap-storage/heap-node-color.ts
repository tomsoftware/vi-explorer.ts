import { HeapContentWrapper } from './heap-content-wrapper';
import { HeapNode } from './heap-node';

/** Parses a LabVIEW color value stored as raw bytes. */
export class HeapNodeColor extends HeapNode {
  /** The raw color value as a byte array. */
  public value: Uint8Array = new Uint8Array(0);

  /** returns the alpha channel value or 0 if no value is set. */
  public get A(): number {
    return this.value[0] ?? 0;
  }

  /** returns the red channel value or 0 if no value is set. */
  public get R(): number {
    return this.value[1] ?? 0;
  }

  /** returns the green channel value or 0 if no value is set. */
  public get G(): number {
    return this.value[2] ?? 0;
  }

  /** returns the blue channel value or 0 if no value is set. */
  public get B(): number {
    return this.value[3] ?? 0;
  }

  protected override getXmlText(): string | null {
    return this.toHexColor;
  }

  /** returns the hexadecimal color string or null if no value is set. */
  public get toHexColor(): string | null {
    if (this.value.length === 0) {
      return null;
    }

    return [this.A, this.R, this.G, this.B]
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }

  public override parseContent(content: HeapContentWrapper): void {
    this.value = content.getBytes('heap-node-color.value');
    if (this.value.length === 0) {
      return;
    }
    if (this.value.length !== 4) {
      throw new RangeError(`Expected 4 color bytes, received ${this.value.length}`);
    }
  }
}

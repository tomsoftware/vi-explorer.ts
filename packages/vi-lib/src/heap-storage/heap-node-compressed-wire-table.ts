import { HeapNode } from './heap-node';
import { HeapContentWrapper } from './heap-content-wrapper';

export type WirePoint = { x: number; y: number };

/** Retains and decodes a LabVIEW compressed wire table. */
export class HeapNodeCompressedWireTable extends HeapNode {
  public value: Uint8Array = new Uint8Array(0);

  public override parseContent(content: HeapContentWrapper): void {
    this.value = content.getBytes(this.tagName);
  }

  /** Decodes the saved route for a single sink, or returns null when unsupported. */
  public decode(source: WirePoint, sinks: WirePoint[]): WirePoint[][] | null {
    if (sinks.length !== 1 || this.value.length === 0) {
      return null;
    }

    const bytes = this.value;
    if (bytes.length < 2) {
      return null;
    }

    const vertexCount = bytes[0];
    const segmentCount = vertexCount - 1;
    const bendCount = vertexCount - 2;
    const directionVectors: Record<number, WirePoint> = {
      0x08: { x: 1, y: 0 },
      0x04: { x: 0, y: 1 },
      0x02: { x: -1, y: 0 },
      0x01: { x: 0, y: -1 },
    };
    const initial = directionVectors[bytes[1]];
    if (segmentCount < 1 || initial == null || bytes.length < 2 + bendCount) {
      return null;
    }
    if (bendCount === 0) {
      return [[source, sinks[0]]];
    }

    const signBytes = bytes.slice(2, 2 + bendCount);
    const lengths: number[] = [];
    for (let index = 2 + bendCount; index < bytes.length;) {
      if (bytes[index] === 0xff) {
        if (index + 2 >= bytes.length || bytes[index + 1] === 0xff) {
          return null;
        }
        lengths.push((bytes[index + 1] << 8) | bytes[index + 2]);
        index += 3;
      } else {
        lengths.push(bytes[index]);
        index++;
      }
    }
    if (lengths.length !== bendCount) {
      return null;
    }

    const end = sinks[0];
    const points = [source];
    let x = source.x;
    let y = source.y;
    const initialHorizontal = initial.x !== 0;
    for (let index = 0; index < bendCount; index++) {
      const horizontal = initialHorizontal === (index % 2 === 0);
      const sign = index === 0
        ? (horizontal ? initial.x : initial.y)
        : (signBytes[index - 1] === 0x01 ? -1 : 1);
      if (horizontal) {
        x += sign * lengths[index];
      } else {
        y += sign * lengths[index];
      }
      points.push({ x, y });
    }

    const last = points[points.length - 1];
    const finalHorizontal = initialHorizontal === ((segmentCount - 1) % 2 === 0);
    points[points.length - 1] = finalHorizontal
      ? { x: last.x, y: end.y }
      : { x: end.x, y: last.y };
    points.push(end);
    return [HeapNodeCompressedWireTable.removeDuplicatePoints(points)];
  }

  private static removeDuplicatePoints(points: WirePoint[]): WirePoint[] {
    return points.filter((point, index) =>
      index === 0 || point.x !== points[index - 1].x || point.y !== points[index - 1].y,
    );
  }
}

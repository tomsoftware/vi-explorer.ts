import { HeapNode } from './heap-node';
import { HeapContentWrapper } from './heap-content-wrapper';

export type WirePoint = { x: number; y: number };

interface WireJunction {
  position: WirePoint;
  direction: WirePoint;
  path: WirePoint[];
}

interface WireLeafCandidate {
  point: WirePoint;
  path: WirePoint[];
}

/** Retains and decodes a LabVIEW compressed wire table. */
export class HeapNodeCompressedWireTable extends HeapNode {
  public value: Uint8Array = new Uint8Array(0);

  public override parseContent(content: HeapContentWrapper): void {
    this.value = content.getBytes(this.tagName);
  }

  /** Decodes the saved routes to all sinks, or returns null when unsupported. */
  public decode(source: WirePoint, sinks: WirePoint[]): WirePoint[][] | null {
    if (sinks.length === 0 || this.value.length === 0) {
      return null;
    }

    const bytes = this.value;
    if (sinks.length === 1) {
      return HeapNodeCompressedWireTable.decodeChain(bytes, source, sinks[0]);
    }

    return HeapNodeCompressedWireTable.decodeTree(bytes, source, sinks);
  }

  private static decodeChain(
    bytes: Uint8Array,
    source: WirePoint,
    end: WirePoint,
  ): WirePoint[][] | null {
    if (bytes.length === 0) {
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
    if (segmentCount === 0) {
      return [[source, end]];
    }
    if (bytes.length < 2) {
      return null;
    }
    const initial = directionVectors[bytes[1]];
    if (segmentCount < 1 || initial == null || bytes.length < 2 + bendCount) {
      return null;
    }
    if (bendCount === 0) {
      return [[source, end]];
    }

    const signBytes = bytes.slice(2, 2 + bendCount);
    const lengths = HeapNodeCompressedWireTable.decodeLengths(
      bytes.slice(2 + bendCount),
      bendCount,
    );
    if (lengths == null) {
      return null;
    }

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

  private static decodeTree(
    bytes: Uint8Array,
    source: WirePoint,
    sinks: WirePoint[],
  ): WirePoint[][] | null {
    if (bytes.length < 4 || (bytes[1] !== 0x00 && bytes[1] !== 0x01)) {
      return null;
    }

    const tapped = bytes[1] === 0x01;
    const directionIndex = tapped ? 3 : 2;
    const tokenCount = bytes[0] - 2;
    const tokenStart = directionIndex + 1;
    const lengthStart = tokenStart + tokenCount;
    if (tokenCount < 1 || lengthStart > bytes.length) {
      return null;
    }

    const tokens = Array.from(bytes.slice(tokenStart, lengthStart));
    const lengths = HeapNodeCompressedWireTable.decodeLengths(
      bytes.slice(lengthStart),
      bytes[0] - 1,
    );
    if (lengths == null) {
      return null;
    }

    const leaves = HeapNodeCompressedWireTable.walkTree(
      tokens,
      lengths,
      bytes[directionIndex],
    );
    if (leaves == null) {
      return null;
    }

    const sourceRelativeSinks = sinks.map((sink) => ({
      x: sink.x - source.x,
      y: sink.y - source.y,
    }));
    const candidates: WireLeafCandidate[] = [];
    for (const path of leaves) {
      const lastIndex = path.length - 1;
      const firstIndex = tapped ? 1 : lastIndex;
      for (let index = firstIndex; index <= lastIndex; index++) {
        candidates.push({ point: path[index], path: path.slice(0, index + 1) });
      }
    }
    if (candidates.length < sinks.length) {
      return null;
    }

    if (!tapped) {
      if (candidates.length !== sinks.length) {
        return null;
      }
      const assignments = HeapNodeCompressedWireTable.minimumCostAssignment(
        sourceRelativeSinks.map((sink) => candidates.map(({ point }) =>
          Math.max(Math.abs(point.x - sink.x), Math.abs(point.y - sink.y)),
        )),
      );
      const routes = new Array<WirePoint[]>(sinks.length);
      for (let sinkIndex = 0; sinkIndex < sinks.length; sinkIndex++) {
        const candidate = candidates[assignments[sinkIndex]];
        const route = HeapNodeCompressedWireTable.finishLeaf(
          candidate.path,
          sourceRelativeSinks[sinkIndex],
          source,
          sinks[sinkIndex],
        );
        if (route == null) {
          return null;
        }
        routes[sinkIndex] = route;
      }
      return routes;
    }

    const used = new Set<number>();
    const routes: WirePoint[][] = [];
    for (let sinkIndex = 0; sinkIndex < sinks.length; sinkIndex++) {
      const sink = sourceRelativeSinks[sinkIndex];
      let bestIndex = -1;
      let bestDistance = 16;
      for (let candidateIndex = 0; candidateIndex < candidates.length; candidateIndex++) {
        if (used.has(candidateIndex)) {
          continue;
        }
        const { point } = candidates[candidateIndex];
        const distance = Math.max(
          Math.abs(point.x - sink.x),
          Math.abs(point.y - sink.y),
        );
        if (distance <= bestDistance) {
          bestDistance = distance;
          bestIndex = candidateIndex;
        }
      }
      if (bestIndex < 0) {
        return null;
      }
      const route = HeapNodeCompressedWireTable.finishLeaf(
        candidates[bestIndex].path,
        sink,
        source,
        sinks[sinkIndex],
      );
      if (route == null) {
        return null;
      }
      used.add(bestIndex);
      routes.push(route);
    }
    return routes;
  }

  private static decodeLengths(stream: Uint8Array, count: number): number[] | null {
    const lengths: number[] = [];
    for (let index = 0; index < stream.length && lengths.length < count;) {
      if (stream[index] === 0xff) {
        if (index + 2 >= stream.length || stream[index + 1] === 0xff) {
          return null;
        }
        lengths.push((stream[index + 1] << 8) | stream[index + 2]);
        index += 3;
      } else {
        lengths.push(stream[index]);
        index++;
      }
    }
    return lengths.length === count
      && stream.length === lengths.reduce((size, length) =>
        size + (length >= 0xff ? 3 : 1), 0)
      ? lengths
      : null;
  }

  private static walkTree(
    tokens: number[],
    lengths: number[],
    initialDirection: number,
  ): WirePoint[][] | null {
    const east = { x: 1, y: 0 };
    const south = { x: 0, y: 1 };
    const west = { x: -1, y: 0 };
    const north = { x: 0, y: -1 };
    const directionByCode: Record<number, WirePoint> = {
      0x08: east,
      0x04: south,
      0x02: west,
      0x01: north,
    };
    let sourceDirections: WirePoint[];
    const directDirection = directionByCode[initialDirection];
    if (directDirection != null) {
      sourceDirections = [directDirection];
    } else {
      const directions = [north, south, east, west]
        .filter((direction) => (initialDirection & this.directionCode(direction)) !== 0);
      if (directions.length < 2) {
        return null;
      }
      sourceDirections = directions;
    }

    const leaves: WirePoint[][] = [];
    const origin = { x: 0, y: 0 };
    const firstDirection = sourceDirections[0];
    let position = this.move(origin, firstDirection, lengths[0]);
    let direction = firstDirection;
    let path: WirePoint[] = [origin, position];
    const stack: WireJunction[] = sourceDirections.slice(1).reverse().map((branchDirection) => ({
      position: origin,
      direction: branchDirection,
      path: [origin],
    }));

    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      const length = lengths[index + 1];
      if (length == null) {
        return null;
      }
      if (token === 0x03) {
        leaves.push(path);
        const junction = stack.pop();
        if (junction == null) {
          return index === tokens.length - 1 ? leaves : null;
        }
        position = this.move(junction.position, junction.direction, length);
        direction = junction.direction;
        path = [...junction.path, position];
      } else if ((token & 0x04) !== 0) {
        const forks: Record<number, [WirePoint, WirePoint[]]> = {
          0x04: [north, [south, east]],
          0x05: [south, [east]],
          0x06: [north, [east]],
          0x07: [north, [south]],
        };
        const fork = forks[token];
        if (fork == null) {
          return null;
        }
        const immediate = this.remapDirection(fork[0], direction);
        const deferred = fork[1].map((item) => this.remapDirection(item, direction));
        for (const branchDirection of deferred.reverse()) {
          stack.push({
            position,
            direction: branchDirection,
            path: [...path],
          });
        }
        position = this.move(position, immediate, length);
        direction = immediate;
        path = [...path, position];
      } else if (token === 0x02) {
        position = this.move(position, direction, length);
        path = [...path, position];
      } else {
        direction = this.flipDirection(direction, (token & 0x01) === 0);
        position = this.move(position, direction, length);
        path = [...path, position];
      }
    }

    leaves.push(path);
    return leaves;
  }

  private static finishLeaf(
    path: WirePoint[],
    sinkRelative: WirePoint,
    source: WirePoint,
    sink: WirePoint,
  ): WirePoint[] | null {
    const points = this.dropCollinear(path);
    if (points.length >= 2) {
      const previous = points[points.length - 2];
      const last = points[points.length - 1];
      points[points.length - 2] = previous.x === last.x
        ? { x: sinkRelative.x, y: previous.y }
        : { x: previous.x, y: sinkRelative.y };
    }
    const bends = points.slice(1, -1);
    const relativeRoute = [{ x: 0, y: 0 }, ...bends, sinkRelative];
    for (let index = 1; index < relativeRoute.length; index++) {
      const previous = relativeRoute[index - 1];
      const current = relativeRoute[index];
      if (previous.x !== current.x && previous.y !== current.y) {
        return null;
      }
    }
    return [
      source,
      ...bends.map((point) => ({ x: source.x + point.x, y: source.y + point.y })),
      sink,
    ];
  }

  private static dropCollinear(points: WirePoint[]): WirePoint[] {
    if (points.length < 3) {
      return [...points];
    }
    const result = [points[0]];
    for (let index = 1; index < points.length - 1; index++) {
      const previous = result[result.length - 1];
      const current = points[index];
      const next = points[index + 1];
      if (
        (previous.x === current.x && current.x === next.x)
        || (previous.y === current.y && current.y === next.y)
      ) {
        continue;
      }
      result.push(current);
    }
    result.push(points[points.length - 1]);
    return result;
  }

  private static minimumCostAssignment(costs: number[][]): number[] {
    const size = costs.length;
    const rowPotential = new Array<number>(size + 1).fill(0);
    const columnPotential = new Array<number>(size + 1).fill(0);
    const rowForColumn = new Array<number>(size + 1).fill(0);
    const previousColumn = new Array<number>(size + 1).fill(0);

    for (let row = 1; row <= size; row++) {
      rowForColumn[0] = row;
      let currentColumn = 0;
      const minimum = new Array<number>(size + 1).fill(Number.POSITIVE_INFINITY);
      const used = new Array<boolean>(size + 1).fill(false);
      do {
        used[currentColumn] = true;
        const currentRow = rowForColumn[currentColumn];
        let delta = Number.POSITIVE_INFINITY;
        let nextColumn = 0;
        for (let column = 1; column <= size; column++) {
          if (used[column]) {
            continue;
          }
          const value = costs[currentRow - 1][column - 1]
            - rowPotential[currentRow]
            - columnPotential[column];
          if (value < minimum[column]) {
            minimum[column] = value;
            previousColumn[column] = currentColumn;
          }
          if (minimum[column] < delta) {
            delta = minimum[column];
            nextColumn = column;
          }
        }
        for (let column = 0; column <= size; column++) {
          if (used[column]) {
            rowPotential[rowForColumn[column]] += delta;
            columnPotential[column] -= delta;
          } else {
            minimum[column] -= delta;
          }
        }
        currentColumn = nextColumn;
      } while (rowForColumn[currentColumn] !== 0);

      do {
        const nextColumn = previousColumn[currentColumn];
        rowForColumn[currentColumn] = rowForColumn[nextColumn];
        currentColumn = nextColumn;
      } while (currentColumn !== 0);
    }

    const assignment = new Array<number>(size).fill(0);
    for (let column = 1; column <= size; column++) {
      if (rowForColumn[column] > 0) {
        assignment[rowForColumn[column] - 1] = column - 1;
      }
    }
    return assignment;
  }

  private static directionCode(direction: WirePoint): number {
    if (direction.x === 1) return 0x08;
    if (direction.y === 1) return 0x04;
    if (direction.x === -1) return 0x02;
    return 0x01;
  }

  private static move(position: WirePoint, direction: WirePoint, distance: number): WirePoint {
    return {
      x: position.x + direction.x * distance,
      y: position.y + direction.y * distance,
    };
  }

  private static remapDirection(direction: WirePoint, trunk: WirePoint): WirePoint {
    if (direction.x !== -trunk.x || direction.y !== -trunk.y) {
      return direction;
    }
    return trunk.x !== 0
      ? { x: 0, y: -1 }
      : { x: -1, y: 0 };
  }

  private static flipDirection(direction: WirePoint, positive: boolean): WirePoint {
    const sign = positive ? 1 : -1;
    return direction.x !== 0
      ? { x: 0, y: sign }
      : { x: sign, y: 0 };
  }

  private static removeDuplicatePoints(points: WirePoint[]): WirePoint[] {
    return points.filter((point, index) =>
      index === 0 || point.x !== points[index - 1].x || point.y !== points[index - 1].y,
    );
  }
}

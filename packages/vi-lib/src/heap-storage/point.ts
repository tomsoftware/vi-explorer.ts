/** A 2d-vector with x and y coordinates */
export class Point {
  public readonly x: number;
  public readonly y: number;

  public constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  /** Returns a new point with the difference of this and the other point */
  public static readonly zero: Point = new Point(0, 0);

  /** Returns a new point with the sum of this and the other point */
  public add(other: Point): Point {
    return new Point(this.x + other.x, this.y + other.y);
  }
}

import { Point } from "./point";

export class Rectangle {
  public constructor(
    public readonly left: number,
    public readonly top: number,
    public readonly right: number,
    public readonly bottom: number,
  ) {}

  public get width(): number {
    return this.right - this.left;
  }

  public get height(): number {
    return this.bottom - this.top;
  }

  public get center(): Point {
    return new Point(this.left + this.width / 2, this.top + this.height / 2);
  }
  
  /** Returns the top-left point of the rectangle. */
  public get topLeft(): Point {
    return new Point(this.left, this.top);
  }

  /** Returns a rectangle from the given top, left, height, and width. */
  public static fromWidthHeight(top: number, left: number, height: number, width: number): Rectangle {
    return new Rectangle(left, top, left + width, top + height);
  }

  /** Returns a rectangle from the given bounds. */
  public static fromBounds(top: number, left: number, bottom: number, right: number): Rectangle {
    return new Rectangle(left, top, right, bottom);
  }

  /** Returns a null rectangle with all coordinates set to 0. */
  public static readonly zero: Rectangle = new Rectangle(0, 0, 0, 0);
 
  /** Translates the rectangle by the given point. */
  public translate(point: Point): Rectangle {
    return new Rectangle(
      this.left + point.x,
      this.top + point.y,
      this.right + point.x,
      this.bottom + point.y
    );
  }

  /** Returns a rectangle moved by the given amount on each axis. */
  public translateBy(x: number, y: number): Rectangle {
    return this.translate(new Point(x, y));
  }

  /** Returns a new rectangle that is the union of this rectangle and another rectangle. */
  public union(other: Rectangle): Rectangle {
    return new Rectangle(
      Math.min(this.left, other.left),
      Math.min(this.top, other.top),
      Math.max(this.right, other.right),
      Math.max(this.bottom, other.bottom)
    );
  }
}

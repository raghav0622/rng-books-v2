/** Let go below this part of its height, a drawer closes. */
const FAR = 0.3;
/** So does a quick flick down (px in a millisecond). */
const FAST = 0.5;

/** A finger that pulls a drawer down. */
export class Pull {
  private way = 0;
  private speed = 0;
  private lastY: number;
  /** Not known until the first move: a finger going up or sideways scrolls or picks instead. */
  private ours: boolean | null = null;

  constructor(
    private readonly x: number,
    private readonly y: number,
    private lastTime: number,
    private readonly height: number
  ) {
    this.lastY = y;
  }

  /** How far down the drawer goes with the finger; null when this is no pull. */
  move(x: number, y: number, time: number) {
    this.ours ??= y > this.y && y - this.y >= Math.abs(x - this.x);
    if (!this.ours) return null;
    this.speed = (y - this.lastY) / Math.max(1, time - this.lastTime);
    this.lastY = y;
    this.lastTime = time;
    return (this.way = Math.max(0, y - this.y));
  }

  /** Whether letting go now closes the drawer. */
  closes() {
    if (!this.ours || this.speed < -0.1) return false;
    return this.way > this.height * FAR || (this.way > 0 && this.speed > FAST);
  }
}

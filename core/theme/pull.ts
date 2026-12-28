/** Let go below this part of its height, a drawer closes. */
const FAR = 0.3;
/** So does a quick flick down (px in a millisecond). */
const FAST = 0.5;
/** A tap moves a little too: up to here nothing is known (px). */
const SLACK = 5;

/** A finger that pulls a drawer down. */
export class Pull {
  private way = 0;
  private speed = 0;
  private lastY: number;
  /** Not known at first: a finger going up or sideways scrolls or picks instead. */
  private ours: boolean | null = null;

  constructor(
    private readonly x: number,
    private readonly y: number,
    private lastTime: number,
    private readonly height: number,
    /** Something was typed in it: it gives way a little and is not let go. */
    readonly held = false
  ) {
    this.lastY = y;
  }

  /** How far down the drawer goes with the finger; null when this is no pull, undefined while that is not known yet. */
  move(x: number, y: number, time: number) {
    const [across, down] = [Math.abs(x - this.x), y - this.y];
    if (this.ours === null && Math.max(across, Math.abs(down)) < SLACK) return undefined;
    this.ours ??= down > 0 && down >= across;
    if (!this.ours) return null;
    this.speed = (y - this.lastY) / Math.max(1, time - this.lastTime);
    this.lastY = y;
    this.lastTime = time;
    this.way = Math.max(0, down);
    return this.held ? this.way / 4 : this.way;
  }

  /** Whether letting go now closes the drawer. */
  closes() {
    if (!this.ours || this.speed < -0.1) return false;
    return this.way > this.height * FAR || (this.way > 0 && this.speed > FAST);
  }
}

type Part = Pick<Element, "scrollTop" | "scrollLeft"> & { parentElement: Part | null };

/** Whether something between the finger and the drawer was scrolled: the finger brings that back first, and only then the drawer goes with it. */
export function scrollsFirst(from: Part, drawer: Part, aside: boolean) {
  for (let part: Part | null = from; part; part = part === drawer ? null : part.parentElement) {
    if ((aside ? part.scrollLeft : part.scrollTop) > 0) return true;
  }
  return false;
}

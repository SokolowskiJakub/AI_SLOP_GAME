export interface Point { x: number; y: number }
/** Somebody to aim at: the middle of the body and its size. */
export interface Mark extends Point { radius: number }

/** How far from the pointed direction, in radians, somebody can stand and still be aimed at. */
const BEND = {
  /** There are eight directions on the arrow keys, so everybody has to fit in one of them. */
  arrows: 0.4,
  /** A stick points anywhere, so it only gets a little help. */
  stick: 0.16,
  /** Nothing is pointed: whoever is roughly in front of the hero. */
  walk: 0.7,
};
/** How far the hero aims when nobody is there. */
export const FAR = 90;
/** Seconds: the aim stays that long after the keys are let go, and a diagonal waits that long before it becomes one of its halves. */
const KEEP = 0.18, CORNER = 0.07;

const unit = ({ x, y }: Point): Point => { const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; };

/** Aiming without a mouse: turns a direction into a place, the way a cursor would give it. */
export class Aiming {
  private look: Point = { x: 1, y: 0 };
  private bend = BEND.walk;
  private keep = 0;
  private corner = 0;
  /** Whether the player points somewhere at this moment. */
  pointed = false;

  /**
   * want: the direction of the arrow keys or of the stick, null when they are let go; walk: where the hero goes, who then looks that way.
   * exact: the direction comes from a stick.
   */
  turn(dt: number, want: Point | null, walk: Point | null, exact = false): void {
    this.keep -= dt;
    if (want) {
      // Nobody lets go of two keys at once, and an arrow is loosed exactly then
      const halved = !exact && this.pointed && this.look.x !== 0 && this.look.y !== 0 && (!want.x || !want.y) && want.x * this.look.x + want.y * this.look.y > 0;
      this.corner = halved ? this.corner + dt : 0;
      if (this.corner <= CORNER && halved) return;
      this.look = unit(want);
      this.bend = exact ? BEND.stick : BEND.arrows;
      this.keep = KEEP;
    } else if (this.keep <= 0) {
      if (walk) this.look = unit(walk);
      this.bend = BEND.walk;
    }
    this.pointed = want !== null;
  }

  /** The place in the pointed direction: the closest of those who can be seen, or a spot some way ahead. */
  at(from: Point, marks: readonly Mark[], seen: (mark: Mark) => boolean): Point {
    let best: Mark | null = null, least = Infinity;
    for (const mark of marks) {
      const dx = mark.x - from.x, dy = mark.y - from.y, d = Math.hypot(dx, dy) || 0.01;
      const off = Math.max(0, Math.acos(Math.max(-1, Math.min(1, (dx * this.look.x + dy * this.look.y) / d))) - Math.atan2(mark.radius, d));
      if (off > this.bend) continue;
      const cost = d * (1 + off * 2);
      if (cost < least && seen(mark)) { best = mark; least = cost; }
    }
    return best ? { x: best.x, y: best.y } : this.ahead(from);
  }

  /** A spot in the pointed direction, whoever stands there. */
  ahead(from: Point, far = FAR): Point {
    return { x: from.x + this.look.x * far, y: from.y + this.look.y * far };
  }
}

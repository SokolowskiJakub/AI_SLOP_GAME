export const TILE = 16;
export const COLS = 30;
export const ROWS = 15;
export const ROOM_W = COLS * TILE;
export const ROOM_H = ROWS * TILE;

/** Floor range. Rows 0-1 are the north wall (top and face), 14 is the south wall. */
export const FLOOR = { c0: 1, c1: 28, r0: 2, r1: 13 };

export type Dir = 'n' | 'e' | 's' | 'w';
export const DIRS: Record<Dir, { dx: number; dy: number; opposite: Dir }> = {
  n: { dx: 0, dy: -1, opposite: 's' },
  e: { dx: 1, dy: 0, opposite: 'w' },
  s: { dx: 0, dy: 1, opposite: 'n' },
  w: { dx: -1, dy: 0, opposite: 'e' },
};

/** Tiles taken by doors, as [column, row]. */
export const DOOR_TILES: Record<Dir, [number, number][]> = {
  n: [[14, 0], [15, 0], [14, 1], [15, 1]],
  s: [[14, 14], [15, 14]],
  w: [[0, 7], [0, 8]],
  e: [[29, 7], [29, 8]],
};

/** Where the player stands (feet point) after entering through a given door. */
export const ENTRY: Record<Dir, { x: number; y: number }> = {
  n: { x: 240, y: 46 },
  s: { x: 240, y: 216 },
  w: { x: 26, y: 132 },
  e: { x: 454, y: 132 },
};

export class Grid {
  readonly solid = new Uint8Array(COLS * ROWS);
  /** Pits are solid for walkers only: shots and spirits fly over them. */
  readonly pits = new Uint8Array(COLS * ROWS);

  constructor(obstacles: readonly [number, number][] = []) {
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        if (c < FLOOR.c0 || c > FLOOR.c1 || r < FLOOR.r0 || r > FLOOR.r1) this.set(c, r, true);
    for (const [c, r] of obstacles) this.set(c, r, true);
  }

  set(c: number, r: number, v: boolean): void {
    this.solid[r * COLS + c] = v ? 1 : 0;
  }

  dig(c: number, r: number): void {
    this.set(c, r, true);
    this.pits[r * COLS + c] = 1;
  }

  setDoor(dir: Dir, open: boolean): void {
    for (const [c, r] of DOOR_TILES[dir]) this.set(c, r, !open);
  }

  isSolid(c: number, r: number): boolean {
    return c < 0 || r < 0 || c >= COLS || r >= ROWS || this.solid[r * COLS + c] === 1;
  }

  solidAt(x: number, y: number): boolean {
    return this.isSolid(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  /** Whether a shot stops at this point. */
  stopsShot(x: number, y: number): boolean {
    const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
    return this.isSolid(c, r) && !this.pits[r * COLS + c];
  }

  /** Whether a box around a point (width 2*hw, height 2*hh) touches a wall. overPits: ignores pits. */
  boxHits(x: number, y: number, hw: number, hh: number, overPits = false): boolean {
    const e = 0.001;
    const c0 = Math.floor((x - hw) / TILE), c1 = Math.floor((x + hw - e) / TILE);
    const r0 = Math.floor((y - hh) / TILE), r1 = Math.floor((y + hh - e) / TILE);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (this.isSolid(c, r) && !(overPits && this.pits[r * COLS + c])) return true;
    return false;
  }

  /** Movement that slides along walls. Changes the body position and tells whether it hit something. overPits: for those who fly. */
  move(body: { x: number; y: number }, dx: number, dy: number, hw: number, hh: number, overPits = false): boolean {
    if (this.boxHits(body.x, body.y, hw, hh, overPits)) this.free(body, hw, hh);
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 3));
    const sx = dx / steps, sy = dy / steps;
    let hit = false;
    for (let i = 0; i < steps; i++) {
      if (sx !== 0) {
        if (this.boxHits(body.x + sx, body.y, hw, hh, overPits)) hit = true;
        else body.x += sx;
      }
      if (sy !== 0) {
        if (this.boxHits(body.x, body.y + sy, hw, hh, overPits)) hit = true;
        else body.y += sy;
      }
    }
    return hit;
  }

  /** Pushes a body stuck in a wall to the nearest free spot. Without it the body would be stuck forever. */
  free(body: { x: number; y: number }, hw: number, hh: number): boolean {
    for (let d = 0.5; d <= TILE; d += 0.5)
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8, x = body.x + Math.cos(a) * d, y = body.y + Math.sin(a) * d;
        if (this.boxHits(x, y, hw, hh)) continue;
        body.x = x;
        body.y = y;
        return true;
      }
    return false;
  }

  /** Whether one can walk straight between two points with room for the body width, or shoot when pits do not matter. */
  lineClear(x0: number, y0: number, x1: number, y1: number, half = 5, overPits = false): boolean {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.ceil(d / 4));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (this.boxHits(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, half, half * 0.7, overPits)) return false;
    }
    return true;
  }
}

/** Distance map to a target (BFS). Enemies walk down it, avoiding obstacles. */
export class FlowField {
  readonly dist = new Int16Array(COLS * ROWS);
  private queue = new Int16Array(COLS * ROWS);

  build(grid: Grid, x: number, y: number): void {
    this.dist.fill(-1);
    const start = Math.floor(y / TILE) * COLS + Math.floor(x / TILE);
    if (start < 0 || start >= this.dist.length) return;
    let head = 0, tail = 0;
    this.dist[start] = 0;
    this.queue[tail++] = start;
    while (head < tail) {
      const i = this.queue[head++];
      const c = i % COLS, r = (i / COLS) | 0;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (grid.isSolid(c + dc, r + dr)) continue;
        const j = (r + dr) * COLS + c + dc;
        if (this.dist[j] !== -1) continue;
        this.dist[j] = this.dist[i] + 1;
        this.queue[tail++] = j;
      }
    }
  }

  at(c: number, r: number): number {
    return c < 0 || r < 0 || c >= COLS || r >= ROWS ? -1 : this.dist[r * COLS + c];
  }

  /** Centre of the neighbouring tile closest to the target, without cutting corners. */
  next(x: number, y: number): { x: number; y: number } | null {
    const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
    let best = this.at(c, r);
    if (best < 0) best = 9999;
    let out: { x: number; y: number } | null = null;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (!dc && !dr) continue;
        const d = this.at(c + dc, r + dr);
        if (d < 0 || d >= best) continue;
        if (dc && dr && (this.at(c + dc, r) < 0 || this.at(c, r + dr) < 0)) continue;
        best = d;
        out = { x: (c + dc + 0.5) * TILE, y: (r + dr + 0.5) * TILE };
      }
    return out;
  }
}

/** Walking angle to the target: straight when the way is clear, otherwise along the distance map. */
export function heading(grid: Grid, flow: FlowField, x: number, y: number, tx: number, ty: number, half: number): number {
  const n = grid.lineClear(x, y, tx, ty, half) ? null : flow.next(x, y);
  return n ? Math.atan2(n.y - y, n.x - x) : Math.atan2(ty - y, tx - x);
}

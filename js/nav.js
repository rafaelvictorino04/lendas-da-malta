// Grelha de navegação + A* para contornar as paredes da selva

class MinHeap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v;
    let i = k.length; k.push(key); v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p]; v[i] = v[p]; i = p;
    }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v;
    const top = v[0];
    const lk = k.pop(), lv = v.pop();
    if (k.length > 0) {
      let i = 0; const n = k.length;
      while (true) {
        let l = 2 * i + 1, r = l + 1, m = i;
        let mk = lk;
        if (l < n && k[l] < mk) { m = l; mk = k[l]; }
        if (r < n && k[r] < mk) { m = r; mk = k[r]; }
        if (m === i) break;
        k[i] = k[m]; v[i] = v[m]; i = m;
      }
      k[i] = lk; v[i] = lv;
    }
    return top;
  }
}

export class NavGrid {
  constructor(size, cell, walls, margin) {
    this.size = size;
    this.cell = cell;
    this.n = Math.ceil(size / cell);
    this.walls = walls;
    const n = this.n;
    this.blocked = new Uint8Array(n * n);
    for (let gy = 0; gy < n; gy++) {
      for (let gx = 0; gx < n; gx++) {
        const x = (gx + 0.5) * cell, y = (gy + 0.5) * cell;
        let b = x < 70 || y < 70 || x > size - 70 || y > size - 70;
        if (!b) {
          for (const w of walls) {
            const dx = x - w.x, dy = y - w.y, rr = w.r + margin;
            if (dx * dx + dy * dy < rr * rr) { b = true; break; }
          }
        }
        this.blocked[gy * n + gx] = b ? 1 : 0;
      }
    }
    this.g = new Float32Array(n * n);
    this.came = new Int32Array(n * n);
    this.seen = new Uint32Array(n * n);
    this.closed = new Uint32Array(n * n);
    this.gen = 1;
  }

  cellOf(x, y) {
    const n = this.n;
    const gx = Math.max(0, Math.min(n - 1, Math.floor(x / this.cell)));
    const gy = Math.max(0, Math.min(n - 1, Math.floor(y / this.cell)));
    return gy * n + gx;
  }

  blockedAt(x, y) { return this.blocked[this.cellOf(x, y)] === 1; }

  los(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0;
    const d = Math.hypot(dx, dy);
    const steps = Math.ceil(d / (this.cell * 0.5));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.blockedAt(x0 + dx * t, y0 + dy * t)) return false;
    }
    return true;
  }

  nearestFree(x, y) {
    if (!this.blockedAt(x, y)) return { x, y };
    for (let rad = this.cell; rad < 800; rad += this.cell * 0.5) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad;
        if (!this.blockedAt(px, py)) return { x: px, y: py };
      }
    }
    return { x, y };
  }

  findPath(sx, sy, tx, ty) {
    const goal = this.nearestFree(tx, ty);
    tx = goal.x; ty = goal.y;
    if (this.los(sx, sy, tx, ty)) return [{ x: tx, y: ty }];
    const n = this.n, cell = this.cell;
    let start = this.cellOf(sx, sy);
    if (this.blocked[start]) { const f = this.nearestFree(sx, sy); start = this.cellOf(f.x, f.y); }
    const end = this.cellOf(tx, ty);
    const gen = ++this.gen;
    const g = this.g, came = this.came, seen = this.seen, closed = this.closed, blocked = this.blocked;
    const ex = end % n, ey = (end / n) | 0;
    const h = (i) => {
      const x = i % n, y = (i / n) | 0;
      const dx = Math.abs(x - ex), dy = Math.abs(y - ey);
      return (dx + dy) + (1.4142 - 2) * Math.min(dx, dy);
    };
    const heap = new MinHeap();
    g[start] = 0; seen[start] = gen; came[start] = -1;
    heap.push(h(start), start);
    let found = false, iter = 0;
    const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
    while (heap.size > 0 && iter++ < 12000) {
      const cur = heap.pop();
      if (closed[cur] === gen) continue;
      closed[cur] = gen;
      if (cur === end) { found = true; break; }
      const cx = cur % n, cy = (cur / n) | 0;
      for (const [ddx, ddy, cost] of DIRS) {
        const nx = cx + ddx, ny = cy + ddy;
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
        const ni = ny * n + nx;
        if (blocked[ni]) continue;
        if (ddx !== 0 && ddy !== 0 && (blocked[cy * n + nx] || blocked[ny * n + cx])) continue;
        const ng = g[cur] + cost;
        if (seen[ni] !== gen || ng < g[ni]) {
          seen[ni] = gen; g[ni] = ng; came[ni] = cur;
          heap.push(ng + h(ni), ni);
        }
      }
    }
    if (!found) return [{ x: tx, y: ty }];
    const raw = [];
    let c = end;
    while (c !== -1 && c !== start) {
      raw.push({ x: (c % n + 0.5) * cell, y: (((c / n) | 0) + 0.5) * cell });
      c = came[c];
    }
    raw.reverse();
    raw[raw.length - 1] = { x: tx, y: ty };
    // suavização por linha de visão
    const out = [];
    let ax = sx, ay = sy, i = 0;
    while (i < raw.length) {
      let j = raw.length - 1;
      while (j > i && !this.los(ax, ay, raw[j].x, raw[j].y)) j--;
      out.push(raw[j]);
      ax = raw[j].x; ay = raw[j].y; i = j + 1;
    }
    return out;
  }
}

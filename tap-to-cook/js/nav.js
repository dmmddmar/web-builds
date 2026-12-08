export class NavGrid {
  constructor(x0, z0, x1, z1, cell) {
    this.x0 = x0; this.z0 = z0; this.cell = cell;
    this.w = Math.ceil((x1 - x0) / cell);
    this.h = Math.ceil((z1 - z0) / cell);
    this.blocked = new Uint8Array(this.w * this.h);
  }

  clear() { this.blocked.fill(0); }

  ci(x) { return Math.floor((x - this.x0) / this.cell); }
  cj(z) { return Math.floor((z - this.z0) / this.cell); }
  cx(i) { return this.x0 + (i + 0.5) * this.cell; }
  cz(j) { return this.z0 + (j + 0.5) * this.cell; }
  inside(i, j) { return i >= 0 && j >= 0 && i < this.w && j < this.h; }

  blockRect(xa, za, xb, zb) {
    const i0 = Math.max(0, this.ci(Math.min(xa, xb))), i1 = Math.min(this.w - 1, this.ci(Math.max(xa, xb)));
    const j0 = Math.max(0, this.cj(Math.min(za, zb))), j1 = Math.min(this.h - 1, this.cj(Math.max(za, zb)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.blocked[j * this.w + i] = 1;
  }

  blockCircle(x, z, r) {
    const i0 = Math.max(0, this.ci(x - r)), i1 = Math.min(this.w - 1, this.ci(x + r));
    const j0 = Math.max(0, this.cj(z - r)), j1 = Math.min(this.h - 1, this.cj(z + r));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (Math.hypot(this.cx(i) - x, this.cz(j) - z) <= r) this.blocked[j * this.w + i] = 1;
    }
  }

  freeCell(i, j) { return this.inside(i, j) && !this.blocked[j * this.w + i]; }
  isFree(x, z) { return this.freeCell(this.ci(x), this.cj(z)); }

  nearestFree(x, z) {
    const i = this.ci(x), j = this.cj(z);
    if (this.freeCell(i, j)) return { x, z };
    for (let r = 1; r < 40; r++) {
      let best = null, bd = 1e9;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r || !this.freeCell(i + di, j + dj)) continue;
        const d = Math.hypot(this.cx(i + di) - x, this.cz(j + dj) - z);
        if (d < bd) { bd = d; best = { x: this.cx(i + di), z: this.cz(j + dj) }; }
      }
      if (best) return best;
    }
    return { x, z };
  }

  lineFree(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / (this.cell * 0.2)));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      if (!this.isFree(ax + (bx - ax) * t, az + (bz - az) * t)) return false;
    }
    return true;
  }

  path(ax, az, bx, bz) {
    const s = this.nearestFree(ax, az), e = this.nearestFree(bx, bz);
    const lead = (s.x !== ax || s.z !== az) ? [s] : [];
    if (this.lineFree(s.x, s.z, e.x, e.z)) return [...lead, e];
    const W = this.w, N = W * this.h;
    const si = this.ci(s.x), sj = this.cj(s.z), ei = this.ci(e.x), ej = this.cj(e.z);
    const start = sj * W + si, goal = ej * W + ei;
    const g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const heap = [], push = (k, f) => { heap.push([f, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    const hfn = k => { const i = k % W, j = (k / W) | 0; const dx = Math.abs(i - ei), dz = Math.abs(j - ej); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    g[start] = 0; push(start, hfn(start));
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    let found = false;
    while (heap.length) {
      const [, k] = pop();
      if (closed[k]) continue;
      closed[k] = 1;
      if (k === goal) { found = true; break; }
      const i = k % W, j = (k / W) | 0;
      for (const [di, dj, c] of dirs) {
        const ni = i + di, nj = j + dj;
        if (!this.freeCell(ni, nj)) continue;
        if (di && dj && (!this.freeCell(i + di, j) || !this.freeCell(i, j + dj))) continue;
        const nk = nj * W + ni, ng = g[k] + c;
        if (ng < g[nk]) { g[nk] = ng; from[nk] = k; push(nk, ng + hfn(nk)); }
      }
    }
    if (!found) return [...lead, e];
    const cells = [];
    for (let k = goal; k !== -1; k = from[k]) cells.push({ x: this.cx(k % W), z: this.cz((k / W) | 0) });
    cells.reverse();
    cells[0] = s; cells[cells.length - 1] = e;
    const out = [];
    let a = 0;
    while (a < cells.length - 1) {
      let b = cells.length - 1;
      while (b > a + 1 && !this.lineFree(cells[a].x, cells[a].z, cells[b].x, cells[b].z)) b--;
      out.push(cells[b]);
      a = b;
    }
    return [...lead, ...out];
  }
}

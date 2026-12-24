/* Live 2D wave equation behind the hero and contact sections.

   Each grid cell holds a pressure value u. Every step:
     u_next = u + k * (u - u_prev) + c² * (left + right + up + down - 4u)
   which is the finite-difference form of  d²u/dt² = c² * laplacian(u),
   with k slightly under 1 so the waves lose a little energy.
   Walls are rigid: a neighbour inside a wall counts as equal to the cell itself,
   so sound reflects off it and bends around its edge.
   The picture is the slope of u, lit from the top left. */
{
  const C2 = 0.25;              // (wave speed)² in cells per step, stable below 0.5
  const PERIOD = 46;            // steps per cycle, so one wavelength is about 23 cells
  const RATE = 120;             // steps per second
  const PAD = 34;               // hidden border that absorbs outgoing waves
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  // Lightest stop keeps white text above 4.5:1 wherever the waves go.
  const lo = hex('#0a1479'), mid = hex('#1a2bd2'), hi = hex('#4560f5');
  const LUT = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const [r, g, b] = i < 128 ? mix(lo, mid, i / 128) : mix(mid, hi, (i - 128) / 127);
    LUT[i] = 255 << 24 | b << 16 | g << 8 | r;
  }

  class WaveField {
    constructor(host) {
      this.host = host;
      this.canvas = host.querySelector('canvas');
      this.ctx = this.canvas.getContext('2d', { alpha: false });
      this.dot = host.querySelector('[data-source]');
      this.copy = host.querySelector('[data-copy]');
      this.gain = +(host.dataset.gain || 1);
      this.visible = false;
      this.paused = still;
      this.phase = 0;
      this.build();
      this.bind();
    }

    build() {
      const box = this.host.getBoundingClientRect();
      let cell = box.width < 700 ? 2.2 : 3;
      cell = Math.max(cell, Math.sqrt(box.width * box.height / 230000));
      const W = this.W = Math.ceil(box.width / cell) + PAD * 2;
      const H = this.H = Math.ceil(box.height / cell) + PAD * 2;
      this.cell = cell;
      this.size = [box.width, box.height];
      this.u = new Float32Array(W * H);
      this.p = new Float32Array(W * H);
      this.k = new Float32Array(W * H);
      this.canvas.width = W; this.canvas.height = H;
      Object.assign(this.canvas.style, { left: -PAD * cell + 'px', top: -PAD * cell + 'px', width: W * cell + 'px', height: H * cell + 'px' });
      this.img = this.ctx.createImageData(W, H);
      this.px = new Uint32Array(this.img.data.buffer);

      const edge = (i, n) => Math.max(0, 1 - Math.min(i, n - 1 - i) / PAD);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const e = Math.max(edge(i, W), edge(j, H));
        this.k[j * W + i] = 0.9985 - 0.16 * e * e;
      }

      const solid = new Uint8Array(W * H);
      for (const el of this.host.querySelectorAll('[data-wall]')) {
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        // Walls that touch the section's edge carry on through the hidden border.
        const x0 = r.left - box.left < 2 ? 0 : (r.left - box.left) / cell + PAD, x1 = box.right - r.right < 2 ? W : (r.right - box.left) / cell + PAD;
        const y0 = r.top - box.top < 2 ? 0 : (r.top - box.top) / cell + PAD, y1 = box.bottom - r.bottom < 2 ? H : (r.bottom - box.top) / cell + PAD;
        for (let j = Math.round(y0); j < Math.min(H, Math.round(y1)); j++) for (let i = Math.round(x0); i < Math.min(W, Math.round(x1)); i++) solid[j * W + i] = 1;
      }
      this.wall = []; this.near = [];
      for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
        const n = j * W + i;
        if (solid[n]) { this.wall.push(n); continue; }
        const c = solid[n - 1] + solid[n + 1] + solid[n - W] + solid[n + W];
        if (c) this.near.push(n, c);
      }

      const cs = getComputedStyle(this.host);
      this.home = [parseFloat(cs.getPropertyValue('--sx')) / 100, parseFloat(cs.getPropertyValue('--sy')) / 100];
      this.pos = [...this.home]; this.goal = [...this.home];
      const warm = Math.min(1400, Math.round(Math.hypot(W, H) * 1.7));
      for (let i = 0; i < warm; i++) this.step();
      this.draw();
    }

    step() {
      const { W, H, u, p, k, wall, near } = this;
      for (let j = 1; j < H - 1; j++) {
        for (let n = j * W + 1, end = n + W - 2; n < end; n++) {
          const c = u[n];
          p[n] = c + k[n] * (c - p[n]) + C2 * (u[n - 1] + u[n + 1] + u[n - W] + u[n + W] - 4 * c);
        }
      }
      for (let i = 0; i < near.length; i += 2) p[near[i]] += C2 * near[i + 1] * u[near[i]];

      for (let a = 0; a < 2; a++) this.pos[a] += (this.goal[a] - this.pos[a]) * 0.035;
      const x = this.pos[0] * this.size[0] / this.cell + PAD, y = this.pos[1] * this.size[1] / this.cell + PAD;
      const drive = 0.055 * Math.sin(this.phase += 2 * Math.PI / PERIOD);
      const cx = Math.round(x), cy = Math.round(y);
      for (let j = Math.max(1, cy - 6); j <= Math.min(H - 2, cy + 6); j++) for (let i = Math.max(1, cx - 6); i <= Math.min(W - 2, cx + 6); i++) {
        p[j * W + i] += drive * Math.exp(-((i - x) ** 2 + (j - y) ** 2) / 8);
      }
      for (let i = 0; i < wall.length; i++) p[wall[i]] = 0;
      this.u = p; this.p = u;
    }

    draw() {
      const { W, H, u, px } = this, g = 9 * this.gain;
      for (let j = 1; j < H - 1; j++) {
        for (let n = j * W + 1, end = n + W - 2; n < end; n++) {
          const s = g * (0.75 * (u[n + 1] - u[n - 1]) + (u[n + W] - u[n - W]));
          px[n] = LUT[128 + 127 * s / (1 + (s < 0 ? -s : s)) | 0];
        }
      }
      this.ctx.putImageData(this.img, 0, 0);
      if (this.dot) this.dot.style.transform = `translate(${this.pos[0] * this.size[0]}px,${this.pos[1] * this.size[1]}px)`;
    }

    frame = now => {
      if (!this.visible || this.paused) { this.raf = 0; return; }
      const dt = Math.min(0.034, (now - (this.last || now)) / 1000);
      this.last = now;
      this.owed = Math.min(5, (this.owed || 0) + dt * RATE);
      const moved = this.owed >= 1;
      while (this.owed >= 1) { this.step(); this.owed--; }
      if (moved) this.draw();
      this.raf = requestAnimationFrame(this.frame);
    };

    run() { if (!this.raf && this.visible && !this.paused) { this.last = 0; this.raf = requestAnimationFrame(this.frame); } }

    bind() {
      new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.run(); }).observe(this.host);

      let timer;
      new ResizeObserver(() => {
        const b = this.host.getBoundingClientRect();
        if (Math.abs(b.width - this.size[0]) < 2 && Math.abs(b.height - this.size[1]) < 90) return;
        clearTimeout(timer); timer = setTimeout(() => this.build(), 160);
      }).observe(this.host);

      const aim = e => {
        if (this.copy?.contains(e.target) || e.target.closest('a,button')) return;
        const b = this.host.getBoundingClientRect();
        this.goal = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height];
      };
      this.host.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') aim(e); });
      this.host.addEventListener('pointerdown', aim);
      this.host.addEventListener('pointerleave', () => { this.goal = [...this.home]; });

      const btn = this.host.querySelector('[data-pause]');
      if (!btn) return;
      if (still) { btn.remove(); return; }
      btn.addEventListener('click', () => {
        this.paused = !this.paused;
        btn.textContent = this.paused ? 'Play' : 'Pause';
        this.run();
      });
    }
  }

  // Build each field just before it scrolls into view.
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); new WaveField(e.target); }
  }, { rootMargin: '300px' });
  document.querySelectorAll('[data-wave]').forEach(el => io.observe(el));
}

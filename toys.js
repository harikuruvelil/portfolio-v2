/* Six small interactive figures, one per project band. Each builds itself inside <div data-toy="name">.
   They only animate while on screen, and hold still under reduced motion until touched. */
{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#17110c', TAN = '#deb27a';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const at = (svg, e) => { const m = svg.getScreenCTM(); return [(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d]; };
  const say = (el, t) => { if (el.textContent !== t) el.textContent = t; };

  const whileSeen = (el, step) => {
    let id = 0, last = 0;
    const f = t => { const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t; step(dt); id = requestAnimationFrame(f); };
    new IntersectionObserver(([e]) => { cancelAnimationFrame(id); if (e.isIntersecting) { last = performance.now(); id = requestAnimationFrame(f); } }).observe(el);
  };
  const drag = (handle, svg, move, end) => {
    let on = false;
    handle.addEventListener('pointerdown', e => { on = true; handle.setPointerCapture(e.pointerId); move(at(svg, e), true); });
    handle.addEventListener('pointermove', e => { if (on) move(at(svg, e), false); });
    const stop = () => { if (on) { on = false; end && end(); } };
    handle.addEventListener('pointerup', stop); handle.addEventListener('pointercancel', stop);
  };
  const arrows = (el, fn) => el.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { e.preventDefault(); fn(...d); }
  });

  const TOYS = {
    /* 1. Barrier diffraction, Kurze-Anderson formula. 40 units = 1 metre. */
    wall(root) {
      const S = [62, 196], E = [180, 104], HZ = [125, 250, 500, 1000, 2000, 4000];
      root.innerHTML = `<svg viewBox="0 0 360 408" role="group" aria-label="Room seen from above: a speaker, a wall, and a listener you can move">
        <path data-shade fill="#000" opacity=".28"/>
        <path data-path fill="none" stroke="${TAN}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
        <rect x="174" y="104" width="12" height="186" fill="currentColor"/>
        <g transform="translate(${S})" fill="currentColor"><rect x="-24" y="-19" width="26" height="38"/><path d="M4-11L17-21V21L4 11Z"/></g>
        <g data-head tabindex="0" role="button" aria-label="Listener. Drag, or use the arrow keys" style="touch-action:none;cursor:grab"><circle r="34" fill="transparent"/><circle r="25" fill="${TAN}"/><path d="M-12 5V-1a12 12 0 0 1 24 0V5" fill="none" stroke="${INK}" stroke-width="4"/><rect x="-16" y="1" width="8" height="13" rx="2" fill="${INK}"/><rect x="8" y="1" width="8" height="13" rx="2" fill="${INK}"/></g>
        <g data-bars fill="currentColor" font-size="13" text-anchor="middle">${HZ.map((h, i) => `<rect x="${i * 61 + 3}" y="312" width="49" height="72" opacity=".18"/><rect data-b x="${i * 61 + 3}" width="49" fill="${TAN}"/><text x="${i * 61 + 27.5}" y="402">${h < 1000 ? h : h / 1000 + 'k'}${i ? '' : ' Hz'}</text>`).join('')}</g>
      </svg><div class="ctl"><button type="button" data-play aria-pressed="false">Play sound</button><p data-say aria-live="polite"></p></div>`;
      const svg = root.querySelector('svg'), head = root.querySelector('[data-head]'), bars = [...root.querySelectorAll('[data-b]')], note = root.querySelector('[data-say]');
      const path = root.querySelector('[data-path]'), shade = root.querySelector('[data-shade]'), btn = root.querySelector('[data-play]');
      const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / 40;
      const slope = (S[1] - E[1]) / (E[0] - S[0]), ex = E[0] + E[1] / slope;
      shade.setAttribute('d', `M${E}L${Math.min(ex, 360)} ${ex > 360 ? E[1] - slope * (360 - E[0]) : 0}${ex < 360 ? 'L360 0' : ''}V290H180Z`);
      let L = [282, 214], audio = null;
      const loss = f => {
        const hidden = L[0] > E[0] && L[1] > E[1] - slope * (L[0] - E[0]);
        const N = 2 * (dist(S, E) + dist(E, L) - dist(S, L)) * f / 343 * (hidden ? 1 : -1), q = Math.sqrt(2 * Math.PI * Math.abs(N));
        if (L[0] <= E[0] || N < -0.19) return 0;
        return q < 1e-3 ? 5 : clamp(5 + 20 * Math.log10(q / (N > 0 ? Math.tanh(q) : Math.tan(q))), 0, 24);
      };
      const draw = () => {
        const hidden = L[0] > E[0] && L[1] > E[1] - slope * (L[0] - E[0]);
        head.setAttribute('transform', `translate(${L})`);
        path.setAttribute('d', hidden ? `M${S[0] + 20} ${S[1] - 6}L${E[0]} ${E[1] - 6}L${L}` : `M${S[0] + 20} ${S[1]}L${L}`);
        const a = HZ.map(loss);
        bars.forEach((b, i) => { const h = 72 * (1 - a[i] / 26); b.setAttribute('y', 384 - h); b.setAttribute('height', h); });
        say(note, hidden ? `Behind the wall, 125 Hz drops ${a[0].toFixed(0)} dB but 4 kHz drops ${a[5].toFixed(0)} dB. Bass bends around the edge.` : 'Clear line to the speaker. Drag the listener behind the wall.');
        if (audio) audio.set(a);
      };
      const place = (x, y) => {
        const was = L[0]; x = clamp(x, 26, 334); y = clamp(y, 26, 264);
        if (y > 78 && x > 146 && x < 214) x = was > 180 ? 214 : 146;
        if (Math.hypot(x - S[0], y - S[1]) < 56) return;
        L = [x, y]; draw();
      };
      drag(head, svg, ([x, y]) => place(x, y));
      arrows(head, (dx, dy) => place(L[0] + dx * 14, L[1] + dy * 14));
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) btn.hidden = true;
      const build = () => {
        if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: play even with the silent switch on
        const C = new AC(), r = C.sampleRate, n = r * 4, buf = C.createBuffer(1, n, r), d = buf.getChannelData(0);
        const bass = [110, 110, 165, 110, 131, 131, 196, 147], add = (t0, len, f) => { for (let i = 0, o = Math.floor(t0 * r); i < len * r; i++) d[(o + i) % n] += f(i / r); };
        let prev = 0;
        for (let k = 0; k < 16; k++) {
          const f = bass[(k >> 1) % 8];
          add(k / 4, 0.24, t => 0.34 * Math.exp(-t * 7) * Math.min(1, t * 200) * (Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(4 * Math.PI * f * t)));
          add(k / 4 + 0.125, 0.07, t => { const w = Math.random() * 2 - 1, h = w - prev; prev = w; return 0.16 * Math.exp(-t * 60) * h; });
          if (k % 4 === 2) add(k / 4, 0.4, t => 0.1 * Math.exp(-t * 6) * (Math.sin(2 * Math.PI * 523 * t) + Math.sin(2 * Math.PI * 659 * t) + Math.sin(2 * Math.PI * 1568 * t) * 0.6));
        }
        const src = C.createBufferSource(); src.buffer = buf; src.loop = true;
        const out = C.createGain(); out.gain.value = 0.9; const pan = C.createStereoPanner ? C.createStereoPanner() : null;
        pan ? out.connect(pan).connect(C.destination) : out.connect(C.destination);
        const chain = fs => { let x = src; for (const [type, f] of fs) { const q = C.createBiquadFilter(); q.type = type; q.frequency.value = f; x.connect(q); x = q; } const g = C.createGain(); x.connect(g); g.connect(out); return g; };
        const lo = ['lowpass', 300], G = [chain([lo, lo]), chain([['highpass', 300], ['highpass', 300], ['lowpass', 2000], ['lowpass', 2000]]), chain([['highpass', 2000], ['highpass', 2000]])];
        src.start();
        return { C, set(a) { const t = C.currentTime; [(a[0] + a[1]) / 2, (a[2] + a[3]) / 2, (a[4] + a[5]) / 2].forEach((v, i) => G[i].gain.setTargetAtTime(10 ** (-v / 20), t, 0.04)); if (pan) pan.pan.setTargetAtTime(clamp((S[0] - L[0]) / 260, -0.8, 0.8), t, 0.05); } };
      };
      const play = on => { btn.setAttribute('aria-pressed', on); btn.textContent = on ? 'Stop sound' : 'Play sound'; if (on) { audio = audio || build(); audio.C.resume(); draw(); } else if (audio) audio.C.suspend(); };
      btn.addEventListener('click', () => play(btn.getAttribute('aria-pressed') !== 'true'));
      new IntersectionObserver(([e]) => { if (!e.isIntersecting && btn.getAttribute('aria-pressed') === 'true') play(false); }).observe(root);
      document.addEventListener('visibilitychange', () => { if (document.hidden && btn.getAttribute('aria-pressed') === 'true') play(false); });
      draw();
    },

    /* 2. Half-bridge dead time. Turn-off tails are illustrative, not measured. */
    deadtime(root) {
      root.innerHTML = `<svg viewBox="0 0 360 236" role="img" aria-label="On and off timing of the high-side and low-side MOSFETs">
        <g data-hit fill="${TAN}"></g>
        <g fill="currentColor" font-size="15"><text x="0" y="16">High-side MOSFET</text><text x="0" y="136">Low-side MOSFET</text></g>
        <g fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path data-h/><path data-l/></g>
      </svg><div class="ctl"><label>Dead time <output data-out></output><input type="range" min="0" max="500" step="10" value="60"></label>
      <div class="seg" role="group" aria-label="Gate resistor"><button type="button" aria-pressed="true" data-r="360">10 Ω gate resistor</button><button type="button" aria-pressed="false" data-r="100">1 Ω</button></div>
      <p data-say aria-live="polite"></p></div>`;
      const q = s => root.querySelector(s), input = q('input'), P = 0.16, btns = [...root.querySelectorAll('[data-r]')];
      let tail = 360;
      const curve = (x, y, w, h) => { let s = ''; for (let k = 1; k <= 10; k++) s += `L${(x + w * k / 10).toFixed(1)} ${(y + h * (k / 10) ** 1.7).toFixed(1)}`; return s; };
      const draw = () => {
        const dead = +input.value, d = dead * P, w = tail * P, a = 112, b = 246, H = 26, h = 62;
        q('[data-h]').setAttribute('d', `M3 ${H + h}H18V${H}H${a}${curve(a, H, w, h)}H${b + d}V${H}H357`);
        q('[data-l]').setAttribute('d', `M3 ${146}H12${curve(12, 146, 6, h)}H${a + d}V146H${b}${curve(b, 146, w, h)}H357`);
        const over = tail - dead;
        q('[data-hit]').innerHTML = over > 0 ? [a, b].map(x => `<rect x="${x + d}" y="${H}" width="${over * P}" height="182"/>`).join('') : '';
        q('[data-out]').textContent = dead + ' ns';
        root.classList.toggle('bad', over > 0);
        say(q('[data-say]'), over > 0 ? `Both MOSFETs conduct for ${over} ns. The supply is shorted straight through them.` : 'Safe. One is fully off before the other turns on.');
      };
      input.addEventListener('input', draw);
      btns.forEach(b => b.addEventListener('click', () => { tail = +b.dataset.r; btns.forEach(o => o.setAttribute('aria-pressed', o === b)); draw(); }));
      draw();
    },

    /* 3. 9-slot / 12-pole outrunner. Slot pitch is 240 electrical degrees, so the teeth run A, C, B. */
    motor(root) {
      const C = [180, 146], pol = (r, a) => [(C[0] + r * Math.cos(a)).toFixed(2), (C[1] + r * Math.sin(a)).toFixed(2)];
      const sector = (r0, r1, a0, a1) => `M${pol(r1, a0)}A${r1} ${r1} 0 0 1 ${pol(r1, a1)}L${pol(r0, a1)}A${r0} ${r0} 0 0 0 ${pol(r0, a0)}Z`;
      const T = 2 * Math.PI, PH = [0, 2, 1], NAME = ['A', 'B', 'C'], LINE = [INK, '#fff', '#8a2f00'];
      root.innerHTML = `<svg viewBox="0 0 360 392" role="group" aria-label="Motor seen from the end, with twelve magnets turning around nine coils">
        <g data-rotor tabindex="0" role="button" aria-label="Rotor. Swipe sideways, or use the arrow keys, to spin it" style="touch-action:pan-y;cursor:grab"><circle cx="180" cy="146" r="142" fill="transparent"/>
          <g data-spin><circle cx="180" cy="146" r="133" fill="none" stroke="${INK}" stroke-width="14"/>${[...Array(12)].map((_, i) => `<path d="${sector(105, 125, (i + 0.06) / 12 * T, (i + 0.94) / 12 * T)}" fill="${i % 2 ? INK : '#fff'}"/>`).join('')}</g>
          <g>${[...Array(9)].map((_, i) => `<g transform="rotate(${i * 40} 180 146)"><rect x="210" y="139" width="62" height="14" fill="${INK}"/><path d="${sector(90, 100, -0.27, 0.27)}" fill="${INK}"/><rect data-coil="${PH[i % 3]}" x="226" y="128" width="38" height="36" rx="5" stroke="${INK}" stroke-width="2.5"/><text data-n="${PH[i % 3]}" transform="translate(245 146) rotate(${-i * 40})" text-anchor="middle" dy="6" font-size="17">${NAME[PH[i % 3]]}</text></g>`).join('')}<circle cx="180" cy="146" r="34" fill="${INK}"/><circle cx="180" cy="146" r="9" fill="#ff6b00"/></g></g>
        <g fill="none" stroke-width="3.5" stroke-linejoin="round">${LINE.map(c => `<polyline data-t stroke="${c}"/>`).join('')}</g>
      </svg><div class="ctl"><p><b data-rpm></b> <span>Swipe the rotor to spin it. The faster it turns, the more voltage each coil makes.</span></p></div>`;
      const svg = root.querySelector('svg'), spin = root.querySelector('[data-spin]'), rotor = root.querySelector('[data-rotor]'), rpm = root.querySelector('[data-rpm]');
      const coils = [...root.querySelectorAll('[data-coil]')], names = [...root.querySelectorAll('[data-n]')], lines = [...root.querySelectorAll('[data-t]')];
      const N = 150, hist = [0, 1, 2].map(() => Array(N).fill(0));
      let th = 0.2, w = still ? 0 : 3.2, held = false, last = 0, t0 = 0, touched = false;
      const emf = p => Math.sin(6 * th - p * T / 3);
      const paint = () => {
        spin.setAttribute('transform', `rotate(${(th * 360 / T) % 360} 180 146)`);
        const e = [0, 1, 2].map(emf);
        coils.forEach(c => { const v = e[c.dataset.coil]; c.setAttribute('fill', v > 0 ? `rgba(255,255,255,${v})` : `rgba(23,17,12,${-v})`); });
        names.forEach(n => n.setAttribute('fill', e[n.dataset.n] < -0.42 ? '#fff' : INK));
        lines.forEach((l, p) => l.setAttribute('points', hist[p].map((v, i) => `${(i * 360 / (N - 1)).toFixed(1)},${(348 - v * 38).toFixed(1)}`).join(' ')));
        rpm.textContent = Math.round(Math.abs(w) * 60 / T) + ' rpm.';
      };
      const push = () => { const g = clamp(w / 14, -1, 1); hist.forEach((h, p) => { h.push(emf(p) * g); h.shift(); }); };
      const ang = ([x, y]) => Math.atan2(y - C[1], x - C[0]);
      drag(rotor, svg, (p, first) => {
        const a = ang(p), t = performance.now(); touched = true;
        if (first) { held = true; w = 0; } else { let d = a - last; d -= T * Math.round(d / T); th += d; const dt = Math.max(0.004, (t - t0) / 1000); w = clamp(w * 0.6 + d / dt * 0.4, -40, 40); }
        last = a; t0 = t; if (still) paint();
      }, () => { held = false; if (performance.now() - t0 > 90) w = 0; });
      arrows(rotor, dx => { touched = true; w = clamp(w + dx * 5, -40, 40); });
      paint();
      whileSeen(svg, dt => {
        if (still && !touched) return;
        if (!held) { th += w * dt; const rest = still ? 0 : 0.9 * (Math.sign(w) || 1); w += (rest - w) * (1 - Math.exp(-dt / 2.2)); } else if (performance.now() - t0 > 90) w = 0;
        push(); paint();
      });
    },

    /* 4. Line voltage. Every stop is a solved PowerWorld case from the project's results table. */
    line(root) {
      const D = [[100, 1.026, -50, 0.9], [200, 1.025, -40, 2.7], [300, 1.020, -18, 5.6], [400, 1.012, 15, 9.9], [500, 1.001, 62, 15.7], [600, 0.984, 125, 23.2], [700, 0.962, 208, 33.0]];
      root.innerHTML = `<svg viewBox="0 0 360 222" role="img" aria-label="Transmission line whose height shows voltage along its length">
        <path d="M0 208H360" stroke="currentColor" stroke-width="3"/><path d="M0 92H360" stroke="currentColor" stroke-width="2" stroke-dasharray="3 7"/><text x="0" y="84" font-size="14" fill="currentColor">1.0 p.u.</text>
        <g data-poles stroke="currentColor" stroke-width="4" fill="none"></g><path data-wire fill="none" stroke="currentColor" stroke-linecap="round"/><g data-mid><circle r="9" fill="currentColor"/><text y="34" text-anchor="middle" font-size="26" class="disp" fill="currentColor" data-v></text></g>
      </svg><div class="ctl"><label>Generator output <output data-out></output><input type="range" min="0" max="6" step="1" value="6"></label>
      <dl class="read"><div><dt data-ql></dt><dd data-q></dd></div><div><dt>lost as heat in the line</dt><dd data-p></dd></div></dl></div>`;
      const q = s => root.querySelector(s), input = q('input'); let y = null, id = 0;
      const pole = (x, t) => `<path d="M${x} ${t}V208M${x - 13} ${t + 16}H${x + 13}M${x - 9} 208L${x} ${t + 40}L${x + 9} 208"/>`;
      const paint = (dy, mw) => {
        q('[data-poles]').innerHTML = pole(64, 92) + pole(180, 92 + dy) + pole(296, 92);
        q('[data-wire]').setAttribute('d', `M0 92H64Q180 ${92 + 2 * dy} 296 92H360`);
        q('[data-wire]').setAttribute('stroke-width', 3 + mw / 100);
        q('[data-mid]').setAttribute('transform', `translate(180 ${92 + dy})`);
        q('[data-v]').setAttribute('y', Math.min(0, -dy) - 18);
      };
      const set = () => {
        const [mw, v, r, loss] = D[+input.value], goal = (1 - v) * 1650, from = y ?? goal, t0 = performance.now();
        q('[data-out]').textContent = mw + ' MW'; input.setAttribute('aria-valuetext', mw + ' megawatts');
        q('[data-v]').textContent = v.toFixed(3) + ' p.u.';
        q('[data-q]').textContent = Math.abs(r) + ' Mvar'; q('[data-ql]').textContent = r < 0 ? 'absorbed by the generator' : 'supplied by the generator'; q('[data-p]').textContent = loss.toFixed(1) + ' MW';
        cancelAnimationFrame(id);
        const go = t => { const k = still ? 1 : clamp((t - t0) / 350, 0, 1); y = from + (goal - from) * (1 - (1 - k) ** 3); paint(y, mw); if (k < 1) id = requestAnimationFrame(go); };
        go(from === goal ? t0 + 999 : t0);
      };
      input.addEventListener('input', set); set();
    },

    /* 5. Ball in a tube: simulated PID loop, same gains, two update rates. */
    ball(root) {
      const Y = h => 268 - h * 224, HN = 190;
      root.innerHTML = `<svg viewBox="0 0 360 324" role="group" aria-label="A ball held up by a fan in a tube, with a plot of its height">
        <path d="M14 10V304M98 10V304" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><g transform="translate(56 306)"><path data-fan d="M-34 0Q-17-13 0 0T34 0" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></g>
        <circle data-ball cx="56" r="33" fill="#fff"/>
        <path data-target fill="none" stroke="${TAN}" stroke-width="4" stroke-dasharray="1 8" stroke-linecap="round"/><polyline data-plot fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
        <g data-set tabindex="0" role="slider" aria-label="Requested height" aria-valuemin="0" aria-valuemax="100" style="touch-action:none;cursor:grab"><rect x="84" y="-26" width="76" height="52" fill="transparent"/><path d="M102 0L120-15H150V15H120Z" fill="${TAN}"/></g>
        <g fill="currentColor" font-size="13"><text x="170" y="320">height over the last few seconds</text></g>
      </svg><div class="ctl"><div class="seg" role="group" aria-label="Update rate"><button type="button" data-ts="0.2" aria-pressed="false">5 Hz, before</button><button type="button" data-ts="0.05" aria-pressed="true">20 Hz, after</button></div>
      <p data-say aria-live="polite"></p></div>`;
      const q = s => root.querySelector(s), svg = q('svg'), handle = q('[data-set]'), btns = [...root.querySelectorAll('[data-ts]')];
      const h = Array(HN).fill(0.3), g = Array(HN).fill(0.3);
      let x = 0.3, v = 0, a = 0, u = 0, I = 0, last = 0.3, sp = 0.3, Ts = 0.05, wait = 0, tick = 0, auto = 1.2, mine = false, spin = 0, gust = 0; // gust: air turbulence, the same at both rates
      const step = dt => {
        if ((wait -= dt) <= 0) { const e = sp - x; I = clamp(I + e * Ts * 0.3, -1, 1); u = clamp(2.6 * e + I - (x - last) / Ts, -1, 1.2); last = x; wait += Ts; }
        a += (u - a) * dt / 0.10; gust += (Math.random() - 0.5) * 60 * Math.sqrt(dt) * 0.25 - gust * dt * 3; v += (a * 4 - 0.9 * v + gust * 0.12) * dt; x += v * dt;
        if (x < 0) { x = 0; v = 0; } if (x > 1) { x = 1; v = 0; }
      };
      const paint = () => {
        q('[data-ball]').setAttribute('cy', Y(x)); handle.setAttribute('transform', `translate(0 ${Y(sp)})`); handle.setAttribute('aria-valuenow', Math.round(sp * 100));
        const pts = r => r.map((k, i) => `${(170 + i).toFixed(0)},${Y(k).toFixed(1)}`).join(' ');
        q('[data-plot]').setAttribute('points', pts(h)); q('[data-target]').setAttribute('d', 'M' + pts(g).replace(/ /g, 'L'));
        q('[data-fan]').setAttribute('transform', `scale(${Math.cos(spin).toFixed(2)} 1)`);
      };
      const tell = () => say(q('[data-say]'), Ts > 0.1 ? 'Five corrections a second is too slow for these gains, so the ball keeps bouncing past the target.' : 'Four times as many corrections, same gains, and the ball settles. Drag the marker to move the target.');
      const run = dt => { for (let k = 0; k < 4; k++) step(dt / 4); if ((tick += dt) > 0.033) { tick %= 0.033; h.push(x); h.shift(); g.push(sp); g.shift(); } spin += dt * 24; };
      const move = s => { mine = true; sp = clamp(s, 0.05, 0.95); if (still) for (let k = 0; k < 330; k++) run(1 / 60); paint(); };
      drag(handle, svg, ([, y]) => move((268 - y) / 224)); arrows(handle, (dx, dy) => move(sp + (dx - dy) * 0.05));
      btns.forEach(b => b.addEventListener('click', () => { Ts = +b.dataset.ts; wait = 0; v -= 0.7; btns.forEach(o => o.setAttribute('aria-pressed', o === b)); auto = Math.min(auto, 0.3); tell(); if (still) move(sp > 0.5 ? 0.3 : 0.7); }));
      if (still) { sp = 0.7; for (let k = 0; k < 330; k++) run(1 / 60); }
      paint(); tell();
      if (!still) whileSeen(svg, dt => { if (!mine && (auto -= dt) <= 0) { sp = sp > 0.5 ? 0.28 : 0.74; auto = 4.6; } run(dt); paint(); });
      else handle.addEventListener('pointerup', paint);
    },

    /* 6. The LCD wiring fault from the fabricated board: routed to A3/A4, needs A4/A5. */
    wires(root) {
      const px = i => 36 + i * 57.6, PINS = [0, 1, 2, 3, 4, 5], END = [{ n: 'SDA', x: 138, c: TAN, pin: 3, want: 4 }, { n: 'SCL', x: 222, c: '#fff', pin: 4, want: 5 }];
      root.innerHTML = `<svg viewBox="0 0 360 320" role="group" aria-label="Arduino pins A0 to A5 at the top and an LCD below, joined by two wires">
        <rect x="0" y="26" width="360" height="52" fill="${INK}"/>${PINS.map(i => `<rect x="${px(i) - 9}" y="43" width="18" height="18" fill="#000" stroke="#8c7a63" stroke-width="2.5"/><text x="${px(i)}" y="16" font-size="16" fill="currentColor" text-anchor="middle">A${i}</text>`).join('')}
        <rect x="14" y="196" width="332" height="120" fill="#06205f"/><rect data-lcd x="34" y="226" width="292" height="74" fill="#0b2a78"/>
        <g data-text fill="#fff" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="24" font-weight="600" opacity="0"><text x="48" y="256" xml:space="preserve">HELLO, I’M HARI</text><text x="48" y="286" xml:space="preserve">SDA:A4 SCL:A5</text></g>
        ${END.map(e => `<text x="${e.x + (e.n === 'SDA' ? -14 : 14)}" y="216" font-size="14" fill="#fff" text-anchor="${e.n === 'SDA' ? 'end' : 'start'}">${e.n}</text>`).join('')}
        ${END.map((e, i) => `<path data-w="${i}" fill="none" stroke="${e.c}" stroke-width="8" stroke-linecap="round"/><circle cx="${e.x}" cy="206" r="8" fill="${e.c}"/>`).join('')}
        ${END.map((e, i) => `<g data-e="${i}" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="5" aria-label="${e.n} wire. Drag it, or use the arrow keys, to choose a pin" style="touch-action:none;cursor:grab"><circle r="30" fill="transparent"/><circle r="17" fill="${e.c}"/><circle r="6" fill="${INK}"/></g>`).join('')}
      </svg><div class="ctl"><p data-say aria-live="polite"></p></div>`;
      const q = s => root.querySelector(s), svg = q('svg');
      const paint = (i, x, y) => { const e = END[i]; q(`[data-w="${i}"]`).setAttribute('d', `M${e.x} 206C${e.x} 150 ${x} ${y + 74} ${x} ${y}`); q(`[data-e="${i}"]`).setAttribute('transform', `translate(${x} ${y})`); };
      const settle = () => {
        END.forEach((e, i) => { paint(i, px(e.pin), 52); const h = q(`[data-e="${i}"]`); h.setAttribute('aria-valuenow', e.pin); h.setAttribute('aria-valuetext', 'pin A' + e.pin); });
        const ok = END.every(e => e.pin === e.want);
        q('[data-lcd]').setAttribute('fill', ok ? '#2f6bff' : '#0b2a78'); q('[data-text]').setAttribute('opacity', ok ? 1 : 0);
        say(q('[data-say]'), ok ? 'It’s alive. On the real board I made this fix by hand.' : 'This is how the board came back: the LCD on A3 and A4. The Uno’s I²C pins are A4 (SDA) and A5 (SCL). Drag the wires to fix it.');
      };
      const plug = (i, pin) => { const o = END[1 - i]; pin = clamp(pin, 0, 5); if (o.pin === pin) o.pin = END[i].pin; END[i].pin = pin; settle(); };
      END.forEach((e, i) => {
        let x = 0; const h = q(`[data-e="${i}"]`);
        drag(h, svg, p => { x = clamp(p[0], 10, 350); paint(i, x, clamp(p[1], 40, 170)); }, () => plug(i, Math.round((x - 36) / 57.6)));
        arrows(h, dx => dx && plug(i, e.pin + dx));
      });
      settle();
    }
  };
  for (const el of document.querySelectorAll('[data-toy]')) TOYS[el.dataset.toy](el);
}

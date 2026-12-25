/* Power-flow figure: one slider drives the one-line diagram, the phasors and three charts.
   Every value is a solved PowerWorld case from the table below the figure. */
{
  const D = [
    // MW, bus 2 voltage, generator angle, bus 2 angle, generator Mvar, losses MW
    [100, 1.026, 6.0, 3.2, -50, 0.9], [200, 1.025, 12.2, 6.5, -40, 2.7], [300, 1.020, 18.4, 10.0, -18, 5.6],
    [400, 1.012, 24.9, 13.5, 15, 9.9], [500, 1.001, 31.7, 17.2, 62, 15.7], [600, 0.984, 38.9, 21.2, 125, 23.2],
    [700, 0.962, 46.9, 25.6, 208, 33.0]
  ];
  const $ = id => document.getElementById(id);
  const slider = $('mw');
  let at = 6;
  const minus = n => String(n).replace('-', '−');

  const CHARTS = [
    { name: 'Bus 2 voltage', col: 1, lo: 0.95, hi: 1.03, ticks: [0.96, 0.98, 1, 1.02], base: 1, tick: v => v.toFixed(2), show: v => v.toFixed(3) + ' p.u.' },
    { name: 'Generator reactive power', col: 4, lo: -70, hi: 230, ticks: [0, 100, 200], base: 0, tick: String, show: v => minus(Math.abs(v)) + ' Mvar ' + (v < 0 ? 'absorbed' : 'supplied') },
    { name: 'Losses', col: 5, lo: 0, hi: 36, ticks: [0, 10, 20, 30], base: 0, tick: String, show: v => v.toFixed(1) + ' MW' }
  ];
  $('trio').innerHTML = CHARTS.map((c, i) => `<div><h3>${c.name}<strong id="val${i}"></strong></h3><svg id="ch${i}" role="img" aria-label="${c.name} from 100 to 700 MW, values in the table below"></svg></div>`).join('');

  function drawChart(c, i) {
    const svg = $('ch' + i), W = svg.clientWidth, H = svg.clientHeight;
    if (!W) return;
    const L = 38, R = W - 14, T = 10, B = H - 24;
    const x = k => L + k * (R - L) / 6, y = v => T + (c.hi - v) / (c.hi - c.lo) * (B - T);
    svg.innerHTML =
      c.ticks.map(t => `<line x1="${L}" x2="${R}" y1="${y(t)}" y2="${y(t)}" stroke="${t === c.base ? '#8d8274' : '#d8cfc4'}"/><text x="${L - 8}" y="${y(t) + 4.5}" text-anchor="end">${c.tick(t)}</text>`).join('') +
      [0, 3, 6].map(k => `<text x="${x(k)}" y="${H - 4}" text-anchor="${k === 6 ? 'end' : k ? 'middle' : 'start'}">${D[k][0]}${k === 6 ? ' MW' : ''}</text>`).join('') +
      `<line x1="${x(at)}" x2="${x(at)}" y1="${T}" y2="${B}" stroke="#17110c" stroke-opacity=".35"/>` +
      `<polyline points="${D.map((d, k) => x(k) + ',' + y(d[c.col])).join(' ')}" fill="none" stroke="#17110c" stroke-width="2" stroke-linejoin="round"/>` +
      D.map((d, k) => `<circle cx="${x(k)}" cy="${y(d[c.col])}" r="${k === at ? 7 : 4}" fill="${k === at ? '#ffc600' : '#17110c'}" stroke="${k === at ? '#17110c' : '#fff'}" stroke-width="2"/>`).join('');
    $('val' + i).textContent = c.show(D[at][c.col]);
    svg.onpointermove = svg.onpointerdown = e => {
      const k = Math.max(0, Math.min(6, Math.round((e.clientX - svg.getBoundingClientRect().left - L) / (R - L) * 6)));
      if (k !== at) { slider.value = k; set(k); }
    };
  }

  // Phones get the same diagram on a tighter grid so the labels stay readable.
  const phone = matchMedia('(max-width: 560px)');
  function drawLine() {
    const [mw, v2, dg, d2, q, loss] = D[at], small = phone.matches;
    const W = small ? 350 : 640, r = small ? 17 : 26, G = small ? 18 : 36, B = small ? [62, 175, 288] : [120, 320, 520];
    const m1 = (B[0] + B[1]) / 2, m2 = (B[1] + B[2]) / 2, I = W - G, z = r / 26;
    $('oneline').setAttribute('viewBox', `0 0 ${W} 236`);
    const bus = (x, name, kv, a, b) => `<rect x="${x - 3}" y="62" width="6" height="92" fill="#17110c"/><text class="big" x="${x}" y="28" text-anchor="middle">${name}</text><text x="${x}" y="49" text-anchor="middle">${kv}</text><text x="${x}" y="180" text-anchor="middle">${a}</text><text x="${x}" y="201" text-anchor="middle">${b}</text>`;
    const arrow = (x, y, dir) => `<path d="M${x - 9 * dir} ${y - 7}L${x + 5 * dir} ${y}L${x - 9 * dir} ${y + 7}" fill="none" stroke="#17110c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    $('oneline').innerHTML =
      `<path d="M${G + r} 108H${I - r}" stroke="#17110c" stroke-width="2.5"/>` +
      `<circle cx="${G}" cy="108" r="${r}" fill="none" stroke="#17110c" stroke-width="2.5"/><path d="M${G - 13 * z} 108q${6.5 * z}${-15 * z} ${13 * z} 0t${13 * z} 0" fill="none" stroke="#17110c" stroke-width="2.5" stroke-linecap="round"/>` +
      `<circle cx="${I}" cy="108" r="${r}" fill="none" stroke="#17110c" stroke-width="2.5"/><path transform="translate(${I} 108) scale(${z})" d="M0 0c-5-7-14-7-14 0s9 7 14 0s14-7 14 0s-9 7-14 0Z" fill="none" stroke="#17110c" stroke-width="2.5"/>` +
      bus(B[0], 'Bus 1', '22 kV', '1.000 p.u.', dg.toFixed(1) + '°') + bus(B[1], 'Bus 2', '400 kV', v2.toFixed(3) + ' p.u.', d2.toFixed(1) + '°') + bus(B[2], 'Bus 3', '400 kV', '1.000 p.u.', '0°') +
      arrow(m1 + 2, 108, 1) + `<text x="${m1}" y="94" text-anchor="middle">${mw} MW</text>` +
      arrow(m1 + 2, 132, q < 0 ? -1 : 1) + `<path d="M${q < 0 ? m1 - 2 : m1 - 26} 132h28" stroke="#17110c" stroke-width="2.5" stroke-linecap="round"/><text x="${m1}" y="156" text-anchor="middle">${Math.abs(q)} Mvar</text>` +
      arrow(m2 + 2, 108, 1) + `<text x="${m2}" y="94" text-anchor="middle">${(mw - loss).toFixed(1)} MW</text>` +
      (small ? `<text x="${m2}" y="132" text-anchor="middle">${loss.toFixed(1)} MW</text><text x="${m2}" y="151" text-anchor="middle">lost</text>` : `<text x="${m2}" y="132" text-anchor="middle">after ${loss.toFixed(1)} MW lost</text>`) +
      `<text x="0" y="228">Generator</text><text x="${W}" y="228" text-anchor="end">Infinite bus</text>`;
  }

  function drawPhasor() {
    const [, v2, dg, d2] = D[at], O = [14, 204], R = 176;
    const tip = (a, m) => [O[0] + R * m * Math.cos(a * Math.PI / 180), O[1] - R * m * Math.sin(a * Math.PI / 180)];
    const ray = (a, m, label, w, up) => { const [x, y] = tip(a, m), [lx, ly] = tip(a, m + 0.05); return `<path d="M${O}L${x} ${y}" stroke="#17110c" stroke-width="${w}" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="4.500" fill="#17110c"/><text x="${lx + 4}" y="${ly + up}">${label}</text>`; };
    const arc = a => { const r = 46, x = O[0] + r * Math.cos(a * Math.PI / 180), y = O[1] - r * Math.sin(a * Math.PI / 180); return `<path d="M${O[0] + r} ${O[1]}A${r} ${r} 0 0 0 ${x} ${y}" fill="none" stroke="#17110c" stroke-width="1.5"/>`; };
    const tight = dg < 14;
    $('phasor').innerHTML = arc(dg) + ray(0, 1, 'Bus 3', 2.5, tight ? 16 : 6) + ray(d2, v2, 'Bus 2', 2.5, tight ? 5 : 4) + ray(dg, 1, 'Bus 1', 2.5, tight ? -6 : 0) +
      `<text x="0" y="16">Voltage angles</text><text x="0" y="37">${dg.toFixed(1)}° end to end</text>`;
  }

  function set(k) {
    at = k;
    $('mw-out').textContent = D[k][0] + ' MW';
    slider.setAttribute('aria-valuetext', D[k][0] + ' megawatts');
    drawLine(); drawPhasor(); CHARTS.forEach(drawChart);
  }
  slider.addEventListener('input', () => set(+slider.value));
  phone.addEventListener('change', drawLine);
  new ResizeObserver(() => CHARTS.forEach(drawChart)).observe($('trio'));
  set(+slider.value);
}

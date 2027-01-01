/* Every interval draws a shape. Two notes drive one pen: the low note moves it
   sideways, the high note moves it up and down (a Lissajous figure). Simple
   frequency ratios close into clean loops, clashing ones weave a dense net. */
(function () {
  'use strict';
  const N = 720;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const live = new Set();
  let raf = 0;
  const loop = (t) => { raf = 0; live.forEach((c) => c.step(t)); if (live.size) raf = requestAnimationFrame(loop); };

  function figure(st, phase, out = new Float32Array(N * 2)) {
    const [hi, lo] = PP.interval(st).ratio;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1) * Math.PI * 2;
      out[i * 2] = Math.sin(lo * t + phase); out[i * 2 + 1] = -Math.sin(hi * t);
    }
    return out;
  }
  const toPath = (p) => { let d = 'M'; for (let i = 0; i < N; i++) d += (i ? 'L' : '') + p[i * 2].toFixed(3) + ' ' + p[i * 2 + 1].toFixed(3); return d; };
  // Denser figures get a thinner pen.
  const pen = (st) => { const [a, b] = PP.interval(st).ratio; return 30 / Math.sqrt(a + b); };
  // Starting angle that shows each figure at its most open.
  const openPhase = (st) => { const [a, b] = PP.interval(st).ratio; return a % 2 && b % 2 ? Math.PI / (2 * a) : 0; };

  // A still drawing as SVG text, for posters.
  function still(st, { k = 1, outline = true } = {}) {
    const d = toPath(figure(st, openPhase(st))), w = pen(st) * k;
    return `<svg class="curve" viewBox="-1.18 -1.18 2.36 2.36" aria-hidden="true">${outline ? `<path class="cv-o" d="${d}" style="stroke-width:${w + 6 * k}px"/>` : ''}<path class="cv-i" d="${d}" style="stroke-width:${w}px"/></svg>`;
  }

  class Curve {
    constructor(host, { k = 1, wide = 1.18 } = {}) {
      this.k = k; this.wide = wide; this.mode = 'flat'; this.phase = 0; this.ease = 0.16;
      host.innerHTML = `<svg class="curve" viewBox="${-wide} -1.18 ${wide * 2} 2.36" aria-hidden="true"><path class="cv-o"/><path class="cv-i"/></svg>`;
      this.svg = host.firstElementChild; [this.o, this.i] = this.svg.children;
      this.cur = new Float32Array(N * 2); this.to = new Float32Array(N * 2); this.buf = null;
      for (let n = 0; n < N; n++) this.cur[n * 2] = this.to[n * 2] = (n / (N - 1) * 2 - 1) * wide;
      this.width(9); this.w = this.tw; this.draw();
    }
    width(w) { this.tw = w * this.k; }
    wake() { live.add(this); if (!raf) raf = requestAnimationFrame(loop); return this; }
    sleep() { live.delete(this); return this; }
    show(st, { spin = true } = {}) {
      this.mode = 'figure'; this.st = st; this.phase = openPhase(st); this.since = performance.now(); this.spin = spin && !reduce; this.width(pen(st));
      if (reduce) { figure(st, this.phase, this.cur); this.w = this.tw; this.draw(); return this; }
      return this.wake();
    }
    scope() { this.mode = 'scope'; this.width(8); return this.wake(); }
    step(now) {
      if (!this.svg.isConnected) return this.sleep();
      if (this.mode === 'figure') { // Sway around the open shape without ever folding flat.
        if (this.spin) this.phase = openPhase(this.st) + Math.sin((now - this.since) / 1100) * 0.95 / PP.interval(this.st).ratio[0];
        figure(this.st, this.phase, this.to); } else this.listen(now);
      const e = this.mode === 'scope' ? 0.5 : this.ease;
      for (let i = 0; i < N * 2; i++) this.cur[i] += (this.to[i] - this.cur[i]) * e;
      this.w += (this.tw - this.w) * 0.12;
      this.draw();
    }
    listen(now) {
      const an = PPAudio.analyser(); let loud = 0, z = 0;
      if (an) {
        this.buf = this.buf || new Float32Array(an.fftSize);
        an.getFloatTimeDomainData(this.buf);
        for (let i = 1; i < 900; i++) if (this.buf[i - 1] < 0 && this.buf[i] >= 0) { z = i; break; }
        for (let i = 0; i < N; i++) loud = Math.max(loud, Math.abs(this.buf[z + i]));
      }
      const g = loud > 0.004 ? Math.min(6, 0.85 / loud) * Math.min(1, loud * 9) : 0;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1) * 2 - 1;
        this.to[i * 2] = u * this.wide * 2.2;
        this.to[i * 2 + 1] = (g ? -this.buf[z + i] * g : 0) + (reduce ? 0 : Math.sin(u * 5 + now / 500) * 0.035);
      }
    }
    draw() {
      const d = toPath(this.cur);
      this.o.setAttribute('d', d); this.i.setAttribute('d', d);
      this.i.style.strokeWidth = this.w + 'px'; this.o.style.strokeWidth = this.w + 7 * this.k + 'px';
    }
  }
  window.Curves = { Curve, still, reduce };
})();

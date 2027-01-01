/* The Stretchies: one creature per interval. Its belly speaker is the low note,
   its head is the high note, and its neck has one ring per semitone, so you can
   see how far apart the two notes are. Each hat hints at the tune to remember. */
(function () {
  'use strict';
  const INK = 'var(--ink)';
  const NAMES = ['', 'Finn', 'Candle', 'Puff', 'Saint', 'Posy', 'Diablo', 'Twink', 'Rags', 'Bonnie', 'Maybe', 'Quiff', 'Arco'];
  const COLORS = ['#ffffff', '#ff6f61', '#ff9f43', '#ffc72e', '#ffe867', '#a4e86b', '#9a7bff', '#3fdba4', '#45cdf0', '#6fa5ff', '#ff9fd0', '#ff6aa9', '#ffffff'];

  const s = (d, fill = 'none', w = 4) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const c = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="4"/>`;
  // Hats, drawn around the middle of the top of the head (0,0).
  const HATS = ['',
    s('M-20 5C-10-8-2-26 16-30C10-16 14-4 22 5Z', '#9fb4c9'),                                     // shark fin
    s('M-20 4L2-44L22 3Q2 12-20 4Z', '#45cdf0') + s('M-12-12L10-22M-16-1L16-10') + c(2, -46, 7, '#ff6f61'), // party hat
    c(-16, -8, 11, '#fff') + c(14, -12, 13, '#fff') + c(0, -24, 13, '#fff') + c(18, -36, 7, '#fff'), // smoke
    `<ellipse cx="0" cy="-20" rx="28" ry="9" fill="none" stroke="${INK}" stroke-width="13"/><ellipse cx="0" cy="-20" rx="28" ry="9" fill="none" stroke="#ffc72e" stroke-width="6"/>`, // halo
    [-24, 0, 24].map((x) => [[0, -7], [7, -1], [4, 7], [-4, 7], [-7, -1]].map(([a, b]) => c(x + a, -4 + b - (x ? 0 : 5), 5.5, '#fff')).join('') + `<circle cx="${x}" cy="${x ? -3 : -8}" r="5" fill="#ff6aa9"/>`).join(''), // flower crown
    s('M-32 10C-42-6-38-22-28-30C-28-16-18-8-8-2Z', '#ff4f3d') + s('M32 10C42-6 38-22 28-30C28-16 18-8 8-2Z', '#ff4f3d'), // horns
    s('M0-46L8-28L28-26L13-13L18 6L0-4L-18 6L-13-13L-28-26L-8-28Z', '#ffe867'),                     // star
    s('M-22 2C-24-34 24-34 22 2Z', '#3b3550') + s('M-36 4Q0-8 36 4Q0 14-36 4Z', '#3b3550'),         // bowler
    s('M-36 4C-40-22 40-26 36 4Q0-8-36 4Z', '#3fdba4') + s('M-30-6Q0-18 31-6') + c(0, -26, 8, '#ff6f61'), // tam
    s('M0 4Q-4-14 4-24') + s('M4-24C-14-36-8-52 4-42C16-52 22-36 4-24Z', '#ff4f3d'),                // heart antenna
    s('M-34 10C-44-20-14-42 30-34C22-30 24-26 32-22C22-20 24-12 34 6C14-8-14-8-34 10Z', '#ffc72e'), // quiff
    [['#ff4f3d', 34], ['#ffc72e', 26], ['#45cdf0', 18]].map(([f, r]) => s(`M${-r} 4A${r} ${r} 0 0 1 ${r} 4Z`, f)).join('') + s('M-10 4A10 10 0 0 1 10 4Z', 'var(--sky)'), // rainbow
  ];
  const MOUTHS = {
    smile: s('M-13 12Q0 25 13 12', 'none', 4.5),
    grin: s('M-16 10Q0 14 16 10Q14 30 0 30Q-14 30-16 10Z', '#7a1f2b') + '<path d="M-8 25Q0 18 8 25Q0 31-8 25Z" fill="#ff8a8a"/>',
    sing: `<ellipse cx="0" cy="18" rx="9" ry="11" fill="#7a1f2b" stroke="${INK}" stroke-width="4"/>`,
    oops: s('M-13 21Q-6 12 0 18T13 17', 'none', 4.5),
  };

  const W = 360, UNIT = 15, GROUND = 330, CX = 180;
  const headY = (h) => GROUND - 8 - 58 - 26 - h * UNIT;        // centre of the head when stretched h semitones

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const live = new Set();
  let raf = 0, mouse = null;
  function loop() {
    raf = 0;
    live.forEach((k) => k.step());
    if (live.size) raf = requestAnimationFrame(loop);
  }
  const wake = (k) => { live.add(k); if (!raf) raf = requestAnimationFrame(loop); };

  class Creature {
    // opts: st (which interval), ruler (draw the semitone ruler), crop (tight box around the creature)
    constructor(host, opts = {}) {
      this.h = this.to = opts.h ?? opts.st ?? 4;
      this.v = 0;
      this.opts = opts;
      const top = opts.crop ? headY(this.h) - 92 : 0;
      const box = opts.crop ? `${CX - 64} ${top} 128 ${GROUND + 6 - top}` : `0 -32 ${W} ${GROUND + 38}`;
      const ruler = opts.ruler ? `<g class="ruler">${Array.from({ length: 13 }, (_, i) => `
        <path d="M${CX - 92} ${headY(i)}H${CX + 92}" stroke="${INK}" stroke-width="${i % 12 ? 2 : 4}" stroke-dasharray="${i % 12 ? '2 8' : 'none'}" stroke-linecap="round"/>
        <text x="${CX - 104}" y="${headY(i) + 5}" text-anchor="end">${i}</text>`).join('')}</g><g class="flags"></g>` : '';
      host.innerHTML = `<svg class="creature" viewBox="${box}" aria-hidden="true">${ruler}
        <g class="c-all">
          <ellipse cx="${CX - 20}" cy="${GROUND - 6}" rx="17" ry="8" fill="var(--c)" stroke="${INK}" stroke-width="4"/>
          <ellipse cx="${CX + 20}" cy="${GROUND - 6}" rx="17" ry="8" fill="var(--c)" stroke="${INK}" stroke-width="4"/>
          <rect class="c-neck" x="${CX - 17}" width="34" fill="var(--c)" stroke="${INK}" stroke-width="4"/>
          <path class="c-rings" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
          <g class="c-body">
            <path class="c-arm l" d="M${CX - 42} ${GROUND - 42}q-16 4-14 22" /><path class="c-arm r" d="M${CX + 42} ${GROUND - 42}q16 4 14 22"/>
            <rect x="${CX - 46}" y="${GROUND - 66}" width="92" height="58" rx="27" fill="var(--c)" stroke="${INK}" stroke-width="4"/>
            <circle cx="${CX}" cy="${GROUND - 37}" r="19" fill="var(--ink)"/><circle class="c-cone" cx="${CX}" cy="${GROUND - 37}" r="12" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="${CX}" cy="${GROUND - 37}" r="4" fill="${INK}"/>
          </g>
          <g class="c-head"><g class="c-squash">
            <rect x="-42" y="-30" width="84" height="62" rx="28" fill="var(--c)" stroke="${INK}" stroke-width="4"/>
            <g class="c-eyes"><circle cx="-17" cy="-5" r="13" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="17" cy="-5" r="13" fill="#fff" stroke="${INK}" stroke-width="4"/>
            <g class="c-pupils"><circle cx="-17" cy="-5" r="6.5" fill="${INK}"/><circle cx="17" cy="-5" r="6.5" fill="${INK}"/><circle cx="-15" cy="-8" r="2" fill="#fff"/><circle cx="19" cy="-8" r="2" fill="#fff"/></g></g>
            <g class="c-mouth"></g><g class="c-hat" transform="translate(0 -30)"></g>
            <g class="c-box">${s('M-50-40L46-46L52 30L-46 36Z', '#d9a066')}${s('M-50-40L-38-54L56-58L46-46Z', '#efc08a')}<text x="1" y="14" text-anchor="middle">?</text></g>
          </g></g>
        </g></svg>`;
      this.svg = host.firstElementChild;
      this.q = (sel) => this.svg.querySelector(sel);
      this.parts = { neck: this.q('.c-neck'), rings: this.q('.c-rings'), head: this.q('.c-head'), squash: this.q('.c-squash'), pupils: this.q('.c-pupils') };
      this.dress(opts.st || 0);
      this.mouth('smile');
      this.draw();
    }
    dress(st, color) {
      this.svg.style.setProperty('--c', color || COLORS[st]);
      this.q('.c-hat').innerHTML = HATS[st];
      return this;
    }
    mouth(kind) { if (this.kind !== kind) { this.kind = kind; this.q('.c-mouth').innerHTML = MOUTHS[kind]; } return this; }
    boxed(on) { this.svg.classList.toggle('boxed', on); return this; }
    stretch(h, instant) {
      this.to = h;
      if (instant || reduce) { this.h = h; this.v = 0; this.draw(); } else wake(this);
      return this;
    }
    hop(kind = 'hop') { const a = this.q('.c-all'); a.classList.remove('hop', 'shake'); void a.getBoundingClientRect(); a.classList.add(kind); return this; }
    // part: 'high' (head), 'low' (belly) or 'both'
    sing(part) {
      if (part !== 'low') { this.v += 5; wake(this); }
      if (part !== 'high') { const b = this.q('.c-cone'); b.classList.remove('thump'); void b.getBoundingClientRect(); b.classList.add('thump'); }
      this.mouth(part === 'low' ? 'smile' : 'sing');
      return this;
    }
    flags(list) {
      this.q('.flags').innerHTML = list.map(({ st, text, color, side }) => {
        const y = headY(st), w = text.length * 9.4 + 22, x = side === 'l' ? CX - 62 - w : CX + 62;
        return `<g class="flag"><path d="M${side === 'l' ? CX - 62 : CX + 62} ${y}H${side === 'l' ? CX - 46 : CX + 46}" stroke="${INK}" stroke-width="4"/>
          <rect x="${x + 3}" y="${y - 13}" width="${w}" height="32" rx="8" fill="${INK}"/><rect x="${x}" y="${y - 17}" width="${w}" height="32" rx="8" fill="${color}" stroke="${INK}" stroke-width="3"/>
          <text x="${x + w / 2}" y="${y + 5}" text-anchor="middle">${text}</text></g>`;
      }).join('');
    }
    step() {
      this.v += (this.to - this.h) * 0.16;
      this.v *= 0.8;
      this.h += this.v * 0.55;
      if (Math.abs(this.v) < 0.004 && Math.abs(this.to - this.h) < 0.004) { this.h = this.to; this.v = 0; live.delete(this); }
      this.draw();
    }
    draw() {
      const y = headY(this.h), top = y + 20, bottom = GROUND - 62;
      const p = this.parts;
      p.neck.setAttribute('y', Math.min(top, bottom));
      p.neck.setAttribute('height', Math.max(0, bottom - top));
      // One ring per semitone, spread evenly along the neck.
      const n = Math.round(this.to), a = y + 32, b = GROUND - 66;
      let d = '';
      for (let i = 1; i < n; i++) { const ry = b + (a - b) * i / n; if (ry > a + 2) d += `M${CX - 15} ${ry}q15 6 30 0`; }
      p.rings.setAttribute('d', d);
      p.head.setAttribute('transform', `translate(${CX} ${y})`);
      const k = Math.max(-0.22, Math.min(0.22, this.v * 0.09));
      p.squash.setAttribute('transform', `scale(${1 - k} ${1 + k})`);
    }
    look() {
      if (!mouse || !this.svg.isConnected) return;
      const r = this.parts.head.getBoundingClientRect();
      if (!r.width || r.bottom < -50 || r.top > innerHeight + 50) return;
      const dx = mouse.x - (r.left + r.width / 2), dy = mouse.y - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1;
      const m = Math.min(5.5, d / 20);
      this.parts.pupils.setAttribute('transform', `translate(${dx / d * m} ${dy / d * m})`);
    }
  }

  // Every creature on screen watches the pointer.
  const watchers = new Set();
  let looking = false;
  addEventListener('pointermove', (e) => {
    mouse = { x: e.clientX, y: e.clientY };
    if (looking) return;
    looking = true;
    requestAnimationFrame(() => { looking = false; watchers.forEach((k) => (k.svg.isConnected ? k.look() : watchers.delete(k))); });
  }, { passive: true });

  function make(host, opts) { const k = new Creature(host, opts); watchers.add(k); return k; }
  // Turns a pointer position into semitones on a ruler drawing.
  function heightAt(k, clientY) {
    const r = k.svg.getBoundingClientRect(), vb = k.svg.viewBox.baseVal;
    const scale = Math.min(r.width / vb.width, r.height / vb.height);
    const y = vb.y + (clientY - r.top - (r.height - vb.height * scale) / 2) / scale;
    return (headY(0) - y) / UNIT;
  }

  // Where the head sits in a ruler drawing, as a percentage from the top.
  const headPct = (h) => (headY(h) + 32) / (GROUND + 38) * 100;

  window.Stretchy = { make, heightAt, headPct, NAMES, COLORS, reduce };
})();

/* Juice: 3D buttons, ticket confetti, pop-ups, the shutter between screens, counters, gig sounds. */
(function () {
  'use strict';
  const A = window.PPAudio, S = window.PPStore;
  const $ = (id) => document.getElementById(id);
  const reduce = Curves.reduce;

  /* ------------------------- 3D push buttons ------------------------- */
  // Three layers, after Josh Comeau's "3D button": shadow, edge, and a front
  // that lifts on hover and drops the moment you press.
  function dressPush(b) {
    const inner = b.innerHTML;
    b.innerHTML = `<span class="p-sh"></span><span class="p-edge"></span><span class="p-front">${inner}</span>`;
    return b;
  }
  const setPush = (b, html) => { b.querySelector('.p-front').innerHTML = html; };

  /* ------------------------- Confetti: torn tickets and halftone dots ------------------------- */
  const canvas = $('fx'), g = canvas.getContext('2d');
  const COLORS = ['#ff5a1f', '#ffa9d6', '#c9b8ff', '#ffffff', '#12a077'];
  let parts = [], raf = 0, dpr = 1, lastT = 0;
  function size() { dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; }
  addEventListener('resize', size); size();
  function add(x, y, vx, vy, r, life) {
    if (parts.length > 420) return;
    parts.push({ x, y, vx, vy, r, life, age: 0, a: Math.random() * 6, va: (Math.random() - 0.5) * 8, f: Math.random() * 6, vf: 4 + Math.random() * 9, dot: Math.random() < 0.28, c: COLORS[Math.random() * 5 | 0] });
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function burst(x, y, n = 24, power = 560, r = 10) {
    if (reduce) return;
    for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random(), v = power * (0.35 + Math.random()); add(x, y, Math.cos(a) * v, Math.sin(a) * v, r * (0.6 + Math.random() * 0.8), 1 + Math.random() * 0.8); }
  }
  // Tickets falling from the ceiling.
  function drop(n = 80) {
    if (reduce) return;
    for (let i = 0; i < n; i++) add(Math.random() * innerWidth, -30 - Math.random() * innerHeight * 0.7, (Math.random() - 0.5) * 160, 180 + Math.random() * 260, 9 + Math.random() * 9, 2.4 + Math.random() * 1.400);
  }
  function tick(now) {
    const dt = Math.min(0.04, (now - lastT) / 1000); lastT = now;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
    parts = parts.filter((p) => (p.age += dt) < p.life && p.y < innerHeight + 60);
    g.strokeStyle = '#170f14'; g.lineWidth = 2.5;
    for (const p of parts) {
      p.vy += 1100 * dt; p.vx *= 1 - 1.3 * dt; p.vy *= 1 - 1.5 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; p.f += p.vf * dt;
      const k = Math.min(1, (p.life - p.age) * 4);
      g.setTransform(dpr * k, 0, 0, dpr * k, p.x * dpr, p.y * dpr); g.rotate(p.a);
      if (!p.dot) g.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(p.f)));
      g.beginPath(); if (p.dot) g.arc(0, 0, p.r * 0.55, 0, 7); else g.rect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
      g.fillStyle = p.c; g.fill(); g.stroke();
    }
    raf = parts.length ? requestAnimationFrame(tick) : 0;
  }

  /* ------------------------- Small effects ------------------------- */
  function popup(text, x, y, cls = '') {
    const e = document.createElement('div');
    e.className = 'popup ' + cls; e.textContent = text;
    e.style.left = Math.max(80, Math.min(innerWidth - 80, x)) + 'px'; e.style.top = y + 'px';
    document.body.appendChild(e); setTimeout(() => e.remove(), 1200);
  }
  function kick(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const counting = new WeakMap();
  function count(el, to, ms = 600) {
    const from = counting.get(el) || 0, t0 = performance.now();
    counting.set(el, to);
    if (reduce) { el.textContent = to.toLocaleString(); return; }
    (function step(now) {
      if (counting.get(el) !== to) return;
      const k = Math.min(1, Math.max(0, (now - t0) / ms)), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(from + (to - from) * e).toLocaleString();
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  const resetCount = (el, v = 0) => { counting.set(el, v); el.textContent = v.toLocaleString(); };
  let toastT = 0;
  function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

  /* ------------------------- Changing screens: a shutter drops, then lifts ------------------------- */
  let homeScroll = 0, screen = 'home', moving = Promise.resolve();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function swap(id) {
    if (screen === 'home') homeScroll = scrollY;
    screen = id;
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    document.documentElement.classList.toggle('locked', id === 'game');
    scrollTo({ top: id === 'home' ? homeScroll : 0, behavior: 'instant' });
  }
  function go(id, before) {
    moving = moving.then(async () => {
      if (reduce) { if (before) before(); swap(id); return; }
      const s = $('shut'); s.className = 'in';
      for (let i = 0; i < 5; i++) A.blip(90 - i * 6, 0.16 + i * 0.05, 0.1, { type: 'triangle', vol: 0.5, to: 50 });
      await wait(560);
      if (before) before();
      swap(id);
      await wait(60);
      s.className = 'out';
      setTimeout(() => { if (s.className === 'out') s.className = ''; }, 620);
      await wait(240);
    });
    return moving;
  }

  /* ------------------------- Gig sounds ------------------------- */
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const up = (m, lo) => { while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; };
  const kickDrum = (at, vol = 0.9) => A.blip(150, at, 0.24, { vol, to: 42 });
  const clap = (at, vol = 0.5) => [0, 0.012, 0.024].forEach((d) => A.noise(at + d, d ? 0.14 : 0.03, { vol, freq: 1700, q: 0.9 }));
  const hat = (at, vol = 0.18) => A.noise(at, 0.05, { vol, freq: 9000, type: 'highpass' });
  const stab = (root, chord, at, len, vol = 0.12) => chord.forEach((s) => { A.blip(hz(root + s), at, len, { type: 'sawtooth', vol: vol * 0.55 }); A.blip(hz(root + s), at, len, { type: 'square', vol: vol * 0.45 }); });
  const cheer = (at, len, vol) => { [700, 1200, 2100].forEach((f, i) => A.noise(at + i * 0.05, len, { vol: vol * (1 - i * 0.2), freq: f, q: 1.1 })); };
  const sound = {
    press: () => { A.blip(190, 0, 0.06, { type: 'triangle', vol: 0.4, to: 80 }); hat(0, 0.08); },
    pop: () => clap(0, 0.3),
    // A clap and a chord stab in tune with the note just heard, climbing with the streak.
    right(streak, note) {
      const k = [0, 2, 4, 5, 7, 9, 11, 12][Math.min(streak - 1, 7)], r = up(note, 60) + k;
      kickDrum(0, 0.7); clap(0.02, 0.4); stab(r, [0, 4, 7, 12], 0.02, 0.3); stab(r + 12, [0, 4, 7], 0.17, 0.4, 0.09);
    },
    wrong() { A.noise(0, 0.16, { vol: 0.35, freq: 1400, q: 3 }); A.blip(320, 0, 0.14, { type: 'sawtooth', vol: 0.16, to: 90 }); A.blip(110, 0.13, 0.35, { type: 'square', vol: 0.13, to: 70 }); },
    streak(level) {
      for (let i = 0; i < 6; i++) A.noise(i * 0.055, 0.07, { vol: 0.14 + i * 0.05, freq: 2200, q: 0.6 });
      const t = 0.34, steps = [0, 5, 7, 12, 17, 19];
      kickDrum(t); clap(t, 0.6);
      for (let i = 0; i < Math.min(6, 2 + level); i++) { stab(60 + steps[i], [0, 4, 7], t + i * 0.13, 0.28, 0.13); hat(t + i * 0.13); if (i % 2) clap(t + i * 0.13, 0.35); else kickDrum(t + i * 0.13, 0.7); }
      cheer(t, 0.9 + level * 0.25, 0.1 + level * 0.035);
    },
    finish(good) { kickDrum(0); stab(55, good ? [0, 7, 12, 16] : [0, 7, 10], 0, 0.5); stab(good ? 60 : 53, [0, 4, 7, 12], 0.3, 1, 0.14); clap(0.3); if (good) cheer(0.3, 2, 0.24); },
    tick: () => hat(0, 0.22),
    level() { [0, 4, 7, 12].forEach((s, i) => stab(60 + s, [0, 7], i * 0.1, 0.3)); clap(0.4); cheer(0.3, 1.2, 0.15); },
  };

  A.sfxOn = S.get('sfx', true);
  function syncSfx() {
    const b = $('btn-sfx'); b.setAttribute('aria-pressed', A.sfxOn); b.title = A.sfxOn ? 'Reward sounds are on' : 'Reward sounds are off';
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l6 5V4L8 9z"/>${A.sfxOn ? '<path d="M18 8v8"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>`;
  }
  $('btn-sfx').onclick = () => { A.sfxOn = !A.sfxOn; S.set('sfx', A.sfxOn); syncSfx(); A.resume().then(sound.pop); };
  syncSfx();
  document.querySelectorAll('.push').forEach(dressPush);

  window.FX = { $, dressPush, setPush, burst, drop, popup, kick, center, count, resetCount, toast, go, wait, sound, reduce, screen: () => screen };
})();

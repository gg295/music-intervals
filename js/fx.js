/* Juice: 3D buttons, confetti, pop-ups, screen wipes, counters, reward sounds. */
(function () {
  'use strict';
  const A = window.PPAudio, S = window.PPStore;
  const $ = (id) => document.getElementById(id);
  const reduce = Stretchy.reduce;
  const COLORS = ['#ff6f61', '#ffc72e', '#3fdba4', '#45cdf0', '#9a7bff', '#ff9fd0', '#ffffff'];

  /* ------------------------- 3D push buttons ------------------------- */
  // Three layers, after Josh Comeau's "3D button": a soft shadow, a dark edge
  // and a front that lifts on hover and sinks the moment you press.
  function dressPush(b) {
    if (b.firstElementChild && b.firstElementChild.className === 'p-sh') return b;
    const inner = b.innerHTML;
    b.innerHTML = `<span class="p-sh"></span><span class="p-edge"></span><span class="p-front">${inner}</span>`;
    return b;
  }
  const setPush = (b, html) => { b.querySelector('.p-front').innerHTML = html; };

  /* ------------------------- Confetti ------------------------- */
  const canvas = $('fx'), g = canvas.getContext('2d');
  let parts = [], raf = 0, dpr = 1, lastT = 0;
  function size() { dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; }
  addEventListener('resize', size); size();

  const SHAPES = {
    star(r) { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.48 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); },
    dot(r) { g.arc(0, 0, r * 0.7, 0, 7); },
    slab(r) { g.rect(-r, -r * 0.45, r * 2, r * 0.9); },
    tri(r) { g.moveTo(0, -r); g.lineTo(r, r * 0.8); g.lineTo(-r, r * 0.8); g.closePath(); },
    note(r) { g.ellipse(-r * 0.3, r * 0.7, r * 0.6, r * 0.45, -0.4, 0, 7); g.rect(r * 0.15, -r, r * 0.3, r * 1.7); },
  };
  const KINDS = Object.keys(SHAPES);
  function add(x, y, vx, vy, r, life) {
    if (parts.length > 420) return;
    parts.push({ x, y, vx, vy, r, life, age: 0, a: Math.random() * 6, va: (Math.random() - 0.5) * 9, k: KINDS[Math.random() * 5 | 0], c: COLORS[Math.random() * 7 | 0] });
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function burst(x, y, n = 24, power = 520, r = 9) {
    if (reduce) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = power * (0.3 + Math.random()); add(x, y, Math.cos(a) * v, Math.sin(a) * v - power * 0.35, r * (0.6 + Math.random() * 0.9), 0.9 + Math.random() * 0.8); }
  }
  function cannons(n = 60) {
    if (reduce) return;
    for (let i = 0; i < n; i++) { const left = i % 2, v = 700 + Math.random() * 700, a = (left ? -1.15 : -1.99) + (Math.random() - 0.5) * 0.6; add(left ? 0 : innerWidth, innerHeight, Math.cos(a) * v, Math.sin(a) * v, 8 + Math.random() * 9, 2 + Math.random()); }
  }
  function tick(now) {
    const dt = Math.min(0.04, (now - lastT) / 1000); lastT = now;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
    parts = parts.filter((p) => (p.age += dt) < p.life && p.y < innerHeight + 60);
    g.strokeStyle = '#15131f'; g.lineWidth = 2.5; g.lineJoin = 'round';
    for (const p of parts) {
      p.vy += 1500 * dt; p.vx *= 1 - 1.4 * dt; p.vy *= 1 - 0.8 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      const k = Math.min(1, (p.life - p.age) * 4);
      g.setTransform(dpr * k, 0, 0, dpr * k, p.x * dpr, p.y * dpr); g.rotate(p.a);
      g.beginPath(); SHAPES[p.k](p.r); g.fillStyle = p.c; g.stroke(); g.fill();
    }
    raf = parts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) g.clearRect(-9999, -9999, 99999, 99999);
  }

  /* ------------------------- Small effects ------------------------- */
  function popup(text, x, y, cls = '') {
    const e = document.createElement('div');
    e.className = 'popup ' + cls; e.textContent = text;
    e.style.left = Math.max(70, Math.min(innerWidth - 70, x)) + 'px'; e.style.top = y + 'px';
    document.body.appendChild(e);
    setTimeout(() => e.remove(), 1200);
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
  function resetCount(el, v = 0) { counting.set(el, v); el.textContent = v.toLocaleString(); }

  let toastT = 0;
  function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

  /* ------------------------- Changing screens ------------------------- */
  let at = innerWidth / 2, atY = innerHeight / 2;
  addEventListener('pointerdown', (e) => { at = e.clientX; atY = e.clientY; }, { passive: true, capture: true });
  let homeScroll = 0, screen = 'home', moving = Promise.resolve();
  function swap(id, top) {
    if (screen === 'home') homeScroll = scrollY;
    screen = id;
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    document.documentElement.classList.toggle('locked', id === 'game');
    scrollTo({ top: id === 'home' && !top ? homeScroll : 0, behavior: 'instant' });
  }
  // Three rings of colour close in from where you clicked, the page changes, they open again.
  function go(id, before, top) {
    moving = moving.then(async () => {
      if (reduce) { if (before) before(); swap(id, top); return; }
      const iris = $('iris');
      iris.style.setProperty('--x', at + 'px'); iris.style.setProperty('--y', atY + 'px');
      iris.className = 'in';
      swoosh();
      await new Promise((r) => setTimeout(r, 620));
      if (before) before();
      swap(id, top);
      iris.className = 'out';
      setTimeout(() => { if (iris.className === 'out') iris.className = ''; }, 600);
      await new Promise((r) => setTimeout(r, 260));
    });
    return moving;
  }

  /* ------------------------- Reward sounds ------------------------- */
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const up = (m, lo = 72) => { while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; };
  function swoosh() { A.noise(0, 0.5, { vol: 0.16, freq: 900, q: 0.5 }); A.blip(180, 0, 0.4, { type: 'sine', vol: 0.2, to: 720 }); }
  const sound = {
    pop: () => A.blip(420, 0, 0.09, { type: 'sine', vol: 0.35, to: 820 }),
    press: () => A.blip(260, 0, 0.07, { type: 'triangle', vol: 0.3, to: 150 }),
    // Rings in tune with the note just heard, and climbs as the streak grows.
    right(streak, note) {
      const climb = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], k = climb[Math.min(streak - 1, 10)], b = up(note);
      A.blip(300, 0, 0.08, { vol: 0.4, to: 900 });
      [0, 4, 7].forEach((s, i) => A.blip(hz(b + k + s), 0.04 + i * 0.055, 0.32, { type: 'triangle', vol: 0.34 }));
      A.blip(hz(b + k + 12), 0.2, 0.5, { vol: 0.16 });
    },
    wrong() { A.blip(300, 0, 0.16, { type: 'triangle', vol: 0.35, to: 170 }); A.blip(220, 0.15, 0.32, { type: 'triangle', vol: 0.35, to: 104 }); },
    streak(level) {
      const steps = [0, 4, 7, 12, 16, 19, 24, 28, 31], n = 3 + level;
      for (let i = 0; i < n; i++) { const f = hz(72 + steps[i]); A.blip(f, i * 0.07, 0.3, { type: 'square', vol: 0.1 }); A.blip(f, i * 0.07, 0.5, { type: 'triangle', vol: 0.3 }); }
      A.blip(120, 0, 0.35, { vol: 0.8, to: 45 });
      A.noise(0, 0.25, { vol: 0.3, freq: 5000 });
      if (level >= 2) [0, 4, 7, 12].forEach((s) => A.blip(hz(84 + s), n * 0.07, 1, { type: 'triangle', vol: 0.15 }));
      if (level >= 4) for (let i = 0; i < 14; i++) A.blip(1800 + Math.random() * 2600, 0.5 + i * 0.05, 0.15, { vol: 0.08 });
    },
    finish(good) { (good ? [0, 4, 7, 12, 16] : [0, 3, 7, 10]).forEach((s, i) => A.blip(hz(67 + s), 0.1 + i * 0.11, 0.6, { type: 'triangle', vol: 0.32 })); },
    tick: (k) => A.blip(500 + k * 700, 0, 0.05, { type: 'triangle', vol: 0.16 }),
    level() { [0, 7, 12, 16, 19, 24].forEach((s, i) => { A.blip(hz(67 + s), i * 0.08, 0.45, { type: 'square', vol: 0.09 }); A.blip(hz(67 + s), i * 0.08, 0.6, { type: 'triangle', vol: 0.28 }); }); },
  };

  A.sfxOn = S.get('sfx', true);
  function syncSfx() {
    const b = $('btn-sfx'); b.setAttribute('aria-pressed', A.sfxOn); b.title = A.sfxOn ? 'Reward sounds are on' : 'Reward sounds are off';
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l6 5V4L8 9z"/>${A.sfxOn ? '<path d="M17.500 8.500a5 5 0 010 7"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>`;
  }
  $('btn-sfx').onclick = () => { A.sfxOn = !A.sfxOn; S.set('sfx', A.sfxOn); syncSfx(); A.resume().then(() => sound.pop()); };
  syncSfx();
  document.querySelectorAll('.push').forEach(dressPush);

  window.FX = { $, dressPush, setPush, burst, cannons, popup, kick, center, count, resetCount, toast, go, sound, reduce, screen: () => screen, forgetScroll: () => { homeScroll = 0; } };
})();

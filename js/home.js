/* The home page. Page one: instruments, interval mode, and the three ways to play.
   Page two: the wall and the numbers. */
(function () {
  'use strict';
  const { INTERVALS, INSTRUMENTS, MODES, noteName, sharedRange } = window.PP;
  const A = window.PPAudio, S = window.PPStore;
  const { $, kick, center, burst, sound, reduce } = window.FX;
  const list = (names, and = ' + ') => (names.length < 2 ? names[0] : names.slice(0, -1).join(', ') + and + names[names.length - 1]);

  // Get the piano ready in the background the first time someone touches the page.
  addEventListener('pointerdown', () => { A.resume().then(() => A.loadInstrument('piano')).catch(() => {}); }, { once: true, capture: true });

  /* ------------------------- The shape behind Classic wanders through the intervals ------------------------- */
  const curve = new Curves.Curve($('hero-curve'), { k: innerWidth < 800 ? 0.6 : 1.1 });
  curve.show(7);
  if (!reduce) (function tour(i) {
    setTimeout(() => { if (scrollY < innerHeight && FX.screen() === 'home' && !document.hidden) curve.show([4, 12, 5, 9, 3, 7][i % 6]); tour(i + 1); }, 3400);
  })(0);
  new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? curve.wake() : curve.sleep()))).observe($('hero-curve'));
  $('play').addEventListener('pointerdown', () => { const [x, y] = center($('play')); burst(x, y, 34, 760, 12); });

  /* ------------------------- Instruments: the panel shows who plays, the picker grows out of it ------------------------- */
  const picker = $('picker'), sheet = $('pick-sheet'), opener = $('who-open');
  INSTRUMENTS.forEach((inst) => {
    const b = document.createElement('button');
    b.className = 'inst'; b.dataset.id = inst.id; b.setAttribute('role', 'checkbox');
    b.innerHTML = `<span class="tick"><svg viewBox="0 0 24 24"><path d="M5 13l5 5L20 6"/></svg></span>${ICONS[inst.id]}<b>${inst.name}</b><small>${noteName(inst.lo)} to ${noteName(inst.hi)}</small>`;
    b.onclick = () => {
      if (S.toggleInstrument(inst.id)) { A.resume().then(() => { sound.pop(); taste(inst.id); }); kick(b, 'wob'); sync(); return; }
      kick(b, 'nope'); A.resume().then(sound.wrong);
      FX.toast(S.settings().instruments.includes(inst.id) ? 'Somebody has to play. Keep at least one.' : `${inst.name} doesn’t share a full octave with the others you picked.`);
    };
    $('band-grid').appendChild(b);
  });
  async function taste(id) {
    if (!S.settings().instruments.includes(id)) return;
    try { await A.loadInstrument(id); } catch (e) { return; }
    if (FX.screen() !== 'home') return;
    const { lo, hi } = PP.instrument(id), m = Math.round((lo + hi) / 2);
    A.playInterval({ inst: id, midi: m }, { inst: id, midi: m + 7 }, true);
  }
  // The part of the sheet that covers the closed panel, as a clip.
  function panelClip() {
    const s = sheet.getBoundingClientRect(), o = opener.getBoundingClientRect(), px = (n) => Math.max(0, n).toFixed(1) + 'px';
    return `inset(${px(o.top - s.top)} ${px(s.right - o.right)} ${px(s.bottom - o.bottom)} ${px(o.left - s.left)})`;
  }
  let shown = false;
  function openPicker() {
    if (shown) return;
    shown = true; picker.hidden = false; picker.classList.add('on'); $('home').inert = true; sheet.scrollTop = 0;
    document.documentElement.classList.add('locked'); opener.setAttribute('aria-expanded', true);
    if (!reduce) {
      sheet.animate([{ clipPath: panelClip() }, { clipPath: 'inset(-20px)' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.2,1)' });
      document.querySelectorAll('.inst').forEach((b, i) => b.animate([{ opacity: 0, transform: 'translateY(40px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 60 + i * 28, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' }));
    }
    A.resume().then(sound.pop); $('pick-h').focus({ preventScroll: true });
  }
  async function closePicker() {
    if (!shown) return;
    shown = false; picker.classList.remove('on'); $('home').inert = false;
    document.documentElement.classList.remove('locked'); opener.setAttribute('aria-expanded', false);
    if (!reduce) await sheet.animate([{ clipPath: 'inset(-20px)' }, { clipPath: panelClip() }], { duration: 260, easing: 'cubic-bezier(.5,0,.2,1)' }).finished;
    if (shown) return;
    picker.hidden = true; opener.focus({ preventScroll: true }); if (!reduce) kick($('who-now'), 'land');
  }
  opener.onclick = openPicker; $('pick-ok').onclick = closePicker;
  picker.addEventListener('click', (e) => { if (e.target === picker) closePicker(); });
  addEventListener('keydown', (e) => {
    if (!shown) return;
    if (e.key === 'Escape') { e.preventDefault(); closePicker(); }
  });

  /* ------------------------- Interval mode: strips that open up ------------------------- */
  // Each strip is a tiny piano roll: [when, how high, how long].
  const ROLL = { up: [[0, 1, 1], [1, 0, 1]], down: [[0, 0, 1], [1, 1, 1]], updown: [[0, 1, 1], [1, 0, 1], [2, 0, 1], [3, 1, 1]], chord: [[0, 0, 2], [0, 1, 2]], random: [[0, 1, 1], [1, 0, 1], [2, 0, 1], [3, 1, 1], [4, 0, 1], [4, 1, 1]] };
  MODES.forEach((m) => {
    const b = document.createElement('button'), r = ROLL[m.id], len = Math.max(...r.map(([t, , d]) => t + d));
    b.className = 'mode'; b.dataset.id = m.id; b.setAttribute('role', 'radio');
    b.innerHTML = `<span class="roll" aria-hidden="true">${r.map(([t, y, d]) => `<i style="left:${t / len * 100}%;top:${y ? 58 : 8}%;width:calc(${d / len * 100}% - 8px);--t:${t}"></i>`).join('')}</span><b>${m.name}</b><small>${m.hint}</small>`;
    b.onclick = () => { S.set('mode', m.id); sync(); A.resume().then(() => { sound.pop();
      r.forEach(([t, y, d]) => A.touchNote(y ? 60 : 67, 0.1 + t * 0.34, d * 0.34 + 0.2)); }); };
    $('modes').appendChild(b);
  });

  const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
  function sync() {
    const { instruments, mode } = S.settings();
    document.querySelectorAll('.inst').forEach((b) => {
      const on = instruments.includes(b.dataset.id), off = !on && !S.canAdd(b.dataset.id);
      b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.classList.toggle('off', off); b.setAttribute('aria-disabled', off);
    });
    document.querySelectorAll('.mode').forEach((b) => { const on = b.dataset.id === mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    const r = sharedRange(instruments), names = instruments.map((id) => PP.instrument(id).name), n = instruments.length;
    $('range').innerHTML = `<p><b>${noteName(r.lo)} to ${noteName(r.hi)}</b> ${n > 1 ? 'is the range they share. Two of them play each question.' : 'is in play. Add more instruments for duets.'}</p>
      <div class="kb" aria-hidden="true">${Array.from({ length: 88 }, (_, i) => i + 21).map((m) => `<i class="${isBlack(m) ? 'bk ' : ''}${m >= r.lo && m <= r.hi ? 'in' : ''}"></i>`).join('')}</div>`;
    $('who-now').className = `who n${Math.min(n, 5)}`;
    $('who-now').innerHTML = instruments.map((id, i) => `<span class="w" style="--i:${i}">${ICONS[id]}<b>${PP.instrument(id).name}</b></span>`).join('');
    $('classic-line').textContent = `${n > 3 ? n + ' instruments' : list(names)}, ${MODES.find((m) => m.id === mode).name.toLowerCase()}. 20 rounds, all twelve intervals.`;
  }

  /* ------------------------- The wall ------------------------- */
  const INKS = ['', ['#ff5a1f', '#fff'], ['#ffa9d6', '#ff5a1f'], ['#c9b8ff', '#12a077'], ['#ff5a1f', '#ffa9d6'], ['#12a077', '#ffa9d6'], ['#0c6b50', '#ff5a1f'],
    ['#c9b8ff', '#ff5a1f'], ['#ffa9d6', '#12a077'], ['#ff5a1f', '#c9b8ff'], ['#12a077', '#fff'], ['#c9b8ff', '#ffa9d6'], ['#fff', '#ff5a1f']];
  // stage 0 line art, 1 the line gets colour, 2 the paper too, 3 halftone dots, 4 sold out
  function poster(st, stage) {
    const iv = PP.interval(st), [bg, line] = INKS[st];
    return `<span class="ps s${stage} n${st}" style="--bg:${bg};--ln:${line}"><span class="ps-top"><i>${iv.short}</i><i>${iv.ratio.join(':')}</i></span>${Curves.still(st, { k: 0.44 })}<b>${iv.name}</b>${stage === 4 ? '<em>Sold out</em>' : ''}</span>`;
  }
  let chosen = 7;
  INTERVALS.forEach((iv) => {
    const b = document.createElement('button');
    b.className = 'po'; b.setAttribute('aria-label', `${iv.name}, hear it`);
    b.style.setProperty('--tilt', [-2, 1.4, -0.8, 2.2, -1.5, 1][iv.st % 6] + 'deg');
    b.onclick = () => { A.resume(); hear(iv.st, 'up'); };
    $('posters').appendChild(b);
  });
  function hear(st, how) {
    chosen = st; A.stopAll();
    if (how === 'chord') { A.touchNote(60, 0, 1.5); A.touchNote(60 + st, 0, 1.5); }
    else { A.touchNote(how === 'up' ? 60 : 60 + st); A.touchNote(how === 'up' ? 60 + st : 60, 0.6, 1.1); }
    about(); kick($('posters').children[st - 1], 'thud');
  }
  function about() {
    const iv = PP.interval(chosen), t = S.summarize().intervals[chosen - 1];
    [...$('posters').children].forEach((b, i) => b.classList.toggle('on', i === chosen - 1));
    $('about').innerHTML = `<div class="ab-n"><h3>${iv.name}</h3><p>Starts like <b>${iv.hook}</b></p></div><p>${t.n ? `You get it <b>${S.pct(t.ok, t.n)}%</b> of the time` : 'Not heard in a set yet'}<small>${S.nextStage(chosen).replace('level up', 'add ink').replace('Mastered', 'Sold out. Nothing left to prove.')}</small></p>
      <div class="ab-b"><button class="btn" data-how="up">Up</button><button class="btn" data-how="down">Down</button><button class="btn" data-how="chord">Together</button></div>`;
    $('about').querySelectorAll('.btn').forEach((b) => { b.onclick = () => hear(chosen, b.dataset.how); });
  }

  /* ------------------------- Everything that depends on saved progress ------------------------- */
  const flap = (n, width) => `<span class="fl" role="img" aria-label="${n.toLocaleString()}">${String(n).padStart(width, ' ').split('').map((c, i) => `<i style="--i:${i}">${c === ' ' ? '' : c}</i>`).join('')}</span>`;
  function refresh() {
    sync();
    const s = S.summarize(), lv = S.levelInfo(), d = S.dayStreak(), best = S.get('best', null);
    $('level').textContent = `Level ${lv.level}, ${lv.title}`;
    $('classic-best').textContent = best ? `${best.points.toLocaleString()} to beat` : '';
    [...$('posters').children].forEach((b, i) => { b.innerHTML = poster(i + 1, S.stageOf(i + 1)); });
    about();
    $('flaps').innerHTML = [[s.n, Math.max(3, String(s.n).length), 'intervals named'], [S.pct(s.ok, s.n), 3, 'percent right'], [best ? best.points : 0, 4, best ? 'points, your best' : 'points to beat']].map(([n, w, t]) => `<div style="flex-grow:${w}">${flap(n, w)}<p>${t}</p></div>`).join('');
    $('mixer').setAttribute('aria-label', 'How often you get each interval right. Opens every statistic.');
    $('mixer').innerHTML = `<span class="chans">${s.intervals.map((t) => { const p = S.pct(t.ok, t.n), lit = Math.round(p / 10); return `<span class="ch"><em>${t.n ? p : '–'}</em><span>${Array.from({ length: 10 }, (_, i) => `<i class="${9 - i < lit ? 'lit' : ''}"></i>`).join('')}</span><b>${t.item.short}</b></span>`; }).join('')}</span><span class="mx-t">${s.n ? 'Percent right, by interval' : 'Play a game and this fills up'}</span>`;
    $('week').innerHTML = d.week.map((x) => `<span class="${x.on ? 'on' : ''}${x.today ? ' today' : ''}">${x.label}</span>`).join('');
    $('week-line').innerHTML = d.n ? `<b>${d.n} day${d.n > 1 ? 's' : ''} running.</b> ${d.today ? 'Today is punched.' : 'Play today to keep it going.'}` : '<b>No run going yet.</b> Finish a game to start one.';
    const { worst } = S.extremes(s.intervals, 3);
    $('worst').innerHTML = (worst.length ? worst.map((t) => t.item.short) : ['?', '?', '?']).map((t, i) => `<i style="--i:${i}">${t}</i>`).join('');
    $('weak-line').textContent = worst.length ? `Heavy on ${list(worst.map((t) => t.item.name.toLowerCase()), ' and ')}.` : 'Plays more of whatever you miss most.';
    const mix = PPGame.dailySetup();
    $('daily-line').textContent = `${list(mix.instruments.map((id) => PP.instrument(id).name))}, ${MODES.find((m) => m.id === mix.mode).name.toLowerCase()}. Gone at midnight.`;
    $('daily-acts').innerHTML = mix.instruments.map((id) => ICONS[id]).join('');
    $('daily-stub').innerHTML = S.dailyDone() ? '<b>✓</b>played' : '<b>×2</b>XP';
  }

  /* ------------------------- Scroll: posters stack up ------------------------- */
  const pans = [...document.querySelectorAll('.pan')].map((el) => ({ el, inn: el.firstElementChild, h: 0 }));
  function measure() { pans.forEach((p) => { p.h = p.el.offsetHeight; p.el.style.top = Math.min(0, innerHeight - p.h) + 'px'; }); stack(); }
  let due = false;
  function stack() {
    due = false;
    if (reduce || FX.screen() !== 'home') return;
    const y = pans.map((p) => p.el.getBoundingClientRect().top);
    pans.forEach((p, i) => {
      if (i === pans.length - 1) return;
      const k = Math.max(0, Math.min(1, 1 - y[i + 1] / innerHeight));
      p.el.style.visibility = k >= 1 && y[i + 1] <= 0 ? 'hidden' : '';
      p.inn.style.transform = k ? `scale(${1 - k * 0.07}) rotate(${(i % 2 ? 1 : -1) * k * 2}deg)` : '';
    });
  }
  addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(stack); } }, { passive: true });
  const ro = new ResizeObserver(measure); pans.forEach((p) => ro.observe(p.el)); addEventListener('resize', measure);
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.3 });
  document.querySelectorAll('h2,.flaps').forEach((e) => { if (e.closest('#home')) io.observe(e); });

  refresh();
  window.PPHome = { refresh, list, poster, flap, measure };
})();

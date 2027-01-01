/* The home page: playable hero, line-up poster, styles, tickets, the wall, box office. */
(function () {
  'use strict';
  const { INTERVALS, INSTRUMENTS, MODES, noteName, sharedRange } = window.PP;
  const A = window.PPAudio, S = window.PPStore;
  const { $, kick, center, burst, sound, reduce } = window.FX;
  const list = (names, and = ' + ') => (names.length < 2 ? names[0] : names.slice(0, -1).join(', ') + and + names[names.length - 1]);

  // Get the piano ready in the background the first time someone touches the page.
  addEventListener('pointerdown', () => { A.resume().then(() => A.loadInstrument('piano')).catch(() => {}); }, { once: true, capture: true });

  /* ------------------------- Hero: play a key, see its shape ------------------------- */
  const heroCurve = new Curves.Curve($('hero-curve'), { k: innerWidth < 800 ? 1 : 1.9 });
  let touched = false;
  function heroShow(st) {
    heroCurve.show(st);
    const iv = PP.interval(st);
    $('hero-name').innerHTML = `<b>${iv.name}</b>${iv.ratio.join(' : ')}`;
    kick($('hero-name'), 'in');
    heroKeys.all.forEach((b, i) => b.classList.toggle('hit', i === st));
  }
  const heroKeys = Keys.build($('hero-keys'), { root: '<b>C</b><span>Low note</span>', onKey(st) {
    touched = true; A.resume(); A.stopAll(); A.touchNote(60, 0, st ? 1.4 : 0.8);
    if (st) { A.touchNote(60 + st, 0.28, 1.200); heroShow(st); }
  } });
  heroShow(7);
  // Until someone plays it, the shape wanders through a few intervals.
  if (!reduce) (function tour(i) {
    setTimeout(() => { if (touched) return; if (scrollY < innerHeight && FX.screen() === 'home' && !document.hidden) heroShow([4, 12, 5, 9, 3, 7][i % 6]); tour(i + 1); }, 3400);
  })(0);
  new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? heroCurve.wake() : heroCurve.sleep()))).observe($('hero-curve'));

  /* ------------------------- Line-up: names on a festival poster ------------------------- */
  INSTRUMENTS.forEach((inst) => {
    const b = document.createElement('button');
    b.className = 'act'; b.dataset.id = inst.id; b.setAttribute('role', 'checkbox');
    b.innerHTML = `<b>${inst.name}</b><small>${noteName(inst.lo)} to ${noteName(inst.hi)}</small>`;
    b.onclick = () => {
      if (S.toggleInstrument(inst.id)) { A.resume().then(() => { sound.pop(); taste(inst.id); }); kick(b, 'stamp'); sync(); return; }
      kick(b, 'nope'); A.resume().then(sound.wrong);
      FX.toast(S.settings().instruments.includes(inst.id) ? 'Somebody has to play. Keep at least one act.' : `${inst.name} doesn’t share a full octave with tonight’s line-up.`);
    };
    $('bill').appendChild(b);
  });
  async function taste(id) {
    if (!S.settings().instruments.includes(id)) return;
    try { await A.loadInstrument(id); } catch (e) { return; }
    if (FX.screen() !== 'home') return;
    const { lo, hi } = PP.instrument(id), m = Math.round((lo + hi) / 2);
    A.playInterval({ inst: id, midi: m }, { inst: id, midi: m + 7 }, true);
  }

  /* ------------------------- Style: strips that open up ------------------------- */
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

  const pc = (m) => (m - 21) / 88 * 100;
  function sync() {
    const { instruments, mode } = S.settings();
    document.querySelectorAll('.act').forEach((b) => {
      const on = instruments.includes(b.dataset.id), off = !on && !S.canAdd(b.dataset.id);
      b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.classList.toggle('off', off); b.setAttribute('aria-disabled', off);
    });
    document.querySelectorAll('.mode').forEach((b) => { const on = b.dataset.id === mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    const r = sharedRange(instruments), names = instruments.map((id) => PP.instrument(id).name);
    $('range').innerHTML = `<div class="rg-rows">${instruments.map((id) => { const i = PP.instrument(id); return `<div><span>${i.name}</span><i style="--a:${pc(i.lo)}%;--b:${pc(i.hi + 1)}%"></i></div>`; }).join('')}<div class="sum"><span>In play</span><i style="--a:${pc(r.lo)}%;--b:${pc(r.hi + 1)}%"><b>${noteName(r.lo)} to ${noteName(r.hi)}</b></i></div></div>`;
    const style = MODES.find((m) => m.id === mode).name.toLowerCase();
    $('hero-setup').textContent = `Tonight: ${list(names)}, ${style}`;
    $('classic-line').textContent = `${list(names)}, ${style}. All twelve intervals come up.`;
  }

  /* ------------------------- The wall ------------------------- */
  const INKS = ['', ['#ff5a1f', '#fff'], ['#ffa9d6', '#ff5a1f'], ['#c9b8ff', '#12a077'], ['#ff5a1f', '#ffa9d6'], ['#12a077', '#ffa9d6'], ['#0c6b50', '#ff5a1f'],
    ['#c9b8ff', '#ff5a1f'], ['#ffa9d6', '#12a077'], ['#ff5a1f', '#c9b8ff'], ['#12a077', '#fff'], ['#c9b8ff', '#ffa9d6'], ['#fff', '#ff5a1f']];
  // stage 0 line art, 1 the line gets colour, 2 the paper too, 3 halftone dots, 4 sold out
  function poster(st, stage) {
    const iv = PP.interval(st), [bg, line] = INKS[st];
    return `<span class="ps s${stage} n${st}" style="--bg:${bg};--ln:${line}"><span class="ps-top"><i>${iv.short}</i><i>${iv.ratio.join(':')}</i></span>${Curves.still(st, { k: 0.62 })}<b>${iv.name}</b>${stage === 4 ? '<em>Sold out</em>' : ''}</span>`;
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
    $('about').innerHTML = `<h3>${iv.name}</h3><p>Starts like <b>${iv.hook}</b></p><p>${t.n ? `You get it <b>${S.pct(t.ok, t.n)}%</b> of the time` : 'Not heard in a set yet'}<small>${S.nextStage(chosen).replace('level up', 'add ink').replace('Mastered', 'Sold out. Nothing left to prove.')}</small></p>
      <div><button class="btn" data-how="up">Up</button><button class="btn" data-how="down">Down</button><button class="btn" data-how="chord">Together</button></div>`;
    $('about').querySelectorAll('.btn').forEach((b) => { b.onclick = () => hear(chosen, b.dataset.how); });
  }

  /* ------------------------- Box office ------------------------- */
  const flap = (n, width) => `<span class="fl" role="img" aria-label="${n.toLocaleString()}">${String(n).padStart(width, ' ').split('').map((c, i) => `<i style="--i:${i}">${c === ' ' ? '' : c}</i>`).join('')}</span>`;
  function refresh() {
    sync();
    const s = S.summarize(), lv = S.levelInfo(), d = S.dayStreak(), best = S.get('best', null);
    $('level').textContent = `Level ${lv.level}, ${lv.title}`;
    [...$('posters').children].forEach((b, i) => { b.innerHTML = poster(i + 1, S.stageOf(i + 1)); });
    about();
    $('flaps').innerHTML = [[s.n, 5, 'intervals named'], [S.pct(s.ok, s.n), 3, 'percent of them right'], [best ? best.points : 0, 5, best ? 'points, your best night' : 'points to beat. Set a record.']].map(([n, w, t]) => `<div>${flap(n, w)}<p>${t}</p></div>`).join('');
    $('week').innerHTML = d.week.map((x) => `<span class="${x.on ? 'on' : ''}${x.today ? ' today' : ''}">${x.label}</span>`).join('');
    $('week-line').innerHTML = d.n ? `<b>${d.n} night${d.n > 1 ? 's' : ''} running.</b> ${d.today ? 'Tonight’s ticket is punched.' : 'Play tonight to keep the run going.'}` : '<b>No run going yet.</b> Finish a set to punch tonight’s ticket.';
    $('classic-best').innerHTML = best ? `<b>${best.points.toLocaleString()}</b> to beat` : '<b>0</b> to beat. Easy.';
    const { best: top, worst } = S.extremes(s.intervals, 3);
    $('weak-line').textContent = worst.length ? `Heavy on ${list(worst.map((t) => t.item.name.toLowerCase()), ' and ')}, the ones you miss most.` : top.length ? 'Leans on whatever you miss most.' : 'Plays more of what you miss. Gets picky after a set or two.';
    const mix = PPGame.dailySetup();
    $('daily-line').textContent = `${list(mix.instruments.map((id) => PP.instrument(id).name))}, ${MODES.find((m) => m.id === mix.mode).name.toLowerCase()}. Gone at midnight.`;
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
  document.querySelectorAll('h1,h2,.flaps,.bill').forEach((e) => { if (e.closest('#home')) io.observe(e); });

  $('eq').innerHTML = Array.from({ length: 32 }, (_, i) => `<i style="--d:${-(i * 37 % 100) / 50}s;--s:${0.7 + (i * 53 % 70) / 100}s"></i>`).join('');
  refresh();
  window.PPHome = { refresh, list, poster, flap, measure };
})();

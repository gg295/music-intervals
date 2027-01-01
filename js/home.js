/* The long home page: stretchy toy, setup, cast, numbers, and the cable that ties it together. */
(function () {
  'use strict';
  const { INTERVALS, INSTRUMENTS, MODES, MODE_WORD, noteName, sharedRange } = window.PP;
  const A = window.PPAudio, S = window.PPStore;
  const { $, kick, center, burst, count, sound, reduce } = window.FX;

  // Get the piano ready in the background the first time someone touches the page.
  addEventListener('pointerdown', () => { A.resume().then(() => A.loadInstrument('piano')).catch(() => {}); }, { once: true, capture: true });

  const list = (names, and = ' + ') => (names.length < 2 ? names[0] : names.slice(0, -1).join(', ') + and + names[names.length - 1]);

  /* ------------------------- Hero: stretch the creature ------------------------- */
  const host = $('hero-creature'), say = $('hero-say');
  const hero = Stretchy.make(host, { st: 1, ruler: true, h: 1 });
  let heroSt = 1, drag = false, touched = false;
  function setHero(st, h = st, loud = true) {
    st = Math.max(1, Math.min(12, st));
    const changed = st !== heroSt;
    heroSt = st;
    hero.stretch(Math.max(0.6, Math.min(12.4, h)));
    if (changed) {
      hero.dress(st);
      if (loud) { A.touchNote(60 + st, 0, 0.5); hero.mouth('sing'); }
    }
    const iv = PP.interval(st);
    say.innerHTML = `<b>${iv.name}</b>${st} semitone${st > 1 ? 's' : ''}`;
    say.style.top = Stretchy.headPct(Math.max(1, Math.min(12, h))) + '%';
    host.setAttribute('aria-valuenow', st); host.setAttribute('aria-valuetext', iv.name);
  }
  function singHero() {
    A.touchNote(60); hero.sing('low');
    A.touchNote(60 + heroSt, 0.5, 1); setTimeout(() => hero.sing('high'), 500); setTimeout(() => hero.mouth('smile'), 1400);
  }
  host.addEventListener('pointerdown', (e) => {
    drag = touched = true; host.setPointerCapture(e.pointerId); host.classList.add('held');
    A.resume(); const h = Stretchy.heightAt(hero, e.clientY); setHero(Math.round(h), h);
  });
  host.addEventListener('pointermove', (e) => { if (drag) { const h = Stretchy.heightAt(hero, e.clientY); setHero(Math.round(h), h); } });
  const drop = () => { if (!drag) return; drag = false; host.classList.remove('held'); hero.stretch(heroSt); sound.pop(); singHero(); };
  host.addEventListener('pointerup', drop); host.addEventListener('pointercancel', drop);
  host.addEventListener('keydown', (e) => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); touched = true; A.resume(); setHero(heroSt + d); setTimeout(() => hero.mouth('smile'), 400); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); A.resume().then(singHero); }
  });
  setHero(reduce ? 7 : 1, undefined, false);
  // Until someone grabs it, it stretches through a few intervals on its own.
  if (!reduce) {
    const tour = [7, 4, 12, 3, 9, 5]; let i = 0;
    setTimeout(function next() {
      if (touched) return;
      if (scrollY < innerHeight && FX.screen() === 'home' && !document.hidden) setHero(tour[i++ % tour.length], undefined, false);
      setTimeout(next, 2600);
    }, 500);
  }

  /* ------------------------- Setup ------------------------- */
  $('ticker').innerHTML = [0, 1].map(() => `<span>${INTERVALS.map((i) => `<i style="--c:${Stretchy.COLORS[i.st]}"></i><b>${i.name}</b>`).join('')}</span>`).join('');

  INSTRUMENTS.forEach((inst, i) => {
    const b = document.createElement('button');
    b.className = 'inst pop'; b.dataset.id = inst.id; b.style.setProperty('--i', i % 5);
    b.setAttribute('role', 'checkbox');
    b.innerHTML = `<span class="tick"><svg viewBox="0 0 24 24"><path d="M5 13l5 5L20 6"/></svg></span>${ICONS[inst.id]}<b>${inst.name}</b><small>${noteName(inst.lo)} to ${noteName(inst.hi)}</small>`;
    b.onclick = () => {
      if (S.toggleInstrument(inst.id)) { kick(b, 'wob'); A.resume().then(() => { sound.pop(); taste(inst.id); }); sync(); return; }
      kick(b, 'nope'); A.resume().then(sound.wrong);
      FX.toast(S.settings().instruments.includes(inst.id) ? 'Keep at least one in the band.' : `${inst.name} doesn’t share a full octave with your band.`);
    };
    $('band-grid').appendChild(b);
  });
  // A little taste of an instrument when you add it.
  async function taste(id) {
    if (!S.settings().instruments.includes(id)) return;
    try { await A.loadInstrument(id); } catch (e) { return; }
    if (FX.screen() !== 'home') return;
    const { lo, hi } = PP.instrument(id), m = Math.round((lo + hi) / 2);
    A.playInterval({ inst: id, midi: m }, { inst: id, midi: m + 7 }, true);
  }

  const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="13" fill="#fff" stroke="var(--ink)" stroke-width="5"/>`;
  const ART = {
    up: `<path d="M26 76L72 30"/>${dot(24, 78)}${dot(76, 26)}`,
    down: `<path d="M24 26L76 78"/>${dot(24, 26)}${dot(76, 78)}`,
    updown: `<path d="M16 74L50 28L84 74"/>${dot(16, 74)}${dot(50, 28)}${dot(84, 74)}`,
    chord: `<path d="M50 24V78"/>${dot(50, 78)}${dot(50, 26)}`,
    random: `<path d="M20 74L44 30M74 24V78"/>${dot(20, 74)}${dot(44, 30)}${dot(76, 26)}${dot(76, 78)}`,
  };
  MODES.forEach((m, i) => {
    const b = document.createElement('button');
    b.className = 'mode pop'; b.dataset.id = m.id; b.setAttribute('role', 'radio'); b.style.setProperty('--i', i);
    b.innerHTML = `<svg class="a-${m.id}" viewBox="0 0 100 104" aria-hidden="true">${ART[m.id]}</svg><b>${m.name}</b><small>${m.hint}</small>`;
    b.onclick = () => {
      S.set('mode', m.id); kick(b, 'wob'); sync();
      A.resume().then(() => { sound.pop();
        const notes = { up: [60, 67], down: [67, 60], updown: [60, 67, 60], random: [60, 64, 67] }[m.id];
        if (notes) notes.forEach((n, k) => A.touchNote(n, 0.1 + k * 0.35)); else { A.touchNote(60, 0.1, 1); A.touchNote(67, 0.1, 1); } });
    };
    $('mode-grid').appendChild(b);
  });

  const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
  function sync() {
    const { instruments, mode } = S.settings();
    document.querySelectorAll('.inst').forEach((b) => {
      const on = instruments.includes(b.dataset.id);
      b.classList.toggle('on', on); b.setAttribute('aria-checked', on);
      const off = !on && !S.canAdd(b.dataset.id);
      b.classList.toggle('off', off); b.setAttribute('aria-disabled', off);
    });
    document.querySelectorAll('.mode').forEach((b) => { const on = b.dataset.id === mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    const r = sharedRange(instruments), names = instruments.map((id) => PP.instrument(id).name);
    $('range').innerHTML = `<p><b>${noteName(r.lo)} to ${noteName(r.hi)}</b> ${names.length > 1 ? 'is what your band shares. Each question is played by two of them.' : 'is in play. Tap more instruments to build a band.'}</p>
      <div class="keys" aria-hidden="true">${Array.from({ length: 88 }, (_, i) => i + 21).map((m) => `<i class="${isBlack(m) ? 'bk ' : ''}${m >= r.lo && m <= r.hi ? 'in' : ''}"></i>`).join('')}</div>`;
    const modeName = MODES.find((m) => m.id === mode).name.toLowerCase();
    $('hero-setup').innerHTML = `Playing <b></b>, ${modeName}.`; $('hero-setup').querySelector('b').textContent = list(names);
    $('classic-line').textContent = `${list(names)}, ${modeName}. All twelve intervals come up.`;
  }

  /* ------------------------- The cast ------------------------- */
  const stars = (n) => `<span class="stars" role="img" aria-label="${n} of 4 stars">${[1, 2, 3, 4].map((i) => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}"><path d="M12 2l3 7 7 .6-5.400 4.700 1.700 7.200L12 17.600 5.700 21.500l1.700-7.200L2 9.600 9 9z"/></svg>`).join('')}</span>`;
  const cast = INTERVALS.map((iv) => {
    const b = document.createElement('button');
    b.className = 'member'; b.style.setProperty('--c', Stretchy.COLORS[iv.st]);
    b.setAttribute('aria-label', `${iv.name}, hear it`);
    b.innerHTML = `<span class="m-body"></span><span class="plinth"><b>${iv.short}</b><em></em></span>`;
    $('lineup').appendChild(b);
    const k = Stretchy.make(b.querySelector('.m-body'), { st: iv.st, crop: true });
    b.onclick = () => { A.resume(); meet(iv.st, 'up'); };
    return { b, k };
  });
  let castTimers = [];
  function meet(st, how) {
    castTimers.forEach(clearTimeout);
    cast.forEach(({ b }, i) => b.classList.toggle('on', i === st - 1));
    const { k } = cast[st - 1], lo = 60, hi = 60 + st;
    A.stopAll();
    const at = (ms, part) => castTimers.push(setTimeout(() => k.sing(part), ms));
    if (how === 'chord') { A.touchNote(lo, 0, 1.4); A.touchNote(hi, 0, 1.4); at(0, 'both'); }
    else { const [a, b] = how === 'up' ? ['low', 'high'] : ['high', 'low']; A.touchNote(how === 'up' ? lo : hi); A.touchNote(how === 'up' ? hi : lo, 0.6, 1.1); at(0, a); at(600, b); }
    castTimers.push(setTimeout(() => k.mouth('grin').hop(), 1500), setTimeout(() => k.mouth('smile'), 2600));
    card(st);
  }
  function card(st) {
    const iv = PP.interval(st), t = S.summarize().intervals[st - 1];
    $('cast-card').innerHTML = `<div class="cc-name" style="--c:${Stretchy.COLORS[st]}"><small>${Stretchy.NAMES[st]}</small><b>${iv.name}</b></div>
      <div><small>Going up, think of</small><b>${iv.hook}</b></div>
      <div><small>${t.n ? `You get it right ${S.pct(t.ok, t.n)}% of the time` : 'Not heard in a game yet'}</small>${stars(S.stageOf(st))}<small>${S.nextStage(st)}</small></div>
      <div class="cc-play"><button class="btn" data-how="up">Up</button><button class="btn" data-how="down">Down</button><button class="btn" data-how="chord">Together</button></div>`;
    $('cast-card').querySelectorAll('[data-how]').forEach((b) => { b.onclick = () => meet(st, b.dataset.how); });
  }

  /* ------------------------- Numbers ------------------------- */
  let big = [];
  function refresh() {
    sync();
    const s = S.summarize(), lv = S.levelInfo(), d = S.dayStreak(), best = S.get('best', null);
    $('nav-level').textContent = `Level ${lv.level} · ${lv.title}`;
    cast.forEach(({ b }, i) => { const n = S.stageOf(i + 1); b.querySelector('em').innerHTML = stars(n); b.classList.toggle('gold', n === 4); });
    card(7); cast.forEach(({ b }, i) => b.classList.toggle('on', i === 6));
    big = [[s.n, 'intervals named so far'], [S.pct(s.ok, s.n), 'percent of them right'], [best ? best.points : 0, best ? 'points in your best session' : 'points to beat. Go set a record.']];
    $('bignums').innerHTML = big.map(([, t]) => `<div><b>0</b><span>${t}</span></div>`).join('');
    bigSeen = false;
    $('classic-best').innerHTML = best ? `<b>${best.points.toLocaleString()}</b>is your best. Beat it.` : '<b>0</b>is the score to beat. Should be doable.';
    $('week').innerHTML = d.week.map((x) => `<span class="${x.on ? 'on' : ''}${x.today ? ' today' : ''}"><i></i>${x.label}</span>`).join('');
    $('week-line').innerHTML = d.n ? `<b>${d.n} day${d.n > 1 ? 's' : ''} in a row.</b> ${d.today ? 'Today is in the bag.' : 'Play one today to keep it going.'}` : '<b>No day streak yet.</b> Finish a session to light up today.';
    const { best: top, worst } = S.extremes(s.intervals, 3);
    $('weak-line').textContent = worst.length ? `Mostly ${list(worst.map((t) => t.item.name.toLowerCase()), ' and ')}, the ones you miss most.`
      : top.length ? 'Leans on whatever you miss most.' : 'Learns what you miss and plays more of it. Needs a session or two of answers first to get picky.';
    const mix = PPGame.dailySetup();
    $('daily-line').textContent = `${list(mix.instruments.map((id) => PP.instrument(id).name))}, ${MODES.find((m) => m.id === mix.mode).name.toLowerCase()}. ${S.dailyDone() ? 'Done for today, replay it if you like.' : 'Double XP the first time.'}`;
  }

  /* ------------------------- Scroll: things pop in, numbers count ------------------------- */
  let bigSeen = false;
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.pop').forEach((e) => io.observe(e));
  new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting && !bigSeen) { bigSeen = true; $('bignums').querySelectorAll('b').forEach((b, i) => count(b, big[i][0], 1400)); }
  }), { threshold: 0.4 }).observe($('bignums'));

  Stretchy.make($('face-classic'), { st: 5, crop: true });
  $('crowd').innerHTML = '<i></i>'.repeat(9);
  [3, 7, 1, 10, 5, 12, 2, 8, 6].forEach((st, i) => { const e = $('crowd').children[i]; e.style.setProperty('--d', i); Stretchy.make(e, { st, h: [2, 5, 1, 4, 3, 6, 2, 5, 3][i], crop: true }); });

  /* ------------------------- The cable ------------------------- */
  // A path through every [data-pin] on the page, drawn as you scroll. It ends in the socket.
  const cable = $('cable'), home = $('home'), lines = ['.cb-sh', '.cb-out', '.cb-in'].map((q) => cable.querySelector(q)), plug = cable.querySelector('.cb-plug');
  let table = [], total = 0, drawn = 0, pageH = 0, plugged = false;
  function lay() {
    if (!home.classList.contains('active')) return;
    const base = home.getBoundingClientRect(), W = home.clientWidth;
    pageH = home.scrollHeight;
    cable.setAttribute('viewBox', `0 0 ${W} ${pageH}`); cable.style.height = pageH + 'px';
    const pins = [...home.querySelectorAll('[data-pin]')].map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left - base.left + r.width / 2, y: r.top - base.top + (e.id === 'socket' ? r.height / 2 - 30 : 0), loop: e.hasAttribute('data-loop') };
    });
    let d = `M${pins[0].x} ${pins[0].y}`;
    pins.slice(1).forEach((q, i) => {
      const p = pins[i], m = Math.max(60, (q.y - p.y) * 0.55);
      d += `C${p.x} ${p.y + m} ${q.x} ${q.y - m} ${q.x} ${q.y}`;
      if (q.loop) { const r = Math.min(70, W * 0.09); d += `a${r} ${r} 0 0 1 ${-2 * r} 0a${r} ${r} 0 0 1 ${2 * r} 0`; }
    });
    lines.forEach((l) => l.setAttribute('d', d));
    total = lines[2].getTotalLength();
    table = []; let far = 0;
    for (let i = 0; i <= 240; i++) { const l = total * i / 240; far = Math.max(far, lines[2].getPointAtLength(l).y); table.push([far, l]); }
    lines.forEach((l) => { l.style.strokeDasharray = total; });
    drawn = Math.min(drawn, total); paint();
  }
  function target() {
    const y = scrollY + innerHeight * 0.62;
    if (scrollY + innerHeight > pageH - 40) return total;
    const i = table.findIndex(([ty]) => ty > y);
    if (i < 0) return total;
    if (!i) return 0;
    const [y0, l0] = table[i - 1], [y1, l1] = table[i];
    return l0 + (l1 - l0) * (y1 > y0 ? (y - y0) / (y1 - y0) : 1);
  }
  function paint() {
    lines.forEach((l) => { l.style.strokeDashoffset = total - drawn; });
    const p = lines[2].getPointAtLength(drawn), q = lines[2].getPointAtLength(Math.max(0, drawn - 6));
    const a = drawn < 4 ? 0 : Math.atan2(p.y - q.y, p.x - q.x) * 180 / Math.PI - 90;
    plug.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${a})`);
    const now = total > 0 && drawn > total - 3;
    if (now !== plugged) {
      plugged = now; $('closing').classList.toggle('live', now);
      if (now) { const [x, y] = center($('socket')); burst(x, y, 26, 460); if (A.running()) sound.streak(1); }
    }
  }
  let chasing = false;
  function chase() {
    const t = target(), gap = t - drawn;
    if (Math.abs(gap) < 1) { drawn = t; paint(); chasing = false; return; }
    drawn += reduce ? gap : gap * 0.14; paint(); requestAnimationFrame(chase);
  }
  const nudge = () => { if (!chasing && home.classList.contains('active') && total) { chasing = true; requestAnimationFrame(chase); } };
  addEventListener('scroll', nudge, { passive: true });
  new ResizeObserver(() => { lay(); nudge(); }).observe(home);

  refresh();
  window.PPHome = { refresh, stars, list };
})();

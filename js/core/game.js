/* Game flow: 20 rounds, scoring, timing and keyboard. It draws nothing;
   the look of the app lives in the `view` object handed to PPGame.init. */
(function () {
  'use strict';
  const { INTERVALS, INSTRUMENTS, MODES, STREAKS, ROUNDS, multiplierFor, sharedRange } = window.PP;
  const A = window.PPAudio;
  const S = window.PPStore;

  const FAST_MS = 5000;   // answer within this time of hearing both notes for a speed bonus
  const FAST_MAX = 50;

  let view = null;
  let game = null;
  let timers = [];
  let starting = false;

  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  /* ------------------------- Building a session ------------------------- */
  // Seeded random numbers, so the daily mix is the same all day.
  function seeded(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => {
      h = (h + 0x6D2B79F5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function dailySetup() {
    const rnd = seeded('daily ' + S.dayKey());
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const first = pick(INSTRUMENTS).id;
    const partners = INSTRUMENTS.filter((i) => i.id !== first && sharedRange([first, i.id]).ok);
    return { instruments: [first, pick(partners).id], mode: pick(MODES).id };
  }

  // Chance weight of each interval in a weak-spots session: the more often it
  // is missed, the more often it is played. Unplayed intervals start at 50%.
  function weakWeights() {
    return S.summarize().intervals.map((t) => 0.08 + Math.pow(1 - (t.ok + 2) / (t.n + 4), 1.5));
  }

  function makeRounds(kind, setup) {
    const rnd = kind === 'daily' ? seeded('rounds ' + S.dayKey()) : Math.random;
    const rand = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    let sts;
    if (kind === 'weak') {
      const w = weakWeights(), total = w.reduce((a, b) => a + b, 0);
      sts = Array.from({ length: ROUNDS }, () => {
        let x = rnd() * total;
        const i = w.findIndex((v) => (x -= v) < 0);
        return INTERVALS[i < 0 ? 11 : i].st;
      });
    } else {
      // Every interval appears at least once; the rest are random.
      sts = INTERVALS.map((i) => i.st);
      while (sts.length < ROUNDS) sts.push(rand(1, 12));
    }
    for (let i = sts.length - 1; i > 0; i--) { const j = rand(0, i); [sts[i], sts[j]] = [sts[j], sts[i]]; }
    // avoid the same interval twice in a row where possible
    for (let i = 1; i < sts.length; i++) {
      if (sts[i] !== sts[i - 1]) continue;
      const j = sts.findIndex((v, k) => k > i && v !== sts[i]);
      if (j > 0) [sts[i], sts[j]] = [sts[j], sts[i]];
    }
    const range = sharedRange(setup.instruments);
    return sts.map((st) => {
      const low = rand(range.lo, range.hi - st);
      const mode = setup.mode === 'random' ? ['up', 'down', 'chord'][rand(0, 2)]
        : setup.mode === 'updown' ? ['up', 'down'][rand(0, 1)] : setup.mode;
      // With two or more instruments, the two notes always come from two different ones.
      const ids = setup.instruments;
      const a = rand(0, ids.length - 1);
      const b = ids.length > 1 ? (a + rand(1, ids.length - 1)) % ids.length : a;
      return { st, low, high: low + st, mode, instA: PP.instrument(ids[a]), instB: PP.instrument(ids[b]) };
    });
  }

  /* ------------------------- Flow ------------------------- */
  // kind: 'classic', 'weak' (your weak spots) or 'daily' (today's mix)
  async function start(kind = 'classic') {
    if (starting) return;
    starting = true;
    try {
      stop();
      const setup = kind === 'daily' ? dailySetup() : S.settings();
      // Browsers only allow sound after a click, so this must come first.
      await A.resume();
      const missing = setup.instruments.filter((id) => !A.isLoaded(id));
      if (missing.length) {
        let done = 0;
        view.loading(0, missing.length);
        await Promise.all(missing.map((id) => A.loadInstrument(id).then(() => view.loading(++done, missing.length))));
      }
      game = {
        kind, setup, rounds: makeRounds(kind, setup), i: 0, score: 0, streak: 0, bestStreak: 0,
        correct: 0, fast: 0, tiers: [], locked: true,
      };
      await view.begin(game);
      round();
    } catch (e) {
      console.error(e);
      game = null;
      view.failed('The sounds could not load. Check that the samples folder sits next to index.html.');
    } finally { starting = false; }
  }

  function round() {
    if (!game) return;
    clearTimers();
    const r = game.rounds[game.i];
    game.locked = false;
    game.heardAt = 0;
    view.round(r, game);
    later(play, 350);
  }

  const notesOf = (r, st = r.st) => (r.mode === 'down' ? [r.low + st, r.low] : [r.low, r.low + st]);

  let noteTimers = [];
  // Plays this round's two notes, or the same round with another interval (to compare).
  function play(st) {
    if (!game) return;
    const r = game.rounds[game.i];
    sound(r, typeof st === 'number' ? st : r.st);
    if (!game.locked && !game.heardAt) game.heardAt = performance.now() + (r.mode === 'chord' ? 0 : A.GAP * 1000);
  }

  function sound(r, st = r.st) {
    noteTimers.forEach(clearTimeout);
    const [first, second] = notesOf(r, st);
    const chord = r.mode === 'chord';
    const secs = A.playInterval({ inst: r.instA.id, midi: first }, { inst: r.instB.id, midi: second }, chord);
    // which: 'low', 'high' or 'both'
    const tell = (which) => view.note(which, r);
    noteTimers = chord ? [setTimeout(tell, 60, 'both')]
      : [setTimeout(tell, 60, r.mode === 'down' ? 'high' : 'low'), setTimeout(tell, 60 + A.GAP * 1000, r.mode === 'down' ? 'low' : 'high')];
    noteTimers.push(setTimeout(() => view.quiet(), secs * 1000));
    view.playing(secs, r);
  }

  function answer(st) {
    if (!game || game.locked) return;
    game.locked = true;
    clearTimers();
    const r = game.rounds[game.i];
    r.answer = st;
    S.record(r);
    const res = { r, right: st === r.st, guess: PP.interval(st), iv: PP.interval(r.st), notes: notesOf(r), last: game.i === ROUNDS - 1 };
    if (res.right) {
      game.streak++; game.correct++;
      game.bestStreak = Math.max(game.bestStreak, game.streak);
      res.mult = multiplierFor(game.streak);
      const took = game.heardAt ? Math.max(0, performance.now() - game.heardAt) : FAST_MS;
      res.fast = Math.round(FAST_MAX * Math.max(0, 1 - took / FAST_MS));
      res.points = 100 * res.mult + res.fast;
      res.tier = STREAKS.find((t) => t.at === game.streak) || null;
      game.fast += res.fast;
      game.score += res.points + (res.tier ? res.tier.bonus : 0);
      if (res.tier) game.tiers.push(res.tier);
    } else {
      res.lost = game.streak;
      game.streak = 0;
    }
    view.answer(res, game);
    if (res.right) later(next, res.tier ? 2500 : 1500);
  }

  function next() {
    if (!game || !game.locked || game.leaving) return;
    clearTimers();
    noteTimers.forEach(clearTimeout);
    A.stopAll();
    if (game.i >= ROUNDS - 1) {
      const g = game;
      game = null;
      return view.results(g, S.finish(g));
    }
    game.i++;
    round();
  }

  function stop() {
    clearTimers();
    noteTimers.forEach(clearTimeout);
    if (game) A.stopAll();
    game = null;
  }

  function init(v) {
    view = v;
    // Firefox presses a focused button on key up; Space belongs to replay here.
    document.addEventListener('keyup', (e) => { if (game && e.key === ' ') e.preventDefault(); });
    document.addEventListener('keydown', (e) => {
      if (!game || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ') { e.preventDefault(); if (!e.repeat) play(); return; }
      if (e.key === 'Enter') {
        // Enter on a focused control presses it; anywhere else it moves on.
        if (!game.locked || e.repeat || (e.target.closest('button') && !e.target.disabled)) return;
        e.preventDefault(); next(); return;
      }
      if (e.key === 'Escape') { view.quit(); return; }
      const iv = INTERVALS.find((i) => i.key === e.key);
      if (iv && !e.repeat) answer(iv.st);
    });
  }

  window.PPGame = { init, start, answer, next, play, sound, stop, dailySetup, FAST_MS, current: () => game };
})();

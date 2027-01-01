/* The statistics screen: a wall of meters, one per interval. */
(function () {
  'use strict';
  const S = window.PPStore, { $ } = window.FX;
  const answers = (n) => `${n.toLocaleString()} answer${n === 1 ? '' : 's'}`;
  let open = 0;

  function bar(t) { const no = t.n - t.ok; return `<span class="bar">${t.ok ? `<i class="ok" style="flex-grow:${t.ok}"></i>` : ''}${no ? `<i class="no" style="flex-grow:${no}"></i>` : ''}</span>`; }
  function group(title, note, tallies) {
    const { best, worst } = S.extremes(tallies, 1), idle = tallies.filter((t) => !t.n).map((t) => t.item.name);
    return `<section class="sheet"><h3>${title}</h3><p>${note}</p>${tallies.filter((t) => t.n).sort((a, b) => S.rate(b) - S.rate(a) || b.n - a.n).map((t) => `<div class="srow"><b>${t.item.name}${t === best[0] ? '<em>Best</em>' : t === worst[0] ? '<em class="w">Weakest</em>' : ''}</b><span>${S.pct(t.ok, t.n)}% right<small>${100 - S.pct(t.ok, t.n)}% wrong, ${answers(t.n)}</small></span>${bar(t)}</div>`).join('')}${idle.length ? `<p class="idle">Not played yet: ${idle.join(', ')}.</p>` : ''}</section>`;
  }
  function detail(t) {
    if (!t.n) return `<h3>${t.item.name}</h3><p>No answers yet. It will turn up in your next set.</p>`;
    const no = t.n - t.ok;
    return `<h3>${t.item.name}</h3><p><b>${S.pct(t.ok, t.n)}% right, ${100 - S.pct(t.ok, t.n)}% wrong</b> over ${answers(t.n)}. ${no ? 'When you miss it, you say:' : 'You have never missed it.'}</p>${S.mistakes(t).map(({ iv, n, pct }) => `<div class="mrow"><span>${iv.name}</span><span><i style="width:${pct}%"></i></span><b>${pct}%</b><small>${n}×</small></div>`).join('')}`;
  }
  const top3 = (title, list, cls) => `<div class="${cls}"><h3>${title}</h3><ol>${list.map((t) => `<li><b>${t.item.name}</b><span>${S.pct(t.ok, t.n)}%</span></li>`).join('')}</ol></div>`;

  function render() {
    const s = S.summarize();
    $('st-sum').textContent = (s.n ? `${answers(s.n)} so far, ${S.pct(s.ok, s.n)}% right.` : 'Nothing on the books yet. Play a set and every answer gets counted.') + (s.saving ? '' : ' This browser is not letting the app save, so these numbers go when you close the page.');
    const body = $('st-body'); body.hidden = !s.n; if (!s.n) return;
    const { best, worst, ranked } = S.extremes(s.intervals, 3);
    open = (worst[0] || s.intervals.slice().sort((a, b) => b.n - a.n)[0]).item.st;
    body.innerHTML = `<section class="desk"><div class="desk-h"><h3>All twelve, by how often you get them right</h3><p>Pick a channel to see what you answer when you miss it.</p></div>
      <div class="chans">${s.intervals.map((t) => { const p = S.pct(t.ok, t.n), lit = Math.round(p / 10); return `<button class="ch" data-st="${t.item.st}" aria-label="${t.item.name}, ${t.n ? `${p}% right, ${100 - p}% wrong` : 'no answers yet'}"><em>${t.n ? p + '%' : 'none'}</em><span>${Array.from({ length: 10 }, (_, i) => `<i class="${9 - i < lit ? 'lit' : ''}"></i>`).join('')}</span><b>${t.item.short}</b></button>`; }).join('')}</div><div id="ch-more" class="ch-more" aria-live="polite"></div></section>
      <section class="sheet charts">${best.length ? top3('Headliners', best, 'hi') + top3('Needs rehearsal', worst, 'lo') : `<p>${ranked.length < 2 ? `Your strongest and weakest intervals show up once at least two of them have ${S.MIN_ANSWERS} answers each.` : 'You are equally good at every interval ranked so far.'}</p>`}</section>
      <div class="st-two">${group('The acts', 'A duet counts for both players.', s.instruments)}${group('The style', 'Up & down and Any count towards whichever was played.', s.modes)}</div>`;
    const pick = (st) => { open = st; body.querySelectorAll('.ch').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.st === st)); $('ch-more').innerHTML = detail(s.intervals[st - 1]); };
    body.querySelectorAll('.ch').forEach((b) => { b.onclick = () => pick(+b.dataset.st); });
    pick(open);
  }
  window.PPStatsView = { render };
})();

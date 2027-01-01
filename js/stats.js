/* The full statistics screen. */
(function () {
  'use strict';
  const S = window.PPStore, { $ } = window.FX;
  const answers = (n) => `${n.toLocaleString()} answer${n === 1 ? '' : 's'}`;

  function bar(t) {
    if (!t.n) return '<span class="bar none"></span>';
    const no = t.n - t.ok;
    return `<span class="bar">${t.ok ? `<i class="ok" style="flex-grow:${t.ok}"></i>` : ''}${no ? `<i class="no" style="flex-grow:${no}"></i>` : ''}</span>`;
  }
  const rates = (t) => (t.n ? `<span class="rates"><b>${S.pct(t.ok, t.n)}% right</b><small>${100 - S.pct(t.ok, t.n)}% wrong, ${answers(t.n)}</small></span>` : '<span class="rates"><small>No answers yet</small></span>');

  function podium(title, tallies, cls) {
    return `<section class="panel ${cls}"><h3>${title}</h3><div class="podium">${tallies.map((t) => `<div><span data-st="${t.item.st}"></span><b>${S.pct(t.ok, t.n)}%</b><small>${t.item.name}</small></div>`).join('')}</div></section>`;
  }
  function group(title, note, tallies, icon) {
    const { best, worst } = S.extremes(tallies, 1);
    const idle = tallies.filter((t) => !t.n).map((t) => t.item.name);
    const rows = tallies.filter((t) => t.n).sort((a, b) => S.rate(b) - S.rate(a) || b.n - a.n).map((t) => {
      const tag = t === best[0] ? '<em class="best">Best</em>' : t === worst[0] ? '<em class="worst">Weakest</em>' : '';
      return `<div class="srow"><span class="nm">${icon ? icon(t.item.id) : ''}<span>${t.item.name}${tag}</span></span>${bar(t)}${rates(t)}</div>`;
    }).join('');
    return `<section class="panel"><h3>${title}</h3><p>${note}</p>${rows}${idle.length ? `<p class="none-yet">Not played yet: ${idle.join(', ')}.</p>` : ''}</section>`;
  }
  function missed(t) {
    const no = t.n - t.ok;
    if (!no) return `<p>You have never missed ${PP.withArticle(t.item)}.</p>`;
    return `<p>You missed it ${no} of ${t.n} times. When you do, you say:</p>${S.mistakes(t).map(({ iv, n, pct }) => `<div class="mrow"><span>${iv.name}</span><span class="mbar"><i style="width:${pct}%;--c:${Stretchy.COLORS[iv.st]}"></i></span><b>${pct}%</b><small>${n}×</small></div>`).join('')}`;
  }

  function render() {
    const s = S.summarize();
    $('st-sum').textContent = s.n ? `${answers(s.n)} so far, ${S.pct(s.ok, s.n)}% right.` : 'Nothing here yet. Play a session and every answer you give gets counted.';
    if (!s.saving) $('st-sum').textContent += ' This browser is not letting the app save, so these numbers go when you close the page.';
    const body = $('st-body');
    body.hidden = !s.n;
    if (!s.n) return;
    const { best, worst, ranked } = S.extremes(s.intervals, 3);
    const top = best.length ? podium('Strongest', best, 'good') + podium('Weakest', worst, 'bad')
      : `<section class="panel span2"><p>${ranked.length < 2 ? `Your strongest and weakest intervals show up once at least two of them have ${S.MIN_ANSWERS} answers each.` : 'You are equally good at every interval ranked so far.'}</p></section>`;
    body.innerHTML = `<div class="st-top">${top}</div>
      <section class="panel"><div class="ph"><h3>All twelve intervals</h3><span class="key"><i class="ok"></i>Right<i class="no"></i>Wrong</span></div><p>Open one to see what you answer when you miss it.</p>
      ${s.intervals.map((t) => `<details${t.n ? '' : ' class="none"'}><summary class="srow"><span class="nm"><i class="sw" style="--c:${Stretchy.COLORS[t.item.st]}">${t.item.short}</i><span>${t.item.name}</span></span>${bar(t)}${rates(t)}</summary><div class="miss">${missed(t)}</div></details>`).join('')}</section>
      <div class="st-two">${group('Instruments', 'A duet counts for both players.', s.instruments, (id) => ICONS[id])}${group('How the notes are played', 'Up & down and Any count towards whichever was played.', s.modes)}</div>`;
    body.querySelectorAll('[data-st]').forEach((e) => Stretchy.make(e, { st: +e.dataset.st, crop: true }).mouth(e.closest('.good') ? 'grin' : 'oops'));
    body.querySelectorAll('details.none summary').forEach((e) => { e.onclick = (ev) => ev.preventDefault(); });
  }
  window.PPStatsView = { render };
})();

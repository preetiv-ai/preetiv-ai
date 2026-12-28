{
  const D = window.DATA, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const SHARES = [.02, .05, .1, .25, .5, 1];
  const faults = [...new Set(D.trials.map(t => t[0]))];
  const find = (f, s) => D.trials.filter(t => t[0] === f && t[1] === s);
  const caught = ts => ts.filter(t => t[3] !== 'missed').length;
  const monthName = m => new Date(m + '-15T12:00:00').toLocaleDateString('en-NZ', {month: 'long', year: 'numeric'});
  const comma = n => n.toLocaleString('en-NZ');
  const PERCENT = /^(sales with|prices far|repeated|returns|UK|customers whose|biggest|rows set)/;
  const figure = (rule, v) => PERCENT.test(rule) ? (v * 100).toFixed(1) + '%'
    : rule === 'average time of day' ? `${Math.floor(v)}:${String(Math.floor(v % 1 * 60)).padStart(2, '0')}`
    : v >= 100 ? comma(Math.round(v)) : String(+v.toFixed(2));
  const reason = ([r, seen, low, high]) => {
    const rule = D.rules[r];
    if (Number.isNaN(seen)) return `<b>${esc(rule[0].toUpperCase() + rule.slice(1))}: nothing left to measure</b>`;
    if (seen === undefined) return `<b>${esc(rule)}</b>`;
    if (rule === 'a month not accepted before') return '<b>This month was already accepted</b>';
    return `<b>${esc(rule[0].toUpperCase() + rule.slice(1))}: ${figure(rule, seen)}</b>Allowed: ${PERCENT.test(rule) && low <= 0 ? 'up to' : figure(rule, low) + ' to'} ${figure(rule, high)}`;
  };
  let pick = ['Orders credited to the wrong customer', .1];

  const drawGrid = () => {
    $('grid').innerHTML = faults.map((f, i) => `<div class="row"><span>${esc(f)}</span>${SHARES.map((s, j) => {
      const ts = find(f, s);
      if (!ts.length) return '<span></span>';
      const n = caught(ts), miss = 1 - n / ts.length;
      return `<button class="cell" data-i="${i}" data-j="${j}" aria-pressed="${pick[0] === f && pick[1] === s}"
        aria-label="${esc(f)}, ${s * 100}% damaged: ${n} of ${ts.length} caught"
        style="background:${miss ? `color-mix(in oklab,var(--red) ${20 + 80 * miss}%,var(--safe))` : 'var(--safe)'};color:${miss > .3 ? '#111' : 'var(--ink)'}">${n}</button>`;
    }).join('')}</div>`).join('');
  };
  const drawCase = () => {
    const [f, s] = pick, t = find(f, s).find(t => t[2] === $('month').value);
    const [, , , outcome, why, aside, held] = t;
    $('what').textContent = s === 1 && !find(f, .5).length ? f : `${f}, ${s * 100}%`;
    const v = $('verdict');
    v.className = 'big verdict ' + (outcome === 'missed' ? 'in' : 'stop');
    v.textContent = {columns: 'File blocked', limits: 'File blocked', rows: 'Bad rows removed, file let in', missed: 'Let in'}[outcome];
    const rows = outcome === 'columns' ? '' : aside.map(([r, n]) => `<li>${comma(n)} rows set aside: ${esc(D.rules[r])}</li>`).join('');
    $('why').innerHTML = why.map(w => `<li>${reason(w)}</li>`).join('')
      + (outcome === 'missed' ? `<li>Every figure stayed inside its block limit. ${held ? (held * 100).toFixed(held < .1 ? 1 : 0) + '% of the damaged rows were set aside.' : ''}</li>` : '') + rows;
  };
  $('month').innerHTML = [...new Set(D.trials.map(t => t[2]))].map(m => `<option value="${m}">${monthName(m)}</option>`).join('');
  $('month').value = '2011-03';
  $('month').addEventListener('change', drawCase);
  $('grid').addEventListener('click', e => {
    const b = e.target.closest('.cell');
    if (!b) return;
    pick = [faults[b.dataset.i], SHARES[b.dataset.j]];
    for (const c of document.querySelectorAll('.cell')) c.setAttribute('aria-pressed', c === b);
    drawCase();
  });
  drawGrid(); drawCase();

  const harm = D.fits.filter(f => f.arm === 'spoilt' && f.share === (/lost at random|cut short/.test(f.fault) ? .5 : 1))
    .map(f => [f.fault, Math.max(0, -f.change * 100)]).sort((a, b) => b[1] - a[1]);
  $('harm').innerHTML = harm.map(([f, v]) => `<div class="bar ${v > 3 ? 'hot' : ''}"><span>${esc(f)}</span><i style="width:${v / harm[0][1] * 100}%"></i><strong>${v.toFixed(1)}</strong></div>`).join('');
  $('orders').textContent = comma(D.orders);
  $('real').innerHTML = D.real.map(r => `<div><span class="tag ${r.decision}">${{pass: 'Passed', warn: 'Passed with a warning', block: 'Blocked'}[r.decision]}</span> ${monthName(r.month)}<br><span class="soft">${comma(r.rows)} rows${r.why.length ? '. ' + r.why.map(w => esc(D.rules[w[0]][0].toUpperCase() + D.rules[w[0]].slice(1)) + ' ' + figure(D.rules[w[0]], w[1])).join('. ') : ''}</span></div>`).join('');
  $('aside').textContent = `${comma(D.aside)} of ${comma(D.rows)} rows (${(D.aside / D.rows * 100).toFixed(1)}%).`;
  $('junk').innerHTML = D.asideBy.map(([r, n]) => `<div class="bar"><span>${esc(D.rules[r])}</span><i style="width:${n / D.asideBy[0][1] * 100}%"></i><strong>${comma(n)}</strong></div>`).join('');
}

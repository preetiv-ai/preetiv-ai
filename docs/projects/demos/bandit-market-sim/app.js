{
  const $ = id => document.getElementById(id), { ASSETS, SAFE, YEAR, MARKETS } = Engine, S = Strategies.STRATEGIES;
  const DAYS = 1260, pct = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x * 100).toFixed(d) + '%';
  const signed = (x, d = 1) => (x > 0 ? '+' : '') + pct(x, d), money = x => '$' + Math.round(x * 1000).toLocaleString('en-NZ');
  // "Growth" is a log rate. Trends and results are both shown on that scale.
  $('strategy').innerHTML = Object.entries(S).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('');
  $('kind').innerHTML = Object.entries(MARKETS).map(([k, s]) => `<option value="${k}">${s.split(':')[0]}</option>`).join('');
  const USES = { epsilon: ['epsilon', 'every'], decay: ['epsilon', 'every'], forget: ['epsilon', 'window', 'every'], ucb: ['bonus', 'every'], thompson: ['prior', 'every'], watcher: ['every'], random: ['every'], oracle: [] };
  const KNOBS = ['epsilon', 'bonus', 'window', 'prior', 'every'];
  let market, result, hold, day = DAYS, hover = null, timer = null, batchTimer = null;

  const seedNow = () => Math.min(999999, Math.max(1, Math.floor(+$('seed').value) || 1));
  const options = () => Object.fromEntries(USES[$('strategy').value].map(k => [k, +$(k).value]));
  const cost = () => ({ fee: +$('fee').value / 100 });
  const svg = (el, w, h, body) => { el.setAttribute('viewBox', `0 0 ${w} ${h}`); el.style.height = h + 'px'; el.innerHTML = body; };

  function compute() {
    const id = $('strategy').value, seed = seedNow();
    for (const k of KNOBS) $('l-' + k).hidden = !USES[id].includes(k);
    $('v-epsilon').textContent = id === 'decay' ? 'starts at ' + pct(+$('epsilon').value) : pct(+$('epsilon').value);
    $('v-bonus').textContent = (+$('bonus').value).toFixed(2);
    $('v-window').textContent = $('window').value + ' days';
    $('v-prior').textContent = pct(+$('prior').value);
    $('v-fee').textContent = (+$('fee').value).toFixed(2) + '%';
    $('about').textContent = `${S[id].about} ${MARKETS[$('kind').value]}.`;
    market = Engine.makeMarket({ kind: $('kind').value, days: DAYS, seed, signal: +$('signal').value });
    result = Engine.run(market, Strategies.make(id, options(), seed), cost());
    hold = Engine.buyAndHold(market, cost());
    clearTimeout(batchTimer); batchTimer = setTimeout(batch, 150);
    draw();
  }

  function draw() {
    const w = $('chart').clientWidth || 700, narrow = w < 560, L = narrow ? 40 : 52, R = 74, H = narrow ? 230 : 320;
    const laneH = 17, laneTop = H + 26, h = laneTop + 6 * laneH + 26;
    const prices = [Array(6).fill(0)];
    for (const r of market.returns) prices.push(r.map((x, i) => prices[prices.length - 1][i] + x));
    let lo = 0, hi = 0; for (const p of prices) for (const v of p) { if (v < lo) lo = v; if (v > hi) hi = v; }
    lo -= 0.03; hi += 0.03;
    const x = t => L + (w - L - R) * t / DAYS, y = v => 8 + (H - 16) * (hi - v) / (hi - lo);
    let b = '';
    const all = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 1e4, 2e4, 5e4, 1e5, 1e6, 1e7].filter(v => Math.log(v / 100) > lo && Math.log(v / 100) < hi);
    const ticks = all.length < 3 ? [...new Set([...all, 60, 80, 100, 125, 150, 200, 250])].filter(v => Math.log(v / 100) > lo && Math.log(v / 100) < hi) : all;
    for (const v of ticks) { const Y = y(Math.log(v / 100)); b += `<line x1="${L}" x2="${w - R}" y1="${Y}" y2="${Y}" stroke="var(--line)"/><text x="${L - 6}" y="${Y + 4}" text-anchor="end">$${v >= 1e6 ? v / 1e6 + 'm' : v >= 1000 ? v / 1000 + 'k' : v}</text>`; }
    const step = Math.max(1, Math.floor(DAYS / w));
    for (let i = 0; i < 6; i++) {
      let d = ''; for (let t = 0; t <= day; t += step) d += (t ? 'L' : 'M') + x(t).toFixed(1) + ' ' + y(prices[t][i]).toFixed(1);
      b += `<path d="${d}" fill="none" stroke="var(--mute)" stroke-width="1.5"/>`;
    }
    let held = '', lanes = '', start = 0;
    for (let i = 0; i < 6; i++) lanes += `<rect x="${L}" y="${laneTop + i * laneH + 2}" width="${w - L - R}" height="${laneH - 4}" fill="var(--wash)"/><text x="${w - R + 8}" y="${laneTop + i * laneH + 13}">${ASSETS[i]}</text>`;
    // True best asset, as a thin line through its lane.
    for (let t = 1, s = 0; t <= day; t++) {
      const top = u => market.trends[u].indexOf(Math.max(...market.trends[u]));
      if ((t === day || top(t) !== top(s)) && market.kind !== 'none') { const Y = laneTop + top(s) * laneH + laneH / 2; lanes += `<line x1="${x(s)}" x2="${x(t)}" y1="${Y}" y2="${Y}" stroke="var(--cool)" stroke-width="3"/>`; s = t; }
    }
    for (let t = 1; t <= day; t++) if (t === day || result.picks[t] !== result.picks[start]) {
      const a = result.picks[start];
      for (let u = start; u <= t; u++) held += (u === start ? 'M' : 'L') + x(u).toFixed(1) + ' ' + y(prices[u][a]).toFixed(1);
      lanes += `<rect x="${x(start)}" y="${laneTop + a * laneH + 2}" width="${Math.max(1, x(t) - x(start))}" height="${laneH - 4}" fill="var(--hot)" fill-opacity=".85"/>`;
      start = t;
    }
    b += `<path d="${held}" fill="none" stroke="var(--hot)" stroke-width="3" stroke-linejoin="round"/>`;
    const ends = ASSETS.map((n, i) => ({ n, y: y(prices[day][i]) })).sort((p, q) => p.y - q.y);
    ends.forEach((e, i) => { if (i) e.y = Math.max(e.y, ends[i - 1].y + 15); });
    const over = Math.max(0, ends[5].y - (H - 4));
    for (let i = 5; i >= 0; i--) { if (i === 5) ends[i].y -= over; else ends[i].y = Math.min(ends[i].y, ends[i + 1].y - 15); }
    for (const e of ends) b += `<text x="${Math.min(x(day), w - R) + 8}" y="${e.y + 4}">${e.n}</text>`;
    b += `<text x="${L}" y="${laneTop - 5}">Held (orange)${market.kind === 'none' ? '' : ' and truly best (blue line)'}</text>` + lanes;
    for (let k = 0; k <= 5; k++) b += `<text x="${x(k * YEAR)}" y="${h - 6}" text-anchor="${k ? 'middle' : 'start'}">${narrow ? (k ? k : 'Year 0') : 'Year ' + k}</text>`;
    if (hover !== null) b += `<line x1="${x(hover)}" x2="${x(hover)}" y1="8" y2="${laneTop + 6 * laneH}" stroke="var(--ink)"/>`;
    svg($('chart'), w, h, b);
    $('chart').onpointermove = e => { const bx = $('chart').getBoundingClientRect(); const t = Math.round((e.clientX - bx.left - L) / (w - L - R) * DAYS); hover = t >= 1 && t <= day ? t : null; draw(); };
    const t = hover ?? day;
    $('tip').textContent = `Day ${t}: holding ${ASSETS[result.picks[t - 1]]}${result.explored[t - 1] && result.picks[t - 1] !== result.picks[t - 2] ? ', picked to explore' : ''}. Prices: ${ASSETS.map((n, i) => `${n} $${Math.round(100 * Math.exp(prices[t][i])).toLocaleString('en-NZ')}`).join(', ')}.`;

    const part = { ...market, days: day }, brain = Strategies.make($('strategy').value, options(), seedNow());
    const sofar = Engine.run(part, brain, cost()), lost = 1 - Math.exp(-sofar.feeDrag * day / YEAR);
    $('dayOut').textContent = 'Day ' + day;
    $('figs').innerHTML = [[money(result.wealth[day]), '$1,000 with this strategy'], [money(hold.wealth[day]), '$1,000 split across all five and left alone'], [sofar.trades, 'trades so far'], [pct(lost, lost < 0.1 ? 1 : 0), 'of the money lost to fees']].map(([a, c]) => `<div><b>${a}</b><span>${c}</span></div>`).join('');
    const days = Array(6).fill(0); for (const p of sofar.picks) days[p]++;
    const id = $('strategy').value;
    $('belief').innerHTML = ASSETS.map((n, i) => {
      const known = i === SAFE || id === 'thompson' || id === 'watcher' || days[i];
      const guess = id === 'oracle' ? 'told' : id === 'random' ? 'ignored' : known ? pct(brain.estimate(i) * YEAR) : 'untried';
      return `<tr><td>${n}</td><td>${days[i]}</td><td>${guess}</td><td>${pct(market.trends[day - 1][i] * YEAR)}</td></tr>`;
    }).join('');
  }

  function batch() {
    const id = $('strategy').value, gaps = [], N = 200;
    for (let i = 0; i < N; i++) {
      const m = Engine.makeMarket({ kind: $('kind').value, days: DAYS, seed: 5e6 + i, signal: +$('signal').value });
      gaps.push(Engine.run(m, Strategies.make(id, options(), i), cost()).growth - Engine.buyAndHold(m, cost()).growth);
    }
    const mean = gaps.reduce((a, c) => a + c) / N, sd = Math.sqrt(gaps.reduce((a, c) => a + (c - mean) ** 2, 0) / (N - 1)), err = 1.96 * sd / Math.sqrt(N);
    const wins = gaps.filter(g => g > 0).length;
    $('luck').textContent = `With these settings it beat buy and hold in ${wins} of ${N} markets. On average it grew ${pct(Math.abs(mean), 1)} a year ${mean < 0 ? 'slower' : 'faster'}, give or take ${pct(err, 1)}${Math.abs(mean) < err ? ', so there is no clear difference' : ''}.`;
    // Bins line up with zero so that no bar mixes wins and losses.
    const span = Math.max(...gaps.map(Math.abs), 0.05), nice = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1].find(z => span / z <= 14) || 2;
    const from = Math.min(-1, Math.floor(Math.min(...gaps) / nice)), to = Math.max(1, Math.ceil(Math.max(...gaps) / nice)), bins = Array(to - from).fill(0);
    for (const g of gaps) bins[Math.min(bins.length - 1, Math.floor(g / nice) - from)]++;
    const w = $('hist').clientWidth || 500, H = 170, top = Math.max(...bins), bw = w / bins.length, zero = -from * bw;
    let b = '';
    bins.forEach((c, i) => { const hh = (H - 24) * c / top; if (c) b += `<rect x="${i * bw + 1}" y="${H - hh}" width="${Math.max(1, bw - 2)}" height="${hh}" fill="${i + from < 0 ? 'var(--hot)' : 'var(--cool)'}"><title>${c} markets between ${signed((i + from) * nice, 0)} and ${signed((i + from + 1) * nice, 0)} a year</title></rect>`; });
    b += `<line x1="0" x2="${w}" y1="${H}" y2="${H}" stroke="var(--ink)"/><line x1="${zero}" x2="${zero}" y1="0" y2="${H}" stroke="var(--ink)"/>`;
    b += `<text x="0" y="${H + 18}">${signed(from * nice, 0)}</text><text x="${w}" y="${H + 18}" text-anchor="end">${signed(to * nice, 0)}</text>`;
    if (zero > 110 && zero < w - 110) b += `<text x="${zero}" y="${H + 18}" text-anchor="middle">same as holding</text>`;
    svg($('hist'), w, H + 24, b);
  }

  // Saved results, from eval/run.js
  const RES = window.RESULTS, label = s => (s.signal > 1 ? `Trends ${s.signal}× apart` : MARKETS[s.kind].split(':')[0]);
  let shown = 0;
  function bars() {
    $('pick').innerHTML = RES.sets.map((s, i) => `<button id="set${i}" aria-pressed="${i === shown}">${label(s)}</button>`).join('');
    RES.sets.forEach((s, i) => { $('set' + i).onclick = () => { shown = i; bars(); $('set' + i).focus(); }; });
    const rows = RES.sets[shown].rows.filter(r => r.label !== 'daily').sort((a, c) => c.diff - a.diff);
    const lo = Math.min(0, ...rows.map(r => r.diff)), hi = Math.max(0, ...rows.map(r => r.diff)), room = innerWidth < 760 ? 0.27 : 0.12, scale = (1 - 2 * room) / (hi - lo);
    const at = v => 100 * (room + (v - lo) * scale);
    const note = { textbook: 'ε = 10%, reviewed daily', tuned: 'best settings found', ceiling: 'told the true trends', 'every 60 days': 'reviewed every 60 days' };
    $('bars').innerHTML = rows.map(r => {
      const a = at(Math.min(0, r.diff)), z = at(Math.max(0, r.diff)), pos = r.diff > 0;
      return `<div class="bar"><div>${S[r.id].name}<small>${note[r.label]}</small></div><div class="track" title="${r.trades.toFixed(0)} trades a year, beat holding in ${pct(r.beat)} of markets"><u style="left:${at(0)}%"></u><i style="left:${a}%;width:${z - a}%;background:var(${pos ? '--cool' : '--hot'});border-radius:${pos ? '0 4px 4px 0' : '4px 0 0 4px'}"></i><b style="${pos ? `left:calc(${z}% + 6px)` : `right:calc(${100 - a}% + 6px)`}">${signed(r.diff)}</b></div></div>`;
    }).join('');
  }

  const inputs = ['strategy', 'kind', ...KNOBS, 'fee', 'signal', 'seed'];
  for (const id of inputs) $(id).addEventListener('input', () => { hover = null; compute(); });
  $('another').onclick = () => { $('seed').value = 1 + Math.floor(Math.random() * 999999); $('seed').dispatchEvent(new Event('input', { bubbles: true })); };
  const stop = () => { cancelAnimationFrame(timer); timer = null; $('play').textContent = 'Play'; };
  $('day').oninput = () => { stop(); hover = null; day = +$('day').value; draw(); };
  $('play').onclick = () => {
    if (timer) return stop();
    if (day >= DAYS) day = 1;
    $('play').textContent = 'Pause'; hover = null;
    let last = performance.now(), exact = day;
    const tick = now => { exact += (now - last) * DAYS / 14000; last = now; day = Math.min(DAYS, Math.max(1, Math.floor(exact))); $('day').value = day; draw(); if (day < DAYS) timer = requestAnimationFrame(tick); else stop(); };
    timer = requestAnimationFrame(tick);
  };
  $('chart').onpointerleave = () => { hover = null; draw(); };
  $('method').textContent = `Growth per year compared with splitting the money across all five assets and leaving it. Averages of ${RES.tests.toLocaleString('en-NZ')} new markets, five years each, ${pct(RES.fee, 1)} fee per buy or sell. Settings were tuned on ${RES.tunes} other markets.`;
  const steady = RES.sets[0].rows, get = (id, l) => steady.find(r => r.id === id && r.label === l), tb = get('epsilon', 'textbook'), ep = get('epsilon', 'tuned'), wa = get('watcher', 'tuned');
  $('why').innerHTML = [
    ['Trading less mattered most', `Textbook ε-greedy trades ${tb.trades.toFixed(0)} times a year and pays ${pct(tb.feeDrag, 1)} a year in fees. Reviewed every ${RES.tuned.epsilon.every} days, it trades ${ep.trades.toFixed(0)} times and its gap to holding shrinks from ${pct(-tb.diff, 1)} to ${pct(Math.abs(ep.diff), 1)}.`],
    ['Trends hide under the noise', `Prices here move about 1.4% on a normal day. A trend 15 points a year better adds about 0.06% a day, so years of holding are needed to notice it.`],
    ['A trader can see every price', `A bandit learns only from what it holds. The price watcher uses the same kind of averages on all five prices and does ${pct(wa.diff - ep.diff, 1)} a year better than tuned ε-greedy. Real traders have that data, so a pure bandit is the wrong tool for this.`],
  ].map(([a, c]) => `<div><h3>${a}</h3><p>${c}</p></div>`).join('');
  bars(); compute();
  let lastW = 0;
  const sized = new ResizeObserver(() => { const w = $('chart').clientWidth; if (w !== lastW) { lastW = w; draw(); batch(); } });
  sized.observe($('chart'));
}

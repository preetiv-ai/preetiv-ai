// Prices one call as if it had gone to `model`. Mirrors llmtrack/pricing.py at the standard tier; a test keeps them equal.
function priceAs(list, model, call) {
  if (call.input == null || call.output == null) return null;
  const kinds = ['input', 'cache_read', 'cache_write', 'cache_write_long'];
  const day = new Date(call.time * 1000).toISOString().slice(0, 10);
  const prompt = kinds.reduce((sum, k) => sum + (call[k] || 0), 0);
  const row = list.models[model].prices
    .filter(r => (r.from || '') <= day && prompt > (r.over ?? -1))
    .sort((a, b) => (a.from || '').localeCompare(b.from || '') || (a.over ?? -1) - (b.over ?? -1)).at(-1);
  return (kinds.reduce((sum, k) => sum + (call[k] || 0) * (row[k] ?? row.input), 0) + call.output * row.output) / 1e6;
}

// Nearest-rank percentile: a time that really happened, never one in between.
function percentile(values, share) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.max(0, Math.ceil(sorted.length * share / 100) - 1)] : null;
}

if (typeof module !== 'undefined') module.exports = { priceAs, percentile };
if (typeof document !== 'undefined') (async () => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const sum = (list, f) => list.reduce((total, x) => total + (f(x) || 0), 0);
  const plural = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
  const percent = x => x > 0 && x < 0.01 ? 'under 1%' : Math.round(100 * x) + '%';
  const seconds = t => t == null ? '–' : t < 1000 ? `${(t / 1000).toFixed(2)} s` : t < 1e5 ? `${(t / 1000).toFixed(1)} s` : `${(t / 60000).toFixed(1)} min`;
  const money = v => v == null ? '–' : v === 0 ? '$0' : v >= 0.995 ? '$' + v.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '$' + v.toFixed(Math.min(8, Math.max(2, 1 - Math.floor(Math.log10(v)))));
  const promptOf = c => (c.input || 0) + (c.cache_read || 0) + (c.cache_write || 0) + (c.cache_write_long || 0);
  const featureOf = c => c.feature || '(no feature named)';

  let data, prices;
  try {
    [data, prices] = await Promise.all(['calls.json', 'prices.json'].map(f => fetch(f).then(r => r.ok ? r.json() : Promise.reject(r.status))));
  } catch (problem) {
    $('note').textContent = `The calls didn't load (${problem}). Reload the page to try again.`;
    return;
  }

  // Colours stick to a model whatever is filtered: first seen, first served.
  const slots = new Map();
  const colour = model => { if (!slots.has(model)) slots.set(model, Math.min(slots.size, 7)); return `var(--m${slots.get(model)})`; };
  const options = (id, list) => {
    const kept = $(id).value;
    $(id).innerHTML = list.map(([value, text]) => `<option value="${esc(value)}">${esc(text)}</option>`).join('');
    if (list.some(([value]) => value === kept)) $(id).value = kept;
  };
  const fill = () => {
    data.calls.forEach(c => colour(c.model));
    options('feature', [['', 'All features'], ...[...new Set(data.calls.map(featureOf))].map(f => [f, f])]);
    options('model', [['', 'All models'], ...[...slots.keys()].map(m => [m, m])]);
  };
  const DAY = 86400;
  options('period', [['', 'All time'], [3600, 'Last hour'], [DAY, 'Last 24 hours'], [7 * DAY, 'Last 7 days'], [30 * DAY, 'Last 30 days']]);
  const providers = { anthropic: 'Claude', openai: 'GPT', google: 'Gemini' };
  $('price').innerHTML = '<option value="">As billed</option>' + Object.keys(providers).map(p => `<optgroup label="As if sent to ${providers[p]}">`
    + Object.entries(prices.models).filter(([, m]) => m.provider === p).map(([id, m]) => `<option value="${id}">${esc(m.name)}</option>`).join('') + '</optgroup>').join('');
  fill();
  if (data.price_as) $('price').value = data.price_as;

  let shown = [], page = 0, order = 'time';
  const orders = { time: ['Newest', c => c.time], cost: ['Costliest', c => c.cost ?? -1], wait: ['Slowest', c => c.total_ms], failed: ['Failed', c => c.error ? c.time : 0] };
  const PER_PAGE = 15;

  function groups() {
    const by = new Map();
    for (const c of shown) (by.get(featureOf(c)) || by.set(featureOf(c), []).get(featureOf(c))).push(c);
    return [...by].map(([name, calls]) => ({ name, calls, good: calls.filter(c => !c.error), cost: sum(calls, c => c.cost) })).sort((a, b) => b.cost - a.cost || b.calls.length - a.calls.length);
  }
  const bars = (rows, top) => rows.map(r => `<div class="row${r.on ? ' on' : ''}" data-t="${esc(r.tip)}"><span>${esc(r.name)}</span><div class="bar"><i style="width:${100 * r.value / (top || 1)}%"></i></div><b>${money(r.value)}</b></div>`).join('');

  function render() {
    const as = $('price').value, last = data.live ? Date.now() / 1000 : Math.max(0, ...data.calls.map(c => c.time));
    const from = $('period').value ? last - $('period').value : 0;
    shown = data.calls.filter(c => c.time >= from && (!$('feature').value || featureOf(c) === $('feature').value) && (!$('model').value || c.model === $('model').value))
      .map(c => as ? { ...c, cost: priceAs(prices, as, c) } : c);
    const good = shown.filter(c => !c.error), total = sum(shown, c => c.cost), all = groups(), first = all[0];
    const unpriced = good.filter(c => c.cost == null).length;
    $('title').textContent = !shown.length ? 'No calls yet' : total && all.length > 1
      ? `${first.name}: ${percent(first.cost / total)} of the cost, ${percent(first.calls.length / shown.length)} of the calls`
      : `${plural(shown.length, 'call')}, ${money(total)}`;
    $('note').textContent = data.note || (data.calls.length ? 'Updates as calls arrive.' : 'Send a call through the tracker and it appears here. The addresses are at the bottom of this page.');
    const firstWord = good.filter(c => c.first_ms != null).map(c => c.first_ms), waits = good.map(c => c.total_ms);
    $('figures').innerHTML = [[as ? 'Cost at these prices' : 'Cost', money(total)], ['Calls', shown.length.toLocaleString('en')], ['Failed', (shown.length - good.length).toLocaleString('en')],
      ['Tokens in', sum(shown, promptOf).toLocaleString('en')], ['Tokens out', sum(shown, c => c.output).toLocaleString('en')],
      ['Middle wait', seconds(percentile(waits, 50))], ['Slowest 5% wait over', seconds(percentile(waits, 95))], ['Middle wait for the first word', seconds(percentile(firstWord, 50))]]
      .map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');
    const models = [...slots.keys()].filter(m => shown.some(c => c.model === m));
    const key = models.slice(0, 7).map(m => `<span><i style="background:${colour(m)}"></i>${esc(m)}</span>`).join('') + (models.some(m => slots.get(m) === 7) ? '<span><i style="background:var(--m7)"></i>other models</span>' : '');
    $('key').innerHTML = $('key2').innerHTML = key;
    const tip = g => `<b>${esc(g.name)}</b><br>${plural(g.calls.length, 'call')}, ${percent(g.cost / (total || 1))} of the cost<br>${Math.round(sum(g.good, promptOf) / (g.good.length || 1)).toLocaleString('en')} tokens in and ${Math.round(sum(g.good, c => c.output) / (g.good.length || 1)).toLocaleString('en')} out per call`;
    $('spend').innerHTML = bars(all.map(g => ({ name: g.name, value: g.cost, tip: tip(g) })), first?.cost);
    const each = all.map(g => { const priced = g.good.filter(c => c.cost != null); return { name: g.name, value: priced.length ? 1000 * sum(priced, c => c.cost) / priced.length : 0, tip: tip(g) }; });
    $('each').innerHTML = bars(each, Math.max(...each.map(r => r.value)));

    const others = Object.entries(prices.models).map(([id, m]) => ({ id, name: m.name, value: sum(shown, c => priceAs(prices, id, c)) })).sort((a, b) => a.value - b.value);
    const top = others.at(-1)?.value, half = Math.ceil(others.length / 2);
    $('elsewhere').textContent = `The ${good.length.toLocaleString('en')} answered calls above, priced at each model's list price on the day of the call. It is a guide: each model counts tokens its own way and writes answers of its own length.`;
    $('compare').innerHTML = [others.slice(0, half), others.slice(half)].map(l => `<div>${bars(l.map(o => ({ ...o, on: o.id === as, tip: `<b>${esc(o.name)}</b><br>${money(shown.length ? 1000 * o.value / (good.length || 1) : 0)} per 1,000 calls` })), top)}</div>`).join('');

    const seen = new Set(), repeats = good.filter(c => { const id = featureOf(c) + c.same, again = seen.has(id); seen.add(id); return c.same && again; });
    const cached = sum(shown, c => c.cache_read), prompt = sum(shown, promptOf), reasons = [...new Set(shown.filter(c => c.error).map(c => c.error))];
    const long = good.length ? [...good].sort((a, b) => b.total_ms - a.total_ms)[0] : null;
    const notes = [
      [plural(repeats.length, 'repeated request'), repeats.length ? `The same feature had already sent exactly this request. Saving those answers would have avoided ${money(sum(repeats, c => c.cost))}.` : 'No request was sent twice, so saving answers wouldn’t help here.'],
      [`${percent(prompt ? cached / prompt : 0)} of input reused`, 'The share of input tokens read from the model’s cache, which are cheaper and faster. Put text that never changes at the start of the prompt to raise it.'],
      [plural(shown.length - good.length, 'failed call'), reasons.length ? 'Most recent reason: ' + shown.filter(c => c.error).at(-1).error + '.' : 'Every call got a full answer.'],
      long && [seconds(long.total_ms) + ' at worst', `The slowest call was ${featureOf(long)} on ${long.model}, with ${promptOf(long).toLocaleString('en')} tokens in and ${(long.output || 0).toLocaleString('en')} out.`],
      unpriced && [plural(unpriced, 'call') + ' with no price', 'The model isn’t in the price list, or the reply never stated its tokens. They count as nothing in the totals. Choose a model under Prices to value them.']];
    $('notes').innerHTML = notes.filter(Boolean).map(([head, text]) => `<div><b>${esc(head)}</b><span>${esc(text)}</span></div>`).join('');
    page = Math.min(page, Math.max(0, Math.ceil(shown.length / PER_PAGE) - 1));
    table();
    draw();
  }

  function table() {
    const list = [...shown].sort((a, b) => orders[order][1](b) - orders[order][1](a) || b.id - a.id), rows = order === 'failed' ? list.filter(c => c.error) : list;
    const start = page * PER_PAGE;
    $('sorts').innerHTML = Object.entries(orders).map(([k, [name]]) => `<button data-order="${k}" aria-pressed="${k === order}">${name}</button>`).join('');
    $('calls').innerHTML = '<thead><tr><th class="l">Feature</th><th style="text-align:left">Model</th><th>When</th><th>In</th><th>From cache</th><th>Out</th><th>Cost</th><th>First word</th><th>Whole reply</th><th>Result</th></tr></thead><tbody>'
      + rows.slice(start, start + PER_PAGE).map(c => `<tr data-t="${esc(c.error ? esc(c.error) : '')}"><td class="l">${esc(featureOf(c))}</td><td style="text-align:left"><span class="dot" style="background:${colour(c.model)}"></span>${esc(c.model)}</td><td>${new Date(c.time * 1000).toLocaleString('en-NZ', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', second: '2-digit' })}</td><td>${c.input == null ? '–' : promptOf(c).toLocaleString('en')}</td><td>${(c.cache_read || 0).toLocaleString('en')}</td><td>${c.output == null ? '–' : c.output.toLocaleString('en')}</td><td>${money(c.cost)}</td><td>${seconds(c.first_ms)}</td><td>${seconds(c.total_ms)}</td><td>${c.error ? `<span class="bad">✗ ${esc(c.status === 200 ? 'cut short' : c.status)}</span>` : '✓'}</td></tr>`).join('') + '</tbody>';
    $('where').textContent = rows.length ? `${start + 1} to ${Math.min(start + PER_PAGE, rows.length)} of ${rows.length.toLocaleString('en')}` : 'None';
    $('back').disabled = page === 0;
    $('next').disabled = start + PER_PAGE >= rows.length;
  }

  // Round steps for an axis from 0 to at least `top`.
  function ticks(top, count = 4) {
    const raw = (top || 1) / count, size = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * size).find(s => s >= raw * 0.999);
    return Array.from({ length: Math.ceil((top || 1) / step - 1e-9) + 1 }, (_, i) => i * step);
  }

  function drawTime() {
    const svg = $('time'), W = svg.clientWidth, H = 290, L = 62, B = 28, T = 10, byCost = shown.some(c => c.cost);
    $('timehead').textContent = byCost ? 'Cost over time' : 'Calls over time';
    if (!shown.length || !W) { svg.innerHTML = ''; return; }
    const size = c => byCost ? c.cost || 0 : 1, times = shown.map(c => c.time), first = Math.min(...times), last = Math.max(...times);
    const most = Math.max(8, Math.min(40, Math.floor((W - L) / 14)));
    const step = [5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600, 10800, 21600, DAY, 7 * DAY, 30 * DAY].find(s => (last - first) / s < most - 1) || (last - first) / (most - 1);
    const shift = new Date(first * 1000).getTimezoneOffset() * 60, start = Math.floor((first - shift) / step) * step + shift, count = Math.floor((last - start) / step) + 1;
    const bins = Array.from({ length: count }, () => new Map());
    for (const c of shown) { const bin = bins[Math.floor((c.time - start) / step)], s = slots.get(c.model); bin.set(s, (bin.get(s) || 0) + size(c)); }
    const totals = bins.map(b => [...b.values()].reduce((a, v) => a + v, 0)), marks = ticks(Math.max(...totals)), top = marks.at(-1);
    const y = v => T + (1 - v / top) * (H - T - B), wide = (W - L) / count, bar = Math.min(wide - 2, 46);
    const label = t => { const d = new Date(t * 1000); return step >= DAY ? d.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }) : d.toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit', ...(step < 60 ? { second: '2-digit' } : {}) }); };
    const show = byCost ? money : v => Math.round(v);
    let out = marks.map(v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${show(v)}</text>`).join('');
    const every = Math.ceil(count / Math.max(1, Math.floor((W - L) / 105)));
    bins.forEach((b, i) => {
      let base = 0;
      const x = L + i * wide + (wide - bar) / 2, parts = [...b].sort((p, q) => p[0] - q[0]);
      for (const [slot, v] of parts) { const high = y(base) - y(base + v); out += `<rect x="${x}" y="${y(base + v)}" width="${bar}" height="${Math.max(0, high - (high > 4 ? 2 : 0))}" rx="${Math.min(3, high / 3)}" fill="var(--m${slot})"/>`; base += v; }
      if (i % every === 0 && x + 70 < W + 20) out += `<text x="${x}" y="${H - 6}">${label(start + i * step)}</text>`;
      const names = parts.map(([s, v]) => `${esc(s === 7 ? 'other models' : [...slots].find(e => e[1] === s)[0])}: ${show(v)}`).join('<br>');
      if (b.size) out += `<rect x="${L + i * wide}" y="${T}" width="${wide}" height="${H - T - B}" fill="transparent" data-t="${esc(`<b>${show(base)}</b> from ${label(start + i * step)}<br>${names}`)}"/>`;
    });
    svg.innerHTML = out;
  }

  function drawWaits() {
    const svg = $('waits'), W = svg.clientWidth, rows = groups().filter(g => g.good.length).sort((a, b) => percentile(b.good.map(c => c.total_ms), 50) - percentile(a.good.map(c => c.total_ms), 50));
    const ROW = 62, T = 4, H = rows.length * ROW + 34;
    svg.setAttribute('height', H);
    if (!rows.length || !W) { svg.innerHTML = ''; return; }
    const marks = ticks(Math.max(...rows.flatMap(g => g.good.map(c => c.total_ms))) / 1000, W < 500 ? 3 : 6), x = v => 8 + v / 1000 / marks.at(-1) * (W - 24);
    let out = marks.map(v => `<line x1="${x(v * 1000)}" x2="${x(v * 1000)}" y1="${T}" y2="${H - 26}" stroke="var(--line)"/><text x="${x(v * 1000)}" y="${H - 6}" text-anchor="middle">${+v.toFixed(2)} s</text>`).join('');
    rows.forEach((g, i) => {
      const mid = T + i * ROW + 38, half = percentile(g.good.map(c => c.total_ms), 50), slow = percentile(g.good.map(c => c.total_ms), 95);
      out += `<text class="name" x="8" y="${mid - 19}" stroke="var(--bg)" stroke-width="4" paint-order="stroke">${esc(g.name)}: ${W < 500 ? `${seconds(half)} to ${seconds(slow)}` : `middle ${seconds(half)}, slowest 5% over ${seconds(slow)}`}</text>`;
      // Dots of one model share a lane, so the models can be told apart by height as well as colour.
      const lanes = [...new Set(g.good.map(c => slots.get(c.model)))].sort((a, b) => a - b);
      for (const c of g.good.slice(-600)) {
        const lane = lanes.indexOf(slots.get(c.model)), py = mid - 7 + (lanes.length > 1 ? lane * 18 / (lanes.length - 1) : 9);
        out += `<circle cx="${x(c.total_ms)}" cy="${py}" r="4" fill="${colour(c.model)}" fill-opacity=".8" stroke="var(--bg)" data-t="${esc(`<b>${seconds(c.total_ms)}</b> ${esc(c.model)}<br>${promptOf(c).toLocaleString('en')} tokens in, ${(c.output || 0).toLocaleString('en')} out${c.first_ms == null ? '' : `<br>first word after ${seconds(c.first_ms)}`}`)}"/>`;
      }
      out += `<line x1="${x(half)}" x2="${x(half)}" y1="${mid - 13}" y2="${mid + 17}" stroke="var(--ink)" stroke-width="2"/>`;
    });
    svg.innerHTML = out;
  }
  const draw = () => { drawTime(); drawWaits(); };

  const saved = 'llmtrack-filters';
  try { for (const [id, value] of Object.entries(JSON.parse(localStorage.getItem(saved)) || {})) if ([...$(id).options].some(o => o.value === value)) $(id).value = value; } catch { /* storage may be off */ }
  for (const id of ['period', 'feature', 'model', 'price']) $(id).addEventListener('change', () => {
    page = 0;
    try { localStorage.setItem(saved, JSON.stringify(Object.fromEntries(['period', 'feature', 'model', 'price'].map(i => [i, $(i).value])))); } catch { /* same */ }
    render();
  });
  $('sorts').addEventListener('click', e => { const to = e.target.dataset.order; if (to) { order = to; page = 0; table(); $('sorts').querySelector(`[data-order=${to}]`).focus(); } });
  $('back').addEventListener('click', () => { page--; table(); });
  $('next').addEventListener('click', () => { page++; table(); });
  document.addEventListener('pointermove', e => {
    const text = e.target.closest?.('[data-t]')?.dataset.t, tip = $('tip');
    tip.style.opacity = text ? 1 : 0;
    if (!text) return;
    tip.innerHTML = text;
    tip.style.left = Math.max(8, Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top = (e.clientY + 18 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 18) + 'px';
  });
  $('sources').innerHTML = `Prices checked on ${esc(prices.checked)}: ` + Object.entries(prices.sources).map(([p, url]) => `<a href="${esc(url)}">${providers[p]}</a>`).join(', ') + '.';
  render();
  const watch = new ResizeObserver(draw);
  watch.observe($('time'));
  if (data.live) setInterval(async () => {
    try {
      const fresh = await (await fetch('calls.json?after=' + (data.calls.at(-1)?.id || 0))).json();
      if (fresh.calls.length) { data.calls.push(...fresh.calls); fill(); render(); }
    } catch { /* the tracker was stopped; keep what is shown */ }
  }, 3000);
})();

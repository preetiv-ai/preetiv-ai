// The page: sets up a game, replays it turn by turn, and shows the tournament results.
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const pts = x => Math.round(x * 100);
  const colour = p => `var(--p${p})`;
  const clone = x => JSON.parse(JSON.stringify(x));

  const START = { scenario: 'different', styles: ['firm', 'learner', 'steady'], rounds: 15, seed: 1, parties: null, moves: null, keep: null };
  let state, world, front, marks, game, agents, step = 0, timer = null;
  const human = () => state.styles[0] === 'you';
  const name = p => human() && p === 0 ? 'You' : world.parties[p].name;

  // ---------- Playing ----------
  function rebuild() {
    const base = Scenarios.find(s => s.id === state.scenario);
    state.parties ??= clone(base.parties);
    world = Engine.build({ ...base, parties: state.parties });
    front = world.n === 2 ? Engine.pareto(world) : null;
    marks = Engine.benchmarks(world);
  }

  function start(moves = null) {
    stop();
    rebuild();
    game = new Engine.Game(world, { rounds: state.rounds });
    agents = world.parties.map((_, p) => p === 0 && human() ? null
      : Strategies.byId[state.styles[p]].make(Engine.view(world, p, Engine.rng(state.seed * 31 + p))));
    state.moves = [];
    state.keep = world.issues.map(() => Math.round(world.units * 0.8));
    if (moves) for (const m of moves) { if (game.done) break; act(m); }
    advance();
    step = human() ? game.history.length : 0;
    draw();
  }

  const act = move => { state.moves.push(move); game.apply(move); advance(); };
  function advance() {
    while (!game.done && agents[game.current]) game.apply(agents[game.current].act(game.time, game.table, game.history));
  }
  function humanMove(move) { act(move); step = game.history.length; draw(); }

  // ---------- Drawing ----------
  function draw() {
    drawSetup(); drawWants(); drawStep();
  }

  function drawSetup() {
    const option = (v, text, now) => `<option value="${v}"${v === now ? ' selected' : ''}>${esc(text)}</option>`;
    const two = world.n === 2;
    $('setup').innerHTML = `<label>Situation<select id="scenario">${Scenarios.map(s => option(s.id, s.name, state.scenario)).join('')}</select></label>`
      + world.parties.map((p, i) => `<label>${esc(p.name)}<select id="style${i}">${i === 0 && two ? option('you', 'You play this side', state.styles[0]) : ''}${Strategies.list.map(s => option(s.id, s.name, state.styles[i])).join('')}</select></label>`).join('')
      + `<label>Turns each<select id="rounds">${[5, 15, 30].map(r => `<option${r === state.rounds ? ' selected' : ''}>${r}</option>`).join('')}</select></label>`
      + `<button class="main" id="again">${human() ? 'Start over' : 'Run it again'}</button>`;
    $('scenario').onchange = e => {
      state.scenario = e.target.value; state.parties = null;
      if (state.scenario === 'three' && human()) state.styles[0] = 'firm';
      start();
    };
    world.parties.forEach((_, i) => { $('style' + i).onchange = e => { state.styles[i] = e.target.value; start(); }; });
    $('rounds').onchange = e => { state.rounds = Number(e.target.value); start(); };
    $('again').onclick = () => { state.seed++; start(); };
  }

  function drawWants() {
    $('wants').innerHTML = world.parties.map((p, i) => `<div><h3 class="key" style="--c:${colour(i)}">${esc(p.name)}</h3>`
      + world.issues.map((s, k) => `<label>${s}<input type="range" id="w${i}-${k}" min="0" max="100" value="${p.weights[k]}"><output>${p.weights[k]}</output></label>`).join('')
      + `<label>Fallback score<input type="range" id="f${i}" min="0" max="60" value="${pts(p.fallback)}"><output>${pts(p.fallback)}</output></label></div>`).join('');
    world.parties.forEach((p, i) => {
      const bind = (id, set) => {
        $(id).oninput = e => { e.target.nextElementSibling.textContent = e.target.value; };
        $(id).onchange = e => {
          set(Number(e.target.value));
          start();
          $(id).focus();
        };
      };
      world.issues.forEach((_, k) => bind(`w${i}-${k}`, v => { const w = [...p.weights]; w[k] = v; if (w.some(x => x > 0)) state.parties[i].weights = w; }));
      bind('f' + i, v => { state.parties[i].fallback = v / 100; });
    });
  }

  function drawStep() {
    const past = game.history.slice(0, step);
    const now = past.at(-1);
    const ended = game.done && step === game.history.length;
    const hide = human() && !game.done; // the other side's preferences stay secret while you play
    $('step').max = game.history.length;
    $('step').value = step;
    $('back').disabled = step === 0;
    $('next').disabled = step === game.history.length;
    $('play').textContent = timer ? 'Pause' : 'Play';
    $('player').hidden = !game.history.length || hide;
    $('edit').hidden = hide;

    // The sentence
    const verb = (p, one, you) => name(p) === 'You' ? `You ${you}` : `${esc(name(p))} ${one}`;
    if (!now) $('say').textContent = human() ? 'You go first. Set how much water you want to keep in each season.' : `${name(0)} goes first. Press Play, or step through the offers.`;
    else if (ended && game.deal === null) $('say').innerHTML = `<b>No deal.</b> Time ran out after ${game.turn} turns, so everyone gets their fallback score.`;
    else if (ended) $('say').innerHTML = `<b>Deal on turn ${game.turn}.</b> ${verb(now.party, 'accepts', 'accept')} the offer on the table.`;
    else $('say').innerHTML = `<b>Turn ${step} of ${game.maxTurns}.</b> ` + (now.accept ? `${verb(now.party, 'accepts', 'accept')}, but the others must too.`
      : `${verb(now.party, 'offers', 'offer')} this split, worth ` + (hide ? `${pts(world.scores[0][now.deal])} to you.`
        : world.parties.map((_, p) => `<b>${pts(world.scores[p][now.deal])}</b> to ${name(p) === 'You' ? 'you' : 'the ' + esc(name(p)).toLowerCase()}`).join(world.n === 2 ? ' and ' : ', ') + '.'));

    drawRivers(now ? world.deals[now.deal] : null);
    drawHand();
    drawScores(now, ended, hide);
    drawChart(past, ended, hide);
  }

  // Each season is one river that divides into a stream per party, as thick as its share.
  function drawRivers(deal) {
    const H = 150, W = 300, gap = 16, full = H - gap * (world.n - 1);
    const spread = split => (H - full - gap * (split.filter(Boolean).length - 1)) / 2; // keeps the streams centred
    $('seasons').innerHTML = world.issues.map((s, i) => {
      let a = (H - full) / 2, b = deal ? spread(deal[i]) : 0;
      const streams = world.parties.map((_, p) => {
        const h = deal ? full * deal[i][p] / world.units : 0;
        const d = `M0 ${a}H70C150 ${a} 150 ${b} 230 ${b}H${W}V${b + h}H230C150 ${b + h} 150 ${a + h} 70 ${a + h}H0Z`;
        a += h; b += h ? h + gap : 0;
        return h ? `<path d="${d}" fill="${colour(p)}"/>` : '';
      }).join('');
      const whole = `<rect y="${(H - full) / 2}" width="${W}" height="${full}" fill="${colour(0)}" opacity=".3"/>`;
      return `<div class="season"><h3>${s}</h3><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${deal ? streams : whole}</svg><ul>`
        + world.parties.map((_, p) => `<li><span class="key" style="--c:${colour(p)}">${esc(name(p))}</span><b>${deal ? Math.round(deal[i][p] / world.units * 100) + '%' : '–'}</b></li>`).join('') + '</ul></div>';
    }).join('');
  }

  function drawHand() {
    $('hand').hidden = !human() || game.done;
    if ($('hand').hidden) return;
    const left = game.rounds - Math.floor(game.turn / world.n);
    const id = () => world.deals.findIndex(d => d.every((split, i) => split[0] === state.keep[i]));
    const worth = () => `Your offer is worth ${pts(world.scores[0][id()])} to you.`;
    $('hand').innerHTML = `<h3>Your turn: ${left} left</h3><p class="soft">You care about ${world.issues.map((s, i) => `${s.toLowerCase()} ${pts(world.weights[0][i])}`).join(', ')}. With no deal you score ${pts(world.fallback[0])}.</p>
      <div class="row">${world.issues.map((s, i) => `<label><span>${s}: keep <output id="k${i}o">${state.keep[i] * 100 / world.units}</output>%</span><input type="range" id="k${i}" min="0" max="${world.units}" value="${state.keep[i]}"></label>`).join('')}</div>
      <p id="worth" style="margin-bottom:12px">${worth()}</p>
      <div class="acts"><button class="main" id="offer">Make this offer</button><button id="accept"${game.table === null ? ' disabled' : ''}>${game.table === null ? 'Accept' : `Accept theirs for ${pts(world.scores[0][game.table])}`}</button></div>`;
    world.issues.forEach((_, i) => {
      $('k' + i).oninput = e => { state.keep[i] = Number(e.target.value); $(`k${i}o`).textContent = state.keep[i] * 100 / world.units; $('worth').textContent = worth(); };
    });
    $('offer').onclick = () => { humanMove({ offer: id() }); ($('offer') || $('again')).focus?.(); };
    $('accept').onclick = () => humanMove({ accept: true });
  }

  function drawScores(now, ended, hide) {
    const noDeal = ended && game.deal === null;
    $('scoreTitle').textContent = ended ? 'Final scores' : 'What this offer is worth';
    $('scores').innerHTML = world.parties.map((_, p) => {
      if (hide && p > 0) return `<div class="score"><div class="top"><span class="key" style="--c:${colour(p)}">${esc(name(p))}</span><span class="soft">Hidden until the end</span></div></div>`;
      const v = noDeal ? world.fallback[p] : now ? world.scores[p][now.deal] : 0;
      return `<div class="score"><div class="top"><span class="key" style="--c:${colour(p)}">${esc(name(p))}</span><b>${now ? pts(v) : '–'}</b></div><div class="track" style="--c:${colour(p)}"><i style="width:${v * 100}%"></i><u style="left:${world.fallback[p] * 100}%"></u></div></div>`;
    }).join('') + `<p class="soft" style="font-size:14px;margin-top:10px">The dark line marks the fallback score.</p>`;

    if (!ended) $('verdict').textContent = '';
    else {
      const total = game.result().total;
      $('verdict').innerHTML = `Together they scored <b>${pts(total)}</b> out of a possible <b>${pts(marks.bestTotal)}</b>. `
        + (game.deal === null ? 'Every point above the fallbacks was lost.'
          : front && front.includes(game.deal) ? 'No other deal would help one side without hurting the other.'
          : front ? 'Another deal would have helped one side without hurting the other.' : '');
    }

    const who = world.parties.map((_, p) => p).filter(p => state.styles[p] === 'learner');
    const past = game.history.slice(0, step);
    $('guess').innerHTML = hide || !who.length || !past.length ? '' : who.slice(0, 1).map(p => {
      const g = agents[p].guess(past);
      return world.parties.map((_, q) => q).filter(q => q !== p && past.some(h => h.party === q && !h.accept)).map(q =>
        `<h3 style="margin-top:14px">What the ${esc(name(p)).toLowerCase()} thinks ${name(q) === 'You' ? 'you care' : `the ${esc(name(q)).toLowerCase()} cares`} about</h3>
        <p class="soft" style="font-size:15px">${world.issues.map((s, i) => `${s} <b style="color:var(--ink)">${pts(g[q][i])}</b> (really ${pts(world.weights[q][i])})`).join(', ')}</p>`).join('');
    }).join('');
  }

  // Two parties: every offer plotted by its worth to each side. Three: how much each side asks for itself over time.
  // While you play, only what the offers are worth to you, since the rest is secret.
  function drawChart(past, ended, hide) {
    const svg = $('chart'), W = svg.clientWidth, H = svg.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    $('tip').textContent = '';
    const L = 40, R = 14, T = 14, B = 44, flat = world.n > 2 || hide;
    const x = v => L + v * (W - L - R), y = v => H - B - v * (H - T - B);
    const grid = [0, .25, .5, .75, 1].map(v => `<path d="M${x(0)} ${y(v)}H${x(1)}" stroke="var(--line)"/><text x="${L - 7}" y="${y(v) + 4}" text-anchor="end">${v * 100}</text>`).join('');
    const offers = past.filter(h => !h.accept);
    let body, hits = [];
    if (flat) {
      $('chartTitle').textContent = hide ? 'What each offer is worth to you' : 'What each side asks for itself';
      const all = Math.max(2, hide ? game.maxTurns : game.history.length), at = h => x(game.history.indexOf(h) / (all - 1));
      const value = h => y(world.scores[hide ? 0 : h.party][h.deal]);
      body = world.parties.map((_, p) => {
        const own = offers.filter(h => h.party === p);
        return `<path d="${own.map((h, k) => `${k ? 'L' : 'M'}${at(h)} ${value(h)}`).join('')}" fill="none" stroke="${colour(p)}" stroke-width="2"/>`
          + own.map(h => `<circle cx="${at(h)}" cy="${value(h)}" r="4" fill="${colour(p)}" stroke="var(--wash)" stroke-width="2"/>`).join('');
      }).join('') + `<text x="${x(.5)}" y="${H - 14}" text-anchor="middle">Turns, first to last</text>`;
      hits = offers.map((h, k) => ({ cx: at(h), cy: null, h, k }));
    } else {
      $('chartTitle').textContent = 'Every offer, by what it is worth to each side';
      const [a, b] = world.scores, line = [...front].sort((c, d) => a[c] - a[d] || b[d] - b[c]);
      body = [0, .25, .5, .75, 1].map(v => `<text x="${x(v)}" y="${H - B + 18}" text-anchor="middle">${v * 100}</text>`).join('')
        + `<rect x="${x(world.fallback[0])}" y="${y(1)}" width="${x(1) - x(world.fallback[0])}" height="${y(world.fallback[1]) - y(1)}" fill="var(--bg)" opacity=".75"/>`
        + `<path d="${line.map((d, k) => `${k ? 'L' : 'M'}${x(a[d])} ${y(b[d])}`).join('')}" fill="none" stroke="var(--soft)" stroke-width="2"/>`
        + `<text class="strong" x="${x(.98)}" y="${y(.93)}" text-anchor="end">Best possible deals: the grey line</text>`
        + `<text x="${x(.98)}" y="${y(.93) + 18}" text-anchor="end">Pale box: beats both fallbacks</text>`
        + offers.map(h => `<circle cx="${x(a[h.deal])}" cy="${y(b[h.deal])}" r="5" fill="${colour(h.party)}" stroke="var(--wash)" stroke-width="2"/>`).join('')
        + (ended && game.deal !== null ? `<circle cx="${x(a[game.deal])}" cy="${y(b[game.deal])}" r="10" fill="none" stroke="var(--ink)" stroke-width="3"/><text class="strong" x="${x(a[game.deal]) - 15}" y="${y(b[game.deal]) + 20}" text-anchor="end">Deal</text>` : '')
        + `<text x="${x(.5)}" y="${H - 6}" text-anchor="middle">Worth to ${esc(name(0)).toLowerCase()}</text><text x="${x(0) + 6}" y="${y(0) - 7}">Up: worth to ${esc(name(1)).toLowerCase()}</text>`;
      hits = offers.map((h, k) => ({ cx: x(a[h.deal]), cy: y(b[h.deal]), h, k }));
    }
    svg.innerHTML = grid + body;
    svg.setAttribute('aria-label', $('chartTitle').textContent);
    svg.onpointermove = e => {
      const box = svg.getBoundingClientRect(), px = e.clientX - box.left, py = e.clientY - box.top;
      let best = null, near = flat ? Infinity : 24;
      for (const t of hits) { const d = Math.hypot(t.cx - px, t.cy === null ? 0 : t.cy - py); if (d < near) { near = d; best = t; } }
      $('tip').textContent = best ? `Offer ${best.k + 1}, by ${name(best.h.party).toLowerCase()}: ${world.parties.map((_, p) => p).filter(p => !hide || p === 0).map(p => `${name(p)} ${pts(world.scores[p][best.h.deal])}`).join(', ')}` : '';
    };
    svg.onpointerleave = () => { $('tip').textContent = ''; };
  }

  // ---------- Stepping ----------
  function stop() { clearInterval(timer); timer = null; }
  function go(to) { step = Math.max(0, Math.min(game.history.length, to)); if (step === game.history.length) stop(); drawStep(); }
  $('back').onclick = () => { stop(); go(step - 1); };
  $('next').onclick = () => { stop(); go(step + 1); };
  $('step').oninput = e => { stop(); go(Number(e.target.value)); };
  $('play').onclick = () => {
    if (timer) { stop(); drawStep(); return; }
    if (step === game.history.length) step = 0;
    timer = setInterval(() => go(step + 1), 550);
    go(step + 1);
  };

  // ---------- Tournament ----------
  {
    const order = Results.table.map((_, i) => i).sort((i, j) => Results.table[j].score - Results.table[i].score);
    const T = Results.table, by = Object.fromEntries(T.map(t => [t.id, t])), at = id => T.findIndex(t => t.id === id);
    $('tourText').textContent = `Every style played every other in ${Results.games.toLocaleString('en-NZ')} two-sided games with random needs. Learner and Firm give ground at the same pace. The difference is that Learner studies the offers it gets and trades away what it values least, which lifted its average score from ${pts(by.firm.score)} to ${pts(by.learner.score)}. It does not win every match: Hardliner takes ${pts(Results.cells[at('hardliner')][at('learner')].score)} against its ${pts(Results.cells[at('learner')][at('hardliner')].score)}. Hardliner still ranks low, because it misses so many deals.`;
    const all = Results.cells.flat().map(c => c.score), lo = Math.min(...all), hi = Math.max(...all);
    $('cells').innerHTML = `<thead><tr><th></th>${order.map(j => `<th>${T[j].name}</th>`).join('')}</tr></thead><tbody>` + order.map(i => `<tr><th class="name">${T[i].name}</th>` + order.map(j => {
      const s = Results.cells[i][j].score, k = Math.round((s - lo) / (hi - lo) * 62);
      return `<td title="${T[i].name} against ${T[j].name}: ${pts(Results.cells[i][j].dealRate)}% of games ended in a deal" style="background:color-mix(in srgb,var(--p0) ${k}%,var(--bg))">${pts(s)}</td>`;
    }).join('') + '</tr>').join('') + '</tbody>';
    const bars = (rows, max) => `<div class="rank">${rows.map(([n, v, label], k) => `<span>${n}</span><span class="bar${k ? '' : ' top'}"><i style="width:${v / max * 72}%"></i><b>${label}</b></span>`).join('')}</div>`;
    $('ranks').innerHTML = bars(order.map(i => [T[i].name, T[i].score, pts(T[i].score)]), T[order[0]].score);
    const end = Results.evolution.at(-1), alive = end.map((s, i) => [T[i].name, s, pts(s) + '%']).filter(r => r[1] >= .005).sort((a, b) => b[1] - a[1]);
    $('evo').innerHTML = bars(alive, alive[0][1]);
    $('styles').innerHTML = Strategies.list.map(s => `<div><h3>${s.name}</h3><p>${s.blurb}</p></div>`).join('');
  }

  // ---------- Start, keeping the reader's place when the page updates ----------
  let ro;
  const boot = saved => {
    state = { ...clone(START), ...(saved || {}) };
    start(state.moves);
    if (saved && Number.isInteger(saved.step)) go(saved.step);
    else if (!human()) go(game.history.length);
    ro = new ResizeObserver(() => drawChart(game.history.slice(0, step), game.done && step === game.history.length, human() && !game.done));
    ro.observe($('chart').parentElement);
  };
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ ...state, step }));
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}

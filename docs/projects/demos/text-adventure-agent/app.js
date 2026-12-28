{
  const A = window.Adventure, G = window.Grade, $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const AGENTS = { react: 'ReAct agent', act: 'Act-only agent', explorer: 'Scripted explorer', random: 'Random moves' };
  const players = window.RESULTS;
  const KINDS = Object.keys(G.LABELS);
  const pct = (x) => `${Math.round(x * 100)}%`;

  let world, moves, played, at, mine = {}, timer = null;
  const you = () => $('who').value === 'you';

  $('who').innerHTML = players.map((p) => `<option value="${esc(p.id)}">${AGENTS[p.agent]}${p.model ? ` (${esc(p.model)})` : ''}</option>`).join('') + '<option value="you">You</option>';
  $('key').innerHTML = KINDS.map((k) => `<li style="--c:var(--${k})">${G.LABELS[k]}</li>`).join('');

  function listGames() {
    const p = players.find((x) => x.id === $('who').value);
    const was = $('game').value;
    const ids = players[0].games.map((g) => g.game).sort((a, b) => Object.keys(A.LEVELS).indexOf(a.split('-')[0]) - Object.keys(A.LEVELS).indexOf(b.split('-')[0]) || a.localeCompare(b));
    $('game').innerHTML = ids.map((id) => {
      const [level, seed] = id.split('-');
      const g = p?.games.find((x) => x.game === id);
      return `<option value="${id}">${level[0].toUpperCase() + level.slice(1)} ${seed}${g ? (g.won ? ', won' : ', lost') : ''}</option>`;
    }).join('');
    if (ids.includes(was)) $('game').value = was;
  }

  function openGame(where = null) {
    stop();
    const id = $('game').value, [level, seed] = id.split('-');
    world = A.makeGame(level, Number(seed));
    moves = you() ? (mine[id] ||= []) : players.find((p) => p.id === $('who').value).games.find((g) => g.game === id).moves.map(([action, thought]) => ({ action, thought }));
    regrade(where);
  }
  function regrade(where) {
    played = G.replay(world, moves);
    at = where ?? (you() ? played.steps.length : 0);
    $('type').hidden = !you();
    $('replay').hidden = you();
    $('task').textContent = A.intro(world).replace('Your task: find', 'Task: find') + ` Shortest possible: ${world.optimal} moves.`;
    $('stripname').hidden = !played.steps.length;
    $('stripname').textContent = `Moves left to win if played perfectly from here.${you() ? '' : ' Pick a bar to jump to that move.'}`;
    draw();
  }

  function draw() {
    const state = at ? played.steps[at - 1].state : A.startState(world);
    drawMap(state);
    const bag = A.itemsAt(state, 'inv');
    $('bag').textContent = bag.length ? `Carrying: ${bag.join(', ')}` : 'Carrying nothing';
    $('log').innerHTML = `<p>${esc(A.look(world, A.startState(world)))}</p>` + played.steps.slice(0, at).map((s) =>
      `${s.thought ? `<p class="th">${esc(s.thought)}</p>` : ''}<p class="cmd">&gt; ${esc(s.action)}<span class="mark" style="background:var(--${s.kind})">${G.LABELS[s.kind]}</span></p><p>${esc(s.reply)}</p>`).join('');
    $('log').scrollTop = $('log').scrollHeight;
    const max = Math.max(world.optimal, ...played.steps.map((s) => s.distance));
    $('strip').innerHTML = played.steps.map((s, i) => `<button type="button" data-i="${i + 1}" class="${i + 1 === at ? 'on' : i < at ? 'past' : ''}" aria-label="Move ${i + 1}: ${esc(s.action)}, ${s.distance} left" title="${esc(s.action)}"><i style="height:${4 + (s.distance / max) * 94}%;background:var(--${s.kind})"></i></button>`).join('');
    const n = played.steps.length;
    $('where').textContent = at === n ? `Move ${at} of ${n}. ${played.won ? 'Won.' : 'Ran out of moves, or was stuck.'}` : `Move ${at} of ${n}. ${at ? played.steps[at - 1].distance : world.optimal} left at best.`;
    $('back').disabled = at === 0;
    $('next').disabled = at === n;
    $('undo').disabled = !moves.length;
    $('hint').disabled = $('cmd').disabled = played.won;
  }

  function drawMap(state) {
    const W = 190, H = 136, GAP = 30, rooms = Object.entries(world.rooms);
    const xs = rooms.map(([, r]) => r.x), ys = rooms.map(([, r]) => r.y);
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    const px = (r) => 24 + (r.x - x0) * (W + GAP), py = (r) => 24 + (r.y - y0) * (H + GAP);
    const w = 48 + (Math.max(...xs) - x0 + 1) * (W + GAP) - GAP, h = 48 + (Math.max(...ys) - y0 + 1) * (H + GAP) - GAP;
    const shown = (i) => i === world.goal ? 'fill="#c2371b" font-weight="700"' : /key$|lantern|note/.test(i) ? 'fill="#0d2730" font-weight="700"' : 'fill="#5a737b"';
    let s = '';
    for (const [name, r] of rooms) for (const [dir, e] of Object.entries(r.exits)) {
      if (dir !== 'east' && dir !== 'south') continue;
      const x = px(r), y = py(r), shut = e.door && A.isLocked(world, state, e.door);
      const box = dir === 'east' ? [x + W - 2, y + H / 2 - 17, GAP + 4, 34] : [x + W / 2 - 20, y + H - 2, 40, GAP + 4];
      s += `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="${shut ? '#ff7355' : '#7fa3a6'}"/>`;
      if (e.door) s += `<g transform="translate(${box[0] + box[2] / 2} ${box[1] + box[3] / 2})"><path d="M-5 -2v-4a5 5 0 0 1 ${shut ? '10 0v4' : '10 -2'}" fill="none" stroke="#0d2730" stroke-width="2.5"/><rect x="-7" y="-2" width="14" height="11" rx="2" fill="#0d2730"/><title>${esc(e.door)}</title></g>`;
    }
    for (const [name, r] of rooms) {
      const x = px(r), y = py(r), seen = state.seen[`room:${name}`], dark = name === world.dark && !(state.lit && state.loc.lantern === 'inv');
      const ink = dark ? '#dfe9e6' : '#0d2730';
      const lines = [];
      // When you play, the map holds back what you have not found yet.
      const known = (i) => !you() || state.seen[`item:${i}`];
      for (const [b, v] of Object.entries(world.boxes)) if (v.room === name && (!you() || state.seen[`lit:${name}`])) {
        lines.push([`${b}${v.surface ? '' : A.isLocked(world, state, b) ? ' (locked)' : state.open[b] ? ' (open)' : ''}`, `fill="${dark ? '#b3cdcf' : '#2d6373'}"`, 0]);
        for (const i of A.itemsAt(state, `box:${b}`).filter(known)) lines.push([i, shown(i), 10]);
      }
      for (const i of A.itemsAt(state, `room:${name}`).filter(known)) lines.push([i, shown(i), 0]);
      const size = lines.length > 5 ? 13 : 15.5, gap = lines.length > 5 ? 13.4 : 17.5;
      s += `<g opacity="${seen ? 1 : 0.6}"><rect x="${x}" y="${y}" width="${W}" height="${H}" rx="3" fill="${dark ? '#28424b' : '#f1f5ea'}"/><rect x="${x}" y="${y + H - 6}" width="${W}" height="6" fill="#000" opacity=".16"/>${name === world.targetRoom ? `<rect x="${x + 2}" y="${y + 2}" width="${W - 4}" height="${H - 4}" fill="none" stroke="#ffd35c" stroke-width="4"/>` : ''}<text x="${x + 11}" y="${y + 24}" font-size="19" font-weight="700" fill="${ink}">${esc(name)}</text>${lines.map(([t, a, dx], i) => `<text x="${x + 11 + dx}" y="${y + 44 + i * gap}" font-size="${size}" ${dark ? a.replace(/#0d2730|#5a737b/, '#dfe9e6').replace('#c2371b', '#ff9a83') : a}>${esc(t)}</text>`).join('')}</g>`;
    }
    const here = world.rooms[state.room];
    s += `<g id="you" style="transform:translate(${px(here) + W - 24}px,${py(here) + H - 20}px)"><ellipse cy="13" rx="13" ry="4" fill="#000" opacity=".25"/><path d="M-11 12c0-16 5-20 11-20s11 4 11 20z" fill="#ff7355"/><path d="M0 -8c6 0 11 4 11 20h-6c0-10-1-16-5-20z" fill="#c94a30"/><circle cy="-13" r="8" fill="#f7c9a4"/><path d="M-10 -14c1-9 19-9 20 0z" fill="#0d2730"/>${state.lit && state.loc.lantern === 'inv' ? '<circle cx="-15" cy="2" r="9" fill="#ffd35c" opacity=".5"/><circle cx="-15" cy="2" r="4.5" fill="#ffd35c"/>' : ''}</g>`;
    $('map').setAttribute('viewBox', `0 0 ${w} ${h}`);
    $('map').style.minWidth = `${w * 0.72}px`;
    $('map').innerHTML = s;
    const pane = $('pane');
    pane.scrollLeft = (px(here) + W / 2) / w * pane.scrollWidth - pane.clientWidth / 2;
  }

  function stop() { clearInterval(timer); timer = null; $('run').textContent = 'Play'; }
  function go(n) { at = Math.max(0, Math.min(played.steps.length, n)); if (at === played.steps.length) stop(); draw(); }
  $('back').onclick = () => { stop(); go(at - 1); };
  $('next').onclick = () => { stop(); go(at + 1); };
  $('run').onclick = () => {
    if (timer) return stop();
    if (at === played.steps.length) at = 0;
    $('run').textContent = 'Pause';
    timer = setInterval(() => go(at + 1), 1100);
    go(at + 1);
  };
  $('strip').onclick = (e) => { const b = e.target.closest('button'); if (b && !you()) { stop(); go(Number(b.dataset.i)); } };
  $('choose').onsubmit = (e) => e.preventDefault();
  $('who').onchange = () => { listGames(); openGame(); };
  $('game').onchange = () => openGame();
  $('type').onsubmit = (e) => { e.preventDefault(); const t = $('cmd').value.trim(); if (!t || played.won) return; moves.push({ action: t }); $('cmd').value = ''; regrade(); };
  $('undo').onclick = () => { moves.pop(); regrade(); };
  $('again').onclick = () => { moves.length = 0; regrade(); $('cmd').focus(); };
  $('hint').onclick = () => { const s = played.steps.at(-1)?.state || A.startState(world); $('cmd').value = A.solve(world, s)[0]; $('cmd').focus(); };

  // Results
  const name = (p) => `<div>${AGENTS[p.agent]}<small>${p.model ? esc(p.model) : p.agent === 'explorer' ? 'fixed rules, no AI' : 'no plan at all'}</small></div>`;
  $('wins').innerHTML = players.map((p) => `<div class="line">${name(p)}<div class="lv">${Object.keys(A.LEVELS).filter((l) => p.summary[l]).map((l) => {
    const s = p.summary[l];
    return `<div><span>${l[0].toUpperCase() + l.slice(1)}: ${s.wins} of ${s.games} won</span><div class="dots">${Array.from({ length: s.games }, (_, i) => `<b class="${i < s.wins ? 'w' : ''}"></b>`).join('')}</div></div>`;
  }).join('')}</div></div>`).join('');
  $('kinds').innerHTML = players.map((p) => `<div class="line">${name(p)}<div class="stack">${KINDS.map((k) => p.summary.all.kinds[k] ? `<span style="width:${p.summary.all.kinds[k] * 100}%;background:var(--${k})" title="${G.LABELS[k]}: ${pct(p.summary.all.kinds[k])}">${p.summary.all.kinds[k] > 0.06 ? pct(p.summary.all.kinds[k]) : ''}</span>` : '').join('')}</div></div>`).join('') + `<ul class="key">${$('key').innerHTML}</ul>`;

  // Keeps your own games when a new version of the page loads.
  const FIRST = { who: 'react-qwen3.5-4b', game: 'medium-14', at: 10 };
  const boot = (saved) => { const d = saved.game ? saved : FIRST; mine = d.mine || {}; if (d.who) $('who').value = d.who; listGames(); if (d.game) $('game').value = d.game; openGame(d.at ?? null); };
  listGames();
  window.claude?.hot?.snapshot(() => ({ mine, who: $('who').value, game: $('game').value, at }));
  if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
}

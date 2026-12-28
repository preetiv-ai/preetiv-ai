// The text adventure: makes a game from a seed, runs commands, and finds the shortest way to win.
// Loads in Node with require() and in the browser with a <script> tag (as window.Adventure).
(function (root) {
  'use strict';

  const DIRS = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };
  const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east' };
  const COLOURS = ['iron', 'brass', 'copper', 'silver', 'red', 'blue'];

  const THEMES = [
    {
      name: 'Lighthouse',
      rooms: ['Landing', 'Boat Shed', 'Kitchen', 'Pantry', 'Chart Room', 'Oil Store', 'Bunk Room', 'Signal Room', 'Workshop', 'Cellar'],
      boxes: ['cupboard', 'sea chest', 'crate', 'locker', 'drawer', 'barrel'],
      surfaces: ['chart table', 'shelf', 'workbench'],
      goals: ['sextant', 'compass', 'logbook'],
      clutter: ['rope', 'tin mug', 'fishing net', 'oilskin coat', 'biscuit tin', 'gull feather'],
    },
    {
      name: 'Museum after hours',
      rooms: ['Lobby', 'Coin Gallery', 'Fossil Hall', 'Archive', 'Map Room', 'Loading Bay', 'Sculpture Court', 'Staff Room', 'Print Room', 'Vault'],
      boxes: ['cabinet', 'display case', 'crate', 'filing drawer', 'trunk', 'locker'],
      surfaces: ['plinth', 'reading desk', 'velvet stand'],
      goals: ['jade mask', 'bronze bell', 'star map'],
      clutter: ['ticket stub', 'dust cloth', 'catalogue', 'umbrella', 'paper cup', 'postcard'],
    },
    {
      name: 'Research station',
      rooms: ['Airlock', 'Mess Hall', 'Greenhouse', 'Laboratory', 'Radio Room', 'Generator Room', 'Sick Bay', 'Garage', 'Cold Store', 'Observatory'],
      boxes: ['cabinet', 'supply crate', 'locker', 'tool box', 'freezer', 'desk drawer'],
      surfaces: ['instrument rack', 'lab bench', 'steel desk'],
      goals: ['ice core', 'data tape', 'spare antenna'],
      clutter: ['wool hat', 'thermos', 'seed packet', 'cracked mug', 'playing cards', 'spare glove'],
    },
  ];

  // Shortest solution allowed for each level.
  const LEVELS = {
    easy: { rooms: 4, boxes: 2, clutter: 2, door: false, chest: false, dark: false, optimal: [5, 9] },
    medium: { rooms: 6, boxes: 3, clutter: 3, door: false, chest: true, dark: false, optimal: [11, 16] },
    hard: { rooms: 8, boxes: 4, clutter: 4, door: true, chest: true, dark: true, optimal: [19, 28] },
  };

  function rng(seed) {
    let a = seed >>> 0;
    const next = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      pick: (list) => list[Math.floor(next() * list.length)],
      shuffle(list) {
        const out = [...list];
        for (let i = out.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
      },
    };
  }

  // ---------- Making a game ----------

  function draft(level, r) {
    const cfg = LEVELS[level];
    const theme = r.pick(THEMES);
    const names = r.shuffle(theme.rooms).slice(0, cfg.rooms);
    const rooms = {};
    const at = {};
    names.forEach((name, i) => {
      if (i === 0) {
        rooms[name] = { x: 0, y: 0, exits: {} };
        at['0,0'] = name;
        return;
      }
      for (;;) {
        const from = r.pick(names.slice(0, i));
        const dir = r.pick(Object.keys(DIRS));
        const x = rooms[from].x + DIRS[dir][0];
        const y = rooms[from].y + DIRS[dir][1];
        if (at[`${x},${y}`]) continue;
        at[`${x},${y}`] = name;
        rooms[name] = { x, y, exits: { [OPPOSITE[dir]]: { to: from } } };
        rooms[from].exits[dir] = { to: name };
        break;
      }
    });

    const start = names[0];
    const [doorColour, chestColour] = r.shuffle(COLOURS);
    const boxes = {};
    for (const b of r.shuffle(theme.boxes).slice(0, cfg.boxes)) boxes[b] = { room: r.pick(names), surface: false };
    const target = r.pick(theme.surfaces);
    boxes[target] = { room: r.pick(names), surface: true };

    const goal = r.pick(theme.goals);
    const items = {};
    const anywhere = () => (r.next() < 0.5 ? `room:${r.pick(names)}` : `box:${r.pick(Object.keys(boxes).filter((b) => b !== target && !boxes[b].key))}`);

    if (cfg.chest) {
      boxes[`${chestColour} chest`] = { room: r.pick(names), surface: false, key: `${chestColour} key` };
      items[goal] = `box:${chestColour} chest`;
      items[`${chestColour} key`] = anywhere();
    } else {
      items[goal] = anywhere();
    }
    let door = null;
    if (cfg.door) {
      const from = r.pick(names);
      const dir = r.pick(Object.keys(rooms[from].exits));
      const to = rooms[from].exits[dir].to;
      door = { name: `${doorColour} door`, key: `${doorColour} key` };
      rooms[from].exits[dir].door = door.name;
      rooms[to].exits[OPPOSITE[dir]].door = door.name;
      items[door.key] = anywhere();
    }
    let dark = null;
    if (cfg.dark) {
      dark = r.pick(names.slice(1));
      items.lantern = anywhere();
    }
    for (const c of r.shuffle(theme.clutter).slice(0, cfg.clutter)) items[c] = anywhere();

    let note = null;
    if (cfg.chest) {
      const key = `${chestColour} key`;
      const [kind, where] = items[key].split(':');
      note = `The ${key} is ${kind === 'room' ? `on the floor of the ${where}` : `in the ${where}, in the ${boxes[where].room}`}.`;
      items.note = `room:${r.pick(names)}`;
    }
    return { theme: theme.name, level, start, rooms, boxes, items, door, dark, goal, target, targetRoom: boxes[target].room, note };
  }

  function makeGame(level, seed) {
    if (!LEVELS[level]) throw new Error(`No level called ${level}.`);
    const r = rng(seed * 7919 + { easy: 1, medium: 2, hard: 3 }[level]);
    const [lo, hi] = LEVELS[level].optimal;
    for (let i = 0; i < 20000; i++) {
      const world = draft(level, r);
      const plan = solve(world, startState(world));
      if (!plan || plan.length < lo || plan.length > hi) continue;
      if (world.door && !plan.some((c) => c.startsWith(`unlock ${world.door.name}`))) continue;
      if (world.dark && !plan.includes('light lantern')) continue;
      world.id = `${level}-${seed}`;
      world.optimal = plan.length;
      return world;
    }
    throw new Error(`Could not make a ${level} game from seed ${seed}.`);
  }

  function startState(world) {
    const s = { room: world.start, loc: { ...world.items }, open: {}, unlocked: {}, lit: false, seen: {} };
    look(world, s);
    return s;
  }

  // ---------- What the player can see ----------

  const article = (n) => (/^[aeiou]/.test(n) ? `an ${n}` : `a ${n}`);
  const list = (names) => names.map(article).join(', ');
  const canSee = (world, s) => s.room !== world.dark || (s.lit && s.loc.lantern === 'inv');
  const isOpen = (world, s, box) => world.boxes[box].surface || !!s.open[box];
  const itemsAt = (s, place) => Object.keys(s.loc).filter((i) => s.loc[i] === place);
  const boxesHere = (world, s) => (canSee(world, s) ? Object.keys(world.boxes).filter((b) => world.boxes[b].room === s.room) : []);
  const isLocked = (world, s, thing) => (world.boxes[thing] ? !!world.boxes[thing].key && !s.unlocked[thing] : thing === world.door?.name && !s.unlocked[thing]);

  function reachable(world, s) {
    if (!canSee(world, s)) return [];
    return [...itemsAt(s, `room:${s.room}`), ...boxesHere(world, s).filter((b) => isOpen(world, s, b)).flatMap((b) => itemsAt(s, `box:${b}`))];
  }

  // Describes the room and records what the player now knows. Seen facts never go away.
  function look(world, s) {
    s.seen[`room:${s.room}`] = true;
    const exits = Object.entries(world.rooms[s.room].exits).map(([dir, e]) => {
      const locked = e.door && isLocked(world, s, e.door);
      return `${dir} to the ${e.to}${e.door ? ` (${e.door}, ${locked ? 'locked' : 'open'})` : ''}`;
    });
    const lines = [`== ${s.room} ==`];
    if (!canSee(world, s)) {
      lines.push('It is too dark to see anything here. You need a light.');
    } else {
      s.seen[`lit:${s.room}`] = true;
      for (const b of boxesHere(world, s)) {
        const inside = itemsAt(s, `box:${b}`);
        if (isOpen(world, s, b)) {
          for (const i of inside) s.seen[`item:${i}`] = true;
          lines.push(`There is ${article(b)} here. ${world.boxes[b].surface ? 'On' : 'In'} it: ${inside.length ? list(inside) : 'nothing'}.`);
        } else {
          lines.push(`There is ${article(b)} here (${isLocked(world, s, b) ? 'locked' : 'closed'}).`);
        }
      }
      const floor = itemsAt(s, `room:${s.room}`);
      for (const i of floor) s.seen[`item:${i}`] = true;
      if (floor.length) lines.push(`On the floor: ${list(floor)}.`);
    }
    lines.push(`Exits: ${exits.join('; ')}.`);
    return lines.join('\n');
  }

  function intro(world) {
    return `Your task: find the ${world.goal} and put it on the ${world.target} in the ${world.targetRoom}.`;
  }

  // ---------- Commands ----------

  const FILLER = /\b(the|a|an|some|to|my)\b/g;
  const clean = (t) => t.toLowerCase().replace(/[^a-z\s]/g, ' ').replace(FILLER, ' ').replace(/\s+/g, ' ').trim();

  // Finds what the player means: the full name, or a last word that fits only one thing.
  function match(words, names) {
    const w = clean(words);
    if (!w) return null;
    const exact = names.find((n) => clean(n) === w);
    if (exact) return exact;
    const partial = names.filter((n) => clean(n).endsWith(` ${w}`));
    return partial.length === 1 ? partial[0] : null;
  }

  const SYNONYMS = [
    [/^(walk|move|head|run|enter|return|go back)\b/, 'go'],
    [/^(get|grab|pick up|collect|remove)\b/, 'take'],
    [/^(place|set|insert|leave) (.+) (on|onto|in|into|inside)\b/, 'put $2 $3'],
    [/^(put down|discard)\b/, 'drop'],
    [/^(turn on|switch on|ignite)\b/, 'light'],
    [/^(i|inv|check inventory)$/, 'inventory'],
    [/^(l|look around)$/, 'look'],
    [/^(x|inspect|look at|check|look in|look inside|search)\b/, 'examine'],
  ];

  // Runs one command. Returns the new state, the reply, and whether the game understood and allowed it.
  function step(world, state, input) {
    const s = structuredClone(state);
    let c = clean(input);
    for (const [from, to] of SYNONYMS) {
      if (from.test(c)) { c = c.replace(from, to); break; }
    }
    if (/^(n|e|s|w|north|east|south|west)$/.test(c)) c = `go ${c}`;
    const no = (text) => ({ state, text, ok: false, won: false });
    const yes = (text, won = false) => ({ state: s, text, ok: true, won });
    const [verb] = c.split(' ');
    const rest = c.slice(verb.length).trim();
    const held = itemsAt(s, 'inv');
    const here = boxesHere(world, s);
    const exits = world.rooms[s.room].exits;
    const doors = Object.values(exits).filter((e) => e.door).map((e) => e.door);
    const blind = !canSee(world, s);

    if (verb === 'look' && !rest) return yes(look(world, s));

    if (verb === 'inventory') return yes(held.length ? `You are carrying: ${list(held)}.` : 'You are carrying nothing.');

    if (verb === 'go') {
      const word = rest.split(' ')[0];
      const dir = Object.keys(DIRS).find((d) => d === word || d[0] === word) || Object.keys(exits).find((d) => clean(exits[d].to) === rest);
      if (!dir) return no(`You can't go there from here. Exits: ${Object.keys(exits).join(', ')}.`);
      const exit = exits[dir];
      if (!exit) return no(`There is no way ${dir} from here. Exits: ${Object.keys(exits).join(', ')}.`);
      if (exit.door && isLocked(world, s, exit.door)) {
        s.seen[`door:${exit.door}`] = true;
        return no(`The ${exit.door} is locked.`);
      }
      s.room = exit.to;
      return yes(look(world, s));
    }

    if (verb === 'take') {
      const words = rest.split(/ (?:from|off|out of|in|on) /)[0];
      if (blind) return no('It is too dark to find anything.');
      const item = match(words, reachable(world, s));
      if (!item) return no(match(words, held) ? `You already have that.` : `You can't see any "${words}" here that you could take.`);
      s.loc[item] = 'inv';
      s.seen[`item:${item}`] = true;
      return yes(`You take the ${item}.`);
    }

    if (verb === 'drop') {
      const item = match(rest, held);
      if (!item) return no(`You are not carrying "${rest}".`);
      s.loc[item] = `room:${s.room}`;
      return yes(`You drop the ${item}.`);
    }

    if (verb === 'open') {
      if (blind) return no('It is too dark to find anything.');
      const thing = match(rest, [...here, ...doors]);
      if (!thing) return no(`There is no "${rest}" here to open.`);
      if (isLocked(world, s, thing)) return no(`The ${thing} is locked.`);
      if (doors.includes(thing)) return no(`The ${thing} is already open.`);
      if (world.boxes[thing].surface) return no(`You can't open the ${thing}.`);
      if (s.open[thing]) return no(`The ${thing} is already open.`);
      s.open[thing] = true;
      s.seen[`box:${thing}`] = true;
      const inside = itemsAt(s, `box:${thing}`);
      for (const i of inside) s.seen[`item:${i}`] = true;
      return yes(`You open the ${thing}. In it: ${inside.length ? list(inside) : 'nothing'}.`);
    }

    if (verb === 'unlock') {
      const [what, tool] = rest.split(' with ');
      if (blind && !doors.length) return no('It is too dark to find anything.');
      const thing = match(what, [...here, ...doors]);
      if (!thing) return no(`There is no "${what}" here to unlock.`);
      if (!isLocked(world, s, thing)) return no(`The ${thing} is not locked.`);
      if (!tool) return no('Unlock it with what? Say: unlock <thing> with <key>.');
      const key = match(tool, held);
      if (!key) return no(`You are not carrying "${tool}".`);
      const needed = world.boxes[thing]?.key || world.door.key;
      if (key !== needed) return no(`The ${key} does not fit the ${thing}.`);
      s.unlocked[thing] = true;
      return yes(`You unlock the ${thing} with the ${key}.${doors.includes(thing) ? ' It swings open.' : ' It is still closed.'}`);
    }

    if (verb === 'light') {
      if (!match(rest, ['lantern'])) return no(`You can't light "${rest}".`);
      if (s.loc.lantern !== 'inv') return no('You are not carrying a lantern.');
      if (s.lit) return no('The lantern is already lit.');
      s.lit = true;
      return yes(s.room === world.dark ? `You light the lantern.\n${look(world, s)}` : 'You light the lantern.');
    }

    if (verb === 'put') {
      const m = rest.match(/^(.+?) (?:on|onto|in|into|inside) (.+)$/);
      if (!m) return no('Say: put <item> on <thing>.');
      const item = match(m[1], held);
      if (!item) return no(`You are not carrying "${m[1]}".`);
      const box = match(m[2], here);
      if (!box) return no(`There is no "${m[2]}" here.`);
      if (!isOpen(world, s, box)) return no(`The ${box} is closed.`);
      s.loc[item] = `box:${box}`;
      const won = item === world.goal && box === world.target;
      return yes(`You put the ${item} ${world.boxes[box].surface ? 'on' : 'in'} the ${box}.${won ? ' You have done it. You win!' : ''}`, won);
    }

    if (verb === 'read' || verb === 'examine') {
      const names = [...held, ...reachable(world, s)];
      const item = match(rest, names);
      if (item === 'note') {
        s.seen['note'] = true;
        return yes(`The note says: "${world.note}"`);
      }
      if (item) return verb === 'read' ? no(`There is nothing to read on the ${item}.`) : yes(`Just ${article(item)}.`);
      const box = match(rest, here);
      if (box && verb === 'examine') {
        if (!isOpen(world, s, box)) return yes(`The ${box} is ${isLocked(world, s, box) ? 'locked' : 'closed'}.`);
        const inside = itemsAt(s, `box:${box}`);
        return yes(`${world.boxes[box].surface ? 'On' : 'In'} the ${box}: ${inside.length ? list(inside) : 'nothing'}.`);
      }
      return no(`You can't see any "${rest}" here.`);
    }

    return no(`I don't understand "${input.trim().slice(0, 60)}". Verbs: go, look, take, drop, open, unlock, light, put, read, examine, inventory.`);
  }

  // ---------- Finding the shortest way ----------

  // Every command worth considering. With knownOnly, just those a player could think of from what they have seen.
  function moves(world, s, { knownOnly = false, all = false } = {}) {
    const out = [];
    const useful = (i) => all || i === world.goal || i === 'lantern' || i === world.door?.key || Object.values(world.boxes).some((b) => b.key === i);
    const has = (i) => s.loc[i] === 'inv';
    for (const i of reachable(world, s)) if (useful(i) && (!knownOnly || s.seen[`item:${i}`])) out.push(`take ${i}`);
    for (const b of boxesHere(world, s)) {
      if (knownOnly && !s.seen[`lit:${s.room}`]) continue;
      if (isLocked(world, s, b)) { if (has(world.boxes[b].key)) out.push(`unlock ${b} with ${world.boxes[b].key}`); }
      else if (!isOpen(world, s, b)) out.push(`open ${b}`);
    }
    if (has('lantern') && !s.lit) out.push('light lantern');
    if (has(world.goal) && boxesHere(world, s).includes(world.target)) out.push(`put ${world.goal} on ${world.target}`);
    for (const [dir, e] of Object.entries(world.rooms[s.room].exits)) {
      if (e.door && isLocked(world, s, e.door)) { if (has(world.door.key)) out.push(`unlock ${e.door} with ${world.door.key}`); }
      else out.push(`go ${dir}`);
    }
    return out;
  }

  // The parts of the state that matter for winning.
  const hash = (s) => JSON.stringify([s.room, Object.keys(s.loc).sort().map((i) => s.loc[i]), Object.keys(s.open).sort(), Object.keys(s.unlocked).sort(), s.lit]);

  // A fast copy-and-apply for the search. It trusts that the move came from moves().
  function apply(world, s, move) {
    const t = { ...s };
    const [verb, ...words] = move.split(' ');
    const rest = words.join(' ');
    if (verb === 'go') t.room = world.rooms[s.room].exits[rest].to;
    else if (verb === 'take') t.loc = { ...s.loc, [rest]: 'inv' };
    else if (verb === 'open') t.open = { ...s.open, [rest]: true };
    else if (verb === 'unlock') t.unlocked = { ...s.unlocked, [rest.split(' with ')[0]]: true };
    else if (verb === 'light') t.lit = true;
    else if (verb === 'put') t.loc = { ...s.loc, [world.goal]: `box:${world.target}` };
    return t;
  }

  const hasWon = (world, s) => s.loc[world.goal] === `box:${world.target}`;

  // Breadth-first search, so the first plan found is a shortest one. Returns a list of commands, or null.
  function solve(world, state, { knownOnly = false, until = (s) => hasWon(world, s) } = {}) {
    if (until(state)) return [];
    // Opening a box is only worth it if something useful is inside.
    const pointless = (s, m) => !knownOnly && m.startsWith('open ') && !itemsAt(s, `box:${m.slice(5)}`).some((i) => i !== 'note' && (i === world.goal || i === 'lantern' || i.endsWith(' key')));
    const visited = new Set([hash(state)]);
    let layer = [{ s: state, path: [] }];
    while (layer.length) {
      const next = [];
      for (const { s, path } of layer) {
        for (const m of moves(world, s, { knownOnly })) {
          if (pointless(s, m)) continue;
          const t = apply(world, s, m);
          const h = hash(t);
          if (visited.has(h)) continue;
          visited.add(h);
          const p = [...path, m];
          if (until(t, m, s)) return p;
          // An honest player can't plan past something they have not seen yet.
          if (knownOnly && reveals(s, m, t)) continue;
          next.push({ s: t, path: p });
        }
      }
      layer = next;
    }
    return null;
  }

  // Would this move show the player something new?
  function reveals(s, move, t) {
    if (move.startsWith('go ')) return !s.seen[`room:${t.room}`];
    if (move.startsWith('open ')) return !s.seen[`box:${move.slice(5)}`];
    return false;
  }

  const api = { LEVELS, THEMES, DIRS, rng, makeGame, startState, step, look, intro, moves, solve, reveals, hash, hasWon, canSee, itemsAt, isLocked, isOpen, boxesHere };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Adventure = api;
})(typeof window === 'object' ? window : globalThis);

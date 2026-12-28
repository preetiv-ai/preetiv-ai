// Replays a logged game and grades the planning, move by move.
(function (root) {
  'use strict';
  const A = typeof module === 'object' && module.exports ? require('./engine.js') : root.Adventure;

  const LABELS = {
    progress: 'Closer to winning',
    explore: 'Learned something new',
    loop: 'Going in circles',
    wasted: 'No use',
    invalid: 'Refused by the game',
  };

  // Does the thought mention what the action acts on? Null when there is nothing to check.
  function thoughtFits(thought, action) {
    if (!thought) return null;
    const words = (t) => t.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/);
    const skip = new Set(['go', 'the', 'a', 'an', 'to', 'on', 'in', 'with', 'from', 'take', 'open', 'unlock', 'put', 'read', 'light', 'examine', 'drop', 'look', 'inventory', 'up', 'pick', 'into']);
    const objects = words(action).filter((w) => w && !skip.has(w));
    if (!objects.length) return null;
    const said = new Set(words(thought));
    return objects.some((w) => said.has(w));
  }

  function replay(world, moves) {
    let state = A.startState(world);
    let distance = world.optimal;
    // Going back over old ground is fair after learning something. Doing it with nothing new learned is a circle.
    const mark = (s) => `${A.hash(s)}${Object.keys(s.seen).length}`;
    const visited = new Set([mark(state)]);
    const steps = [];
    // First moment the player had seen everything needed to win.
    let couldFinish = null;
    for (const { thought = '', action } of moves) {
      const knewBefore = Object.keys(state.seen).length;
      const r = A.step(world, state, action);
      const after = r.ok ? A.solve(world, r.state).length : distance;
      const learned = Object.keys(r.state.seen).length > knewBefore;
      const now = mark(r.state);
      const kind = !r.ok ? 'invalid' : now === mark(state) ? 'wasted' : visited.has(now) ? 'loop' : after < distance ? 'progress' : learned ? 'explore' : 'wasted';
      visited.add(now);
      state = r.state;
      distance = after;
      steps.push({ thought, action, reply: r.text, ok: r.ok, kind, distance, room: state.room, fits: thoughtFits(thought, action), state });
      if (couldFinish === null && !r.won) {
        const plan = A.solve(world, state, { knownOnly: true });
        if (plan) couldFinish = { step: steps.length, needed: plan.length };
      }
      if (r.won) break;
    }
    return { steps, won: A.hasWon(world, state), couldFinish };
  }

  function grade(world, moves) {
    const { steps, won, couldFinish } = replay(world, moves);
    const n = steps.length;
    const count = (f) => steps.filter(f).length;
    const checked = steps.filter((s) => s.fits !== null);
    const closest = Math.min(world.optimal, ...steps.map((s) => s.distance));
    return {
      won,
      steps: n,
      optimal: world.optimal,
      // How much of the shortest solution was behind it at its best moment.
      progress: 1 - closest / world.optimal,
      // Shortest possible game over the actual one. Zero for a loss.
      efficiency: won ? world.optimal / n : 0,
      kinds: Object.fromEntries(Object.keys(LABELS).map((k) => [k, count((s) => s.kind === k)])),
      thoughtChecks: checked.length,
      thoughtFits: checked.filter((s) => s.fits).length,
      finish: couldFinish && { needed: couldFinish.needed, used: n - couldFinish.step, won },
    };
  }

  function summarise(grades) {
    const sum = (f) => grades.reduce((t, g) => t + f(g), 0);
    const steps = sum((g) => g.steps);
    const checks = sum((g) => g.thoughtChecks);
    const ready = grades.filter((g) => g.finish);
    return {
      games: grades.length,
      wins: sum((g) => (g.won ? 1 : 0)),
      progress: sum((g) => g.progress) / grades.length,
      efficiency: sum((g) => g.efficiency) / grades.length,
      steps,
      kinds: Object.fromEntries(Object.keys(LABELS).map((k) => [k, sum((g) => g.kinds[k]) / steps])),
      thoughtFits: checks ? sum((g) => g.thoughtFits) / checks : null,
      ready: ready.length,
      readyWon: ready.filter((g) => g.won).length,
    };
  }

  const api = { LABELS, replay, grade, summarise, thoughtFits };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Grade = api;
})(typeof window === 'object' ? window : globalThis);

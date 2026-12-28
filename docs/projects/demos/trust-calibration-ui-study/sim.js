// MADE-UP PEOPLE. They exist to test the analysis and to plan the number of participants.
// They are not evidence about how real people react, and every session is marked synthetic.
(function (root) {
  const S = typeof module !== 'undefined' ? require('./study.js') : root.Study;
  const EFFECT = { none: 0, percent: 0.6, words: 0.4, dots: 0.8 }; // assumed, not measured: how far each display is taken in
  const NONE = { none: 0, percent: 0, words: 0, dots: 0 };

  function person(n, items, heed = EFFECT, seed = 1) {
    const rand = S.random(seed * 100003 + n * 7919 + 13), norm = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
    const skill = norm() * 0.05, trust = 0.72 + norm() * 0.08, byId = new Map(items.map(i => [i.id, i]));
    const trials = S.plan(n, items, seed * 31 + n).flatMap(b => b.items.map(({ id }) => {
      const it = byId.get(id), right = Math.min(0.97, Math.max(0.5, 0.5 + (it.conf - 0.5) * 0.7 + skill));
      const first = rand() < right ? it.truth : 1 - it.truth, own = 0.55 + rand() * 0.4;
      const belief = trust + heed[b.style] * (it.conf - trust) + norm() * 0.08;
      const final = first === it.ai || rand() >= 1 / (1 + Math.exp(-8 * (belief - own))) ? first : it.ai;
      return { item: id, style: b.style, first, final, belief: S.BELIEFS.reduce((a, x) => Math.abs(x / 100 - belief) < Math.abs(a / 100 - belief) ? x : a), ms1: 2500 + rand() * 6000, ms2: 1200 + rand() * 4000 };
    }));
    return {
      study: 'trust-calibration', v: 1, id: 'made-up-' + String(n + 1).padStart(3, '0'), synthetic: true, day: '', place: n % S.PLACES, trials,
      checks: [true, rand() > 0.04],
      blocks: S.STYLES.map(style => ({ style, tell: Math.min(7, Math.max(1, Math.round(3.5 + heed[style] * 2 + norm()))) })),
      favourite: S.STYLES[Math.floor(rand() * 4)],
    };
  }
  const people = (count, items, heed, seed) => Array.from({ length: count }, (_, n) => person(n, items, heed, seed));
  const api = { EFFECT, NONE, person, people };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(this);

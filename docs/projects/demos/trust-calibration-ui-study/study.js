// The study's design: who sees what, in which order, and what one finished session looks like.
// Plain script in the browser (window.Study), require() in Node.
(function (root) {
  const STYLES = ['none', 'percent', 'words', 'dots'];
  const NAMES = { none: 'Answer only', percent: 'Percentage', words: 'Words', dots: 'Times out of 20' };
  const BELIEFS = [0, 25, 50, 60, 70, 80, 90, 100];
  // Each style comes first, second, third and last once, and follows each other style once.
  const ORDERS = [[0, 1, 3, 2], [1, 2, 0, 3], [2, 3, 1, 0], [3, 0, 2, 1]];
  // Places 0-15 cover every mix of style order and photo set. This walks them so any 4 in a row are balanced for both.
  const PLACES = 16;

  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, rand) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // items: [{id, set 0-3, ...}]. Returns four blocks, each with one style and one set of photos.
  function plan(place, items, seed) {
    const p = ((place % PLACES) + PLACES) % PLACES, order = ORDERS[p % 4], shift = (Math.floor(p / 4) + p) % 4, rand = random(seed);
    return order.map(k => ({
      style: STYLES[k],
      items: shuffle(items.filter(it => it.set === (k + shift) % 4), rand).map(it => ({ id: it.id, flip: rand() < 0.5 })),
    }));
  }

  function wording(conf) {
    return conf < 0.6 ? 'Not sure' : conf < 0.7 ? 'Leaning this way' : conf < 0.8 ? 'Fairly sure' : conf < 0.9 ? 'Sure' : 'Very sure';
  }

  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  // Returns a reason the session can't be used, or '' if it is whole. Results arrive as pasted text, so check everything.
  function problem(s, items) {
    if (!isObj(s) || s.study !== 'trust-calibration' || s.v !== 1) return 'not a result from this study';
    if (typeof s.id !== 'string' || !/^[a-z0-9-]{6,40}$/.test(s.id)) return 'no valid id';
    if (typeof s.synthetic !== 'boolean') return 'does not say whether it is made up';
    if (!Array.isArray(s.trials) || s.trials.length !== items.length) return 'not finished';
    const byId = new Map(items.map(i => [i.id, i])), seen = new Set(), setStyle = {};
    for (const t of s.trials) {
      const it = isObj(t) && byId.get(t.item);
      if (!it || seen.has(t.item)) return 'has an unknown or repeated photo';
      seen.add(t.item);
      if (!STYLES.includes(t.style) || (setStyle[it.set] ??= t.style) !== t.style) return 'has a wrong display style';
      if (![0, 1].includes(t.first) || ![0, 1].includes(t.final) || !BELIEFS.includes(t.belief)) return 'has a missing answer';
      if (![t.ms1, t.ms2].every(m => Number.isFinite(m) && m >= 0)) return 'has a missing time';
    }
    if (new Set(Object.values(setStyle)).size !== 4) return 'has a repeated display style';
    if (!Array.isArray(s.checks) || s.checks.length !== 2 || !s.checks.every(c => typeof c === 'boolean')) return 'has no attention checks';
    if (!Array.isArray(s.blocks) || s.blocks.length !== 4 || !s.blocks.every(b => isObj(b) && STYLES.includes(b.style) && [1, 2, 3, 4, 5, 6, 7].includes(b.tell))
      || new Set(s.blocks.map(b => b.style)).size !== 4) return 'has a missing rating';
    if (!STYLES.includes(s.favourite)) return 'has no favourite';
    return '';
  }

  const api = { STYLES, NAMES, BELIEFS, ORDERS, PLACES, random, shuffle, plan, wording, problem };
  if (typeof module !== 'undefined') module.exports = api; else root.Study = api;
})(this);

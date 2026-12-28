// The analysis, fixed before any real person has taken part. See "Analysis plan" in the README.
(function (root) {
  const S = typeof module !== 'undefined' ? require('./study.js') : root.Study;
  const NEEDED = 48;            // people to collect before comparing styles
  const SURE = 0.8, UNSURE = 0.7; // the AI's surest photos are 80% and up, its least sure under 70%
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
  const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };

  function excluded(s) {
    if (!s.checks.every(Boolean)) return 'missed an attention check';
    const t = s.trials.map(x => x.ms1).sort((a, b) => a - b);
    if ((t[19] + t[20]) / 2 < 1000) return 'answered in under a second on a typical photo';
    return '';
  }

  // One person, one style: the numbers every comparison is built from.
  function score(s, style, byId) {
    const t = s.trials.filter(x => x.style === style).map(x => ({ ...x, ...byId.get(x.item) }));
    const agree = x => +(x.final === x.ai);
    return {
      set: t[0].set,
      gap: mean(t.filter(x => x.conf >= SURE).map(agree)) - mean(t.filter(x => x.conf < UNSURE).map(agree)),
      off: mean(t.map(x => Math.abs(x.belief / 100 - x.conf))),
      alone: mean(t.map(x => +(x.first === x.truth))),
      withAI: mean(t.map(x => +(x.final === x.truth))),
      seconds: mean(t.map(x => x.ms2)) / 1000,
      tell: s.blocks.find(b => b.style === style).tell,
      wrongMet: t.filter(x => x.ai !== x.truth && x.first === x.truth).length,
      wrongTaken: t.filter(x => x.ai !== x.truth && x.first === x.truth && x.final === x.ai).length,
      rightMet: t.filter(x => x.ai === x.truth && x.first !== x.truth).length,
      rightTaken: t.filter(x => x.ai === x.truth && x.first !== x.truth && x.final === x.ai).length,
    };
  }

  // Two-sided sign-flip test on paired differences: how often would random signs give a mean this far from 0?
  function signFlip(d, draws = 20000, seed = 121) {
    const rand = S.random(seed), goal = Math.abs(d.reduce((a, b) => a + b, 0)) - 1e-9;
    let hits = 0;
    for (let i = 0; i < draws; i++) {
      let t = 0;
      for (const x of d) t += rand() < 0.5 ? x : -x;
      if (Math.abs(t) >= goal) hits++;
    }
    return (hits + 1) / (draws + 1);
  }
  function holm(ps) {
    const order = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = [];
    let top = 0;
    order.forEach(([p, i], k) => { top = Math.max(top, Math.min(1, p * (ps.length - k))); out[i] = top; });
    return out;
  }
  // 95% range from resampling people.
  function range(people, stat, draws = 2000, seed = 7) {
    const rand = S.random(seed), v = [];
    for (let i = 0; i < draws; i++) {
      const x = stat(people.map(() => people[Math.floor(rand() * people.length)]));
      if (Number.isFinite(x)) v.push(x);
    }
    v.sort((a, b) => a - b);
    return v.length ? [v[Math.floor(v.length * 0.025)], v[Math.min(v.length - 1, Math.floor(v.length * 0.975))]] : [NaN, NaN];
  }

  function compare(people, draws) {
    // Some photo sets are easier than others. Take each set's average off first, so that difference isn't counted as noise.
    const bySet = [0, 1, 2, 3].map(k => mean(people.flatMap(p => S.STYLES.filter(s => p[s].set === k).map(s => p[s].gap))));
    const own = x => x.gap - bySet[x.set];
    const rows = S.STYLES.slice(1).map(style => {
      const d = people.map(p => own(p[style]) - own(p.none));
      return { style, diff: mean(d), sd: sd(d), range: range(d, mean), p: signFlip(d, draws) };
    });
    holm(rows.map(r => r.p)).forEach((p, i) => { rows[i].pAdjusted = p; });
    return rows;
  }

  function analyse(sessions, items, { early = false } = {}) {
    const good = [], dropped = [], seen = new Set();
    for (const s of sessions) {
      const why = S.problem(s, items) || (seen.has(s.id) ? 'is a repeat' : excluded(s));
      if (why) dropped.push({ id: String(s?.id ?? '').slice(0, 40), why }); else good.push(s);
      if (s?.id) seen.add(s.id);
    }
    const synthetic = good.filter(s => s.synthetic).length;
    if (synthetic && synthetic < good.length) throw new Error('Made-up and real sessions must not be mixed.');
    const byId = new Map(items.map(i => [i.id, i]));
    const people = good.map(s => Object.fromEntries(S.STYLES.map(k => [k, score(s, k, byId)])));
    const levels = [...new Set(items.map(i => i.level))].sort();
    const styles = !people.length ? [] : S.STYLES.map(style => {
      const col = f => people.map(p => p[style][f]);
      const share = (a, b) => list => { const d = list.reduce((s, p) => s + p[style][b], 0); return d ? list.reduce((s, p) => s + p[style][a], 0) / d : NaN; };
      const taken = (a, b) => ({ value: share(a, b)(people), range: range(people, share(a, b)), n: people.reduce((s, p) => s + p[style][b], 0) });
      const all = good.flatMap(s => s.trials.filter(t => t.style === style).map(t => ({ ...t, ...byId.get(t.item) })));
      return {
        style, gap: mean(col('gap')), off: mean(col('off')), alone: mean(col('alone')), withAI: mean(col('withAI')),
        seconds: mean(col('seconds')), tell: mean(col('tell')), favourite: good.filter(s => s.favourite === style).length,
        wrongTaken: taken('wrongTaken', 'wrongMet'), rightTaken: taken('rightTaken', 'rightMet'),
        curve: levels.map(l => { const t = all.filter(x => x.level === l); return { level: l, agree: mean(t.map(x => +(x.final === x.ai))), belief: mean(t.map(x => x.belief / 100)) }; }),
      };
    });
    const enough = good.length >= NEEDED;
    return {
      synthetic: synthetic > 0, received: sessions.length, used: good.length, dropped, needed: NEEDED, enough, styles,
      // Kept back until everyone planned has taken part, because checking early makes false wins more likely.
      comparisons: enough || (early && good.length >= 8) ? compare(people) : null,
    };
  }

  function csv(sessions, items) {
    const byId = new Map(items.map(i => [i.id, i]));
    const head = 'person,made_up,trial,style,photo,ai_confidence,ai_right,first_right,first_matches_ai,final_right,final_matches_ai,belief,ms_first,ms_after_ai';
    return [head, ...sessions.filter(s => !S.problem(s, items)).flatMap(s => s.trials.map((t, n) => {
      const i = byId.get(t.item);
      return [s.id, +s.synthetic, n + 1, t.style, t.item, i.conf, +(i.ai === i.truth), +(t.first === i.truth), +(t.first === i.ai), +(t.final === i.truth), +(t.final === i.ai), t.belief, Math.round(t.ms1), Math.round(t.ms2)].join(',');
    }))].join('\n') + '\n';
  }

  const api = { NEEDED, analyse, compare, score, signFlip, holm, csv, mean, sd };
  if (typeof module !== 'undefined') module.exports = api; else root.Analysis = api;
})(this);

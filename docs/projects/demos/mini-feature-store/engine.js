// The page's own copy of the feature sums. tests/engine.test.mjs holds it to the Python answers.
(function (root) {
  const DAY = 86400;

  function compute(features, events, t) {
    const out = {};
    for (const f of features) {
      const hits = events.filter(e => e.t <= t && e.t > t - f.days * DAY && (!f.where || e[f.where[0]] === f.where[1]));
      const total = hits.reduce((a, e) => a + (f.column ? e[f.column] : 0), 0);
      out[f.name] = f.agg === "count" ? hits.length
        : f.agg === "sum" ? total
        : !hits.length ? null
        : f.agg === "mean" ? total / hits.length
        : f.agg === "max" ? Math.max(...hits.map(e => e[f.column]))
        : (t - Math.max(...hits.map(e => e.t))) / DAY;
    }
    return out;
  }

  const same = (a, b) => a === null || b === null ? a === b
    : Math.abs(a - b) <= Math.max(1e-6, 1e-9 * Math.max(Math.abs(a), Math.abs(b)));

  // How the online store answers under each setup: live sums, an old snapshot, or a damaged feed.
  function serve(features, events, t, setup) {
    if (setup.every) {
      const at = Math.floor(t / setup.every) * setup.every;
      const known = events.some(e => e.t <= at);
      const none = Object.fromEntries(features.map(f => [f.name, null]));
      return { at: known ? at : null, values: known ? compute(features, events, at) : none, count: 0 };
    }
    let feed = events.filter(e => e.t <= t);
    const last = feed.filter(e => !e.is_return).at(-1);
    if (setup.fault === "lost") feed = feed.filter(e => e !== last);
    if (setup.fault === "twice" && last) feed = [...feed, { ...last, id: last.id + "x" }];
    if (setup.fault === "pence") feed = feed.map(e => ({ ...e, amount: e.amount * 100 }));
    return { at: t, values: compute(features, feed, t), count: feed.length };
  }

  // The checker: what differs, and the simplest cause that explains it.
  function check(features, events, t, answer) {
    const truth = compute(features, events, t);
    const wrong = features.map(f => f.name).filter(n => !same(answer.values[n], truth[n]));
    const count = events.filter(e => e.t <= t).length;
    const cause = !wrong.length ? null : answer.at === null ? "never computed" : answer.at < t ? "stale"
      : answer.count < count ? "missing event" : answer.count > count ? "extra event" : "calculation";
    return { truth, wrong, cause };
  }

  root.engine = { compute, serve, check, same, DAY };
})(typeof window === "undefined" ? globalThis : window);

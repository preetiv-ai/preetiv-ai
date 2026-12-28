// The alerting rules from oncall/policy.py. tests/test_parity.py checks that both give the same answers.
const Oncall = (() => {
  const OK = 0;
  const memory = p => Math.max(p.clearAfter, ...Object.values(p.routes).flatMap(r => Object.values(r)));
  const fresh = () => ({ recent: [], told: {}, since: {}, incident: 0 });

  function step(state, level, now, p) {
    state.recent = [...state.recent, level].slice(-memory(p));
    const out = [];
    for (const [channel, levels] of Object.entries(p.routes)) {
      const told = state.told[channel] || OK, pairs = Object.entries(levels).map(([l, n]) => [+l, n]);
      let due = OK;
      for (const [lv, runs] of pairs) {
        const last = state.recent.slice(-runs);
        if (last.length === runs && Math.min(...last) >= lv) due = Math.max(due, lv);
      }
      const calm = state.recent.slice(-p.clearAfter), top = Math.max(...calm);
      const still = Math.max(OK, ...pairs.map(x => x[0]).filter(lv => lv <= top));
      let action = null, next;
      if (due > told) { action = told ? "worse" : "open"; next = due; }
      else if (told && calm.length === p.clearAfter && still < told) { action = still ? "eased" : "resolved"; next = still; }
      else if (told && level && p.remind && channel === "slack" && now - state.since[channel] >= p.remind) { action = "remind"; next = told; }
      if (action) {
        if (action === "open" && !Object.values(state.told).some(Boolean)) state.incident++;
        state.told[channel] = next;
        state.since[channel] = now;
        out.push([channel, action, next, state.incident]);
      }
    }
    return out;
  }
  return { step, fresh };
})();
if (typeof module !== "undefined") module.exports = Oncall;

// The traffic split and the statistics, line for line the same as model_registry/routing.py and stats.py.
// tests/test_parity.py checks that both give the same numbers on the same flights.
(function (root) {
  const K = [], H = [];
  for (let n = 2; K.length < 64; n++) {
    let prime = true;
    for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
    if (!prime) continue;
    const frac = x => ((x - Math.floor(x)) * 4294967296) | 0;
    if (H.length < 8) H.push(frac(Math.sqrt(n)));
    K.push(frac(Math.cbrt(n)));
  }
  const W = new Int32Array(64), rot = (x, k) => (x >>> k) | (x << (32 - k));

  /** First two 32-bit words of SHA-256 of an ASCII string under 56 characters. */
  function sha(text) {
    const m = new Int32Array(16), h = H.slice(), n = text.length;
    if (n > 55) throw new Error("text is too long for this short SHA-256");
    for (let i = 0; i < n; i++) m[i >> 2] |= text.charCodeAt(i) << (24 - (i % 4) * 8);
    m[n >> 2] |= 0x80 << (24 - (n % 4) * 8);
    m[15] = n * 8;
    for (let i = 0; i < 64; i++) {
      if (i < 16) W[i] = m[i];
      else {
        const a = W[i - 15], b = W[i - 2];
        W[i] = (W[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + W[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) | 0;
      }
    }
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    return [(h[0] + a) >>> 0, (h[1] + b) >>> 0];
  }

  function bucket(salt, unit) {
    const [hi, lo] = sha(salt + ":" + unit);
    return (hi * 2 ** 20 + (lo >>> 12)) / 2 ** 52;
  }
  const arm = (salt, unit, share) => (bucket(salt, unit) < share ? "challenger" : "champion");

  const ALPHA = 0.05, MIN = 500;
  const newState = () => ({ n: 0, sum: 0, sq: 0, champion: { n: 0, sum: 0 }, challenger: { n: 0, sum: 0 } });
  const guess = (a, b) => (a.n ? a.sum / a.n : b.n ? b.sum / b.n : 0);

  function update(s, arm, share, loss) {
    const ga = guess(s.champion, s.challenger), gb = guess(s.challenger, s.champion);
    let score = gb - ga;
    if (arm === "challenger") score += (loss - gb) / share;
    else score -= (loss - ga) / (1 - share);
    s.n++; s.sum += score; s.sq += score * score;
    s[arm].n++; s[arm].sum += loss;
    return s;
  }

  function interval(s, expected, floor = MIN) {
    if (s.n < floor || !s.champion.n || !s.challenger.n) return null;
    const mean = s.sum / s.n, sd = Math.sqrt(Math.max(s.sq / s.n - mean * mean, 0));
    const k = -2 * Math.log(ALPHA), r = (s.n * (k + Math.log(k + 1))) / expected + 1;
    const half = sd * Math.sqrt(((2 * r) / (s.n * (r - 1))) * Math.log(Math.sqrt(r) / ALPHA));
    return [mean, mean - half, mean + half];
  }

  function verdict(s, expected, min = MIN) {
    const ci = interval(s, expected);
    if (!ci || s.n < min) return "too early";
    return ci[2] < 0 ? "challenger better" : ci[1] > 0 ? "challenger worse" : "no clear difference yet";
  }

  /** Unpack one flight: which versions warned, and 0 on time, 1 late, 2 no outcome. */
  const cost = (byte, version) => {
    const warned = (byte >> (version - 1)) & 1;
    return byte >> 4 === 1 ? (warned ? 0 : 2) : warned;
  };
  const outcome = byte => byte >> 4;

  const api = { bucket, arm, newState, update, interval, verdict, cost, outcome };
  if (typeof module !== "undefined") module.exports = api; else root.AB = api;
})(this);

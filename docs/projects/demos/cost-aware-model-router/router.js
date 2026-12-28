// The Python router (model_router/text.py and router.py), ported line for line. Change both together.
const DIM = 256, MAX_TOKENS = 1024;

const isPunct = c => /^[!-\/:-@\[-`{-~]$/.test(c) || /^\p{P}$/u.test(c);
const isCjk = o => (o >= 0x4e00 && o <= 0x9fff) || (o >= 0x3400 && o <= 0x4dbf) || (o >= 0xf900 && o <= 0xfaff) || (o >= 0x20000 && o <= 0x2fa1f);

export function words(text) {
  const out = [];
  for (const chunk of text.toLowerCase().normalize("NFD").split(/\s+/)) {
    let word = "";
    for (const c of chunk) {
      if (/^[\p{Mn}\p{Cc}\p{Cf}\ufffd]$/u.test(c)) continue;
      if (isPunct(c) || isCjk(c.codePointAt(0))) {
        if (word) out.push(word);
        word = "";
        out.push(c);
      } else word += c;
    }
    if (word) out.push(word);
  }
  return out;
}

const count = (s, re) => (s.match(re) || []).length;

export function shapeFeatures(s) {
  const length = [...s].length, n = Math.max(length, 1), digits = count(s, /[0-9]/g);
  return [
    Math.log1p(length),
    Math.log1p(count(s, /\n/g)),
    Math.log1p(digits),
    Math.log1p(count(s, /\\[a-z]+/g)),
    count(s, /[=+*/^<>]/g) / n,
    digits / n,
    Math.log1p(count(s, /\?/g)),
    count(s, /(?:^|\n)[ \t]*\(?[A-J][).:]/g) >= 3 ? 1 : 0,
    /```|def |import |function /.test(s) ? 1 : 0,
    count(s, /[A-Z]/g) / n,
    Math.log1p(count(s, /[A-Za-z0-9_]+/g)),
  ];
}

export class Encoder {
  constructor(vocabText, buffer) {
    this.tokens = vocabText.split("\n");
    this.vocab = new Map(this.tokens.map((t, i) => [t, i]));
    const n = this.tokens.length;
    this.scale = new Float32Array(buffer.slice(0, n * 4));
    this.vectors = new Int8Array(buffer, n * 4);
  }
  pieces(word) {
    const unknown = [this.vocab.get("[UNK]")], chars = [...word], ids = [];
    if (chars.length > 100) return unknown;
    for (let start = 0; start < chars.length;) {
      let end = chars.length, id;
      for (; end > start; end--) {
        id = this.vocab.get((start ? "##" : "") + chars.slice(start, end).join(""));
        if (id !== undefined) break;
      }
      if (end === start) return unknown;
      ids.push(id);
      start = end;
    }
    return ids;
  }
  encode(prompt) {
    const ids = words(prompt).flatMap(w => this.pieces(w)), used = ids.slice(0, MAX_TOKENS), v = new Array(DIM).fill(0);
    for (const id of used) for (let j = 0; j < DIM; j++) v[j] += this.vectors[id * DIM + j] * this.scale[id];
    const size = Math.max(Math.hypot(...v), 1e-9 * Math.max(used.length, 1));
    return { x: [...v.map(a => a / size), ...shapeFeatures(prompt)], pieces: ids.length };
  }
}

const clip = (v, low, high) => Math.min(Math.max(v, low), high);

export class Router {
  constructor(weights, encoder) { this.w = weights; this.encoder = encoder; }
  route(prompt, worth, prices = this.w.prices) {
    const { x, pieces } = this.encoder.encode(prompt), { mean, std, heads } = this.w;
    const z = x.map((v, i) => i < DIM ? v : (v - mean[i - DIM]) / std[i - DIM]);
    const head = name => heads[name].w.reduce((sum, w, i) => sum + w * z[i], heads[name].b);
    const cost = side => {
      const [slope, base] = this.w.input_tokens[side];
      const out = Math.expm1(clip(head(side + "_out"), 0, 9)) * this.w.output_scale[side];
      return ((slope * pieces + base) * prices[side][0] + out * prices[side][1]) / 1e6;
    };
    const ok = clip(head("cheap_ok"), 0, 1), gain = Math.min(head("gain"), 1 - ok);
    const cheap = cost("cheap"), expensive = cost("expensive");
    return { use: gain * worth > expensive - cheap ? "expensive" : "cheap", gain, cheapSuccess: ok, cheapCost: cheap, expensiveCost: expensive };
  }
}

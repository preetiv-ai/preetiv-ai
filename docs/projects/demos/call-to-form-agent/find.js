// Finds typed values in spoken words: amounts, digits, times, days, names and choices from a list.
// Speech models write numbers in many ways ("4-3-2", "four three two", "$103", "a hundred and three dollars"), so all of them are read here.
const ONES = { zero: 0, oh: 0, o: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const TEENS = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const NTH = { third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, ninth: 9 };       // "one-sixth" inside a run of digits is 1 6
const FILLER = new Set(['um', 'uh', 'uhm', 'er', 'ah', 'hmm', 'mm', 'like', 'unk', 'noise']);

// "Three eights" and "three-eighths" are how speech models often write 3 8.
const DIGIT = Object.fromEntries(Object.keys(ONES).filter((w) => w.length > 3 && w !== 'zero').flatMap((w) => [[w + 's', w], ...(w === 'eight' ? [['eighth', w], ['eighths', w]] : [])]));

// Words with the turn each came from. "4-3-2" becomes three words, "forty-five" two, "$103" becomes "$ 103", "p.m." becomes "pm".
export function wordsOf(turns) {
  return turns.flatMap((t) => t.text.toLowerCase().replace(/<unk>|\[[a-z]+\]/g, ' ').replace(/\b([ap])\.? ?m\b\.?/g, ' $1m ').replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/[’`]/g, "'")
    .replace(/\$/g, ' $ ').replace(/(\d)\.(\d\d)\b/g, '$1_$2').replace(/[^a-z0-9$:_'āēīōū ]/g, ' ').split(/\s+/).filter((w) => w && !FILLER.has(w)).map((w) => ({ w: DIGIT[w] ?? w, turn: t })));
}
const num = (w) => (w !== undefined && /^\d+$/.test(w));

// A run of digits starting at word i, read one by one: { value, next }.
export function digitsAt(words, i) {
  let value = '', k = i, times = 1, last = i;
  for (; k < words.length; k++) {
    const w = words[k].w; let d;
    if (words[k + 1]?.w === 'hundred' && (ONES[w] > 0 || /^[1-9]$/.test(w))) { const n = numberAt(words, k); d = String(n.value); k = n.next - 1; }   // "one hundred and twenty seven" is 127
    else if (num(w)) d = w;
    else if (w in ONES && !(w === 'o' && !value)) d = String(ONES[w]);
    else if (w in TEENS) d = String(TEENS[w]);
    else if (w in TENS) { const n = words[k + 1]?.w; if (n in ONES && ONES[n] > 0) { d = String(TENS[w] + ONES[n]); k++; } else if (n in NTH) { d = String(TENS[w] + NTH[n]); k++; } else d = String(TENS[w]); }
    else if (value && w in NTH) d = String(NTH[w]);
    else if (value && w === 'a' && isDigit(words[k + 1]?.w)) d = '8';
    else if (w === 'double' || w === 'triple') { times = w === 'double' ? 2 : 3; continue; }
    else if (value && (w === 'to' || w === 'too' || w === 'for') && isDigit(words[k + 1]?.w)) d = w === 'for' ? '4' : '2';
    else break;
    value += d.repeat(times); times = 1; last = k + 1;
  }
  return value ? { value, next: last } : null;
}
const isDigit = (w) => num(w) || w in ONES || w in TEENS || w in TENS;
export function digitRuns(words) {
  const out = [];
  for (let i = 0; i < words.length; i++) { const d = digitsAt(words, i); if (d) { out.push({ value: d.value, from: i, to: d.next, turn: words[d.next - 1].turn }); i = d.next - 1; } }
  return out;
}

// A number said as a number ("one hundred and three"): { value, next }.
function numberAt(words, i) {
  let total = 0, part = null, k = i;
  const first = words[i]?.w;
  if (/^\d+(_\d\d)?$/.test(first)) { part = Number(first.replace('_', '.')); k++; if (words[k]?.w === 'hundred') { part *= 100; k++; } return { value: part, next: k }; }
  for (; k < words.length; k++) {
    const w = words[k].w;
    if (w in ONES && w !== 'o' && w !== 'oh') { if (part !== null && part % 10) break; part = (part ?? 0) + ONES[w]; }
    else if (w in TEENS) { if (part !== null && part % 100) break; part = (part ?? 0) + TEENS[w]; }
    else if (w in TENS) {
      if (part !== null && part % 100) { if (part < 10 && !total) part *= 100; else break; }   // "one thirty five" is 135
      part = (part ?? 0) + TENS[w];
    } else if (w === 'hundred') part = (part ?? 1) * 100;
    else if (w === 'thousand') { total += (part ?? 1) * 1000; part = null; }
    else if (w === 'a' && words[k + 1]?.w === 'hundred') continue;
    else if (w === 'and' && part !== null && part % 100 === 0 && isDigit(words[k + 1]?.w)) continue;
    else break;
  }
  return part === null && !total ? null : { value: total + (part ?? 0), next: k };
}

export function amounts(words, asked) {
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const sign = words[i].w === '$', n = numberAt(words, sign ? i + 1 : i);
    if (!n) continue;
    const unit = /^dollars?$/.test(words[n.next]?.w ?? '');
    let value = n.value;
    if (unit) { const c = numberAt(words, n.next + (words[n.next + 1]?.w === 'and' ? 2 : 1)); if (c && /^cents?$/.test(words[c.next]?.w ?? '')) value += c.value / 100; }
    if (sign || unit || asked) out.push({ value: String(Math.round(value * 100) / 100), turn: words[i].turn, weak: !(sign || unit), from: i });
    i = n.next - 1;
  }
  return out.some((o) => !o.weak) ? out.filter((o) => !o.weak) : out;
}

const clock = (h, m, half) => `${h}:${String(m).padStart(2, '0')}${half ? ' ' + half.toUpperCase() : ''}`;
export function times(words, asked) {
  const out = [];
  for (let i = 0; i < words.length; i++) {
    let w = words[i].w, h, m = 0, k = i + 1;
    const put = () => {
      let half = /^[ap]m$/.test(words[k]?.w) ? words[k].w : null;
      if (!half && words[k]?.w === 'in' && /^(morning|afternoon|evening)$/.test(words[k + 2]?.w)) half = words[k + 2].w === 'morning' ? 'am' : 'pm';
      if (h >= 1 && h <= 12 && m < 60 && (half || asked)) { out.push({ value: clock(h, m, half), turn: words[i].turn, weak: !half }); i = k - 1; }
    };
    if (w === 'noon' || w === 'midday') { out.push({ value: '12:00 PM', turn: words[i].turn }); continue; }
    if ((w === 'half' || w === 'quarter') && /^(past|to)$/.test(words[i + 1]?.w)) {
      const n = numberAt(words, i + 2);
      if (n) { h = n.value; m = w === 'half' ? 30 : 15; if (words[i + 1].w === 'to') { h = h === 1 ? 12 : h - 1; m = 45; } k = n.next; put(); }
      continue;
    }
    const c = /^(\d{1,2}):(\d\d)$/.exec(w);
    if (c) { h = +c[1]; m = +c[2]; put(); continue; }
    if (num(w) && w.length >= 3 && w.length <= 4) { h = +w.slice(0, -2); m = +w.slice(-2); put(); continue; }
    if (num(w) && w.length <= 2) h = +w; else h = ONES[w] || TEENS[w];
    if (!h || h > 12) continue;
    const a = words[k]?.w;
    if (num(a) && a.length === 2) { m = +a; k++; }
    else if (a in TEENS) { m = TEENS[a]; k++; }
    else if (a in TENS) { m = TENS[a]; k++; const b = words[k]?.w; if (b in ONES && ONES[b]) { m += ONES[b]; k++; } }
    else if ((a === 'oh' || a === 'o') && words[k + 1]?.w in ONES) { m = ONES[words[k + 1].w]; k += 2; }
    if (words[k]?.w === "o'clock") k++;
    put();
  }
  return out;
}

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'today', 'tomorrow', 'yesterday'];
export const days = (words, only = DAYS) => words.filter((x) => only.includes(x.w.replace(/s$/, ''))).map((x) => ({ value: x.w[0].toUpperCase() + x.w.replace(/s$/, '').slice(1), turn: x.turn }));

const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');          // ō and o count as the same letter
// How alike two words or phrases sound, 0 to 1: letters that sound the same count as the same, then edits are counted.
const sound = (s) => s.toLowerCase().replace(/[^a-z]/g, '').replace(/ph/g, 'f').replace(/ck|c(?![eiy])|q/g, 'k').replace(/[cz]/g, 's').replace(/[aeiouy]+/g, 'a').replace(/(.)\1+/g, '$1').replace(/[dt]/g, 't').replace(/[bp]/g, 'p').replace(/[vf]/g, 'f');
export function alike(a, b) {
  a = sound(a); b = sound(b);
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { let prev = row[0]; row[0] = i; for (let j = 1; j <= b.length; j++) { const keep = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = keep; } }
  return 1 - row[b.length] / Math.max(a.length, b.length, 1);
}
// Options said outright, or a phrase that sounds close to exactly one of them. `options` is { value: [ways of saying it] }.
export function choices(words, options, near = 0) {
  const out = [];
  for (const [value, ways] of Object.entries(options)) for (const way of ways) {
    const parts = way.split(' ');
    for (let i = 0; i + parts.length <= words.length; i++) if (parts.every((p, j) => fold(words[i + j].w) === p)) out.push({ value, turn: words[i].turn, from: i, to: i + parts.length });
  }
  if (out.length || !near) return out.sort((a, b) => a.from - b.from);
  let best = null;
  for (const [value, ways] of Object.entries(options)) for (const way of ways) for (const size of [way.split(' ').length, way.split(' ').length + 1, way.split(' ').length - 1]) for (let i = 0; size > 0 && i + size <= words.length; i++) {
    const score = alike(words.slice(i, i + size).map((x) => x.w).join(''), way);
    if (score >= near && score > (best?.score ?? 0)) best = { value, turn: words[i].turn, from: i, to: i + size, score, close: true };
  }
  return best ? [best] : [];
}

// "42 Rimu Street", "forty two rimu street": a number, up to three names, and a kind of road.
const ROADS = /^(street|st|road|rd|avenue|ave|drive|dr|lane|place|crescent|terrace|parade|way|close|grove|quay|highway)$/, FULL = { st: 'street', rd: 'road', ave: 'avenue', dr: 'drive' };
export function addresses(words) {
  const out = [], runs = digitRuns(words);
  for (const r of runs) for (let k = r.to + 1; k <= r.to + 3 && k < words.length; k++) if (ROADS.test(words[k].w)) {
    out.push({ value: [r.value, ...words.slice(r.to, k).map((x) => cap(x.w)), cap(FULL[words[k].w] ?? words[k].w)].join(' '), turn: words[k].turn, from: r.from, to: k + 1 }); break;
  }
  return out;
}

const STOP = new Set('and i i\'m i\'d i\'ll i\'ve um uh calling from here with the a an my is it it\'s can could would you your to for of on at in so but okay yes no please thanks thank we need want have lost about that this what how hi hello yeah by way just going there'.split(' '));
const cap = (w) => w.split(/(?<=['-])/).map((p) => p[0].toUpperCase() + p.slice(1)).join('').replace(/'S$/, "'s");
// "I am Ann Lee": only when the next two words are written with capitals.
const named = (words, i) => words[i + 1] && words[i].turn === words[i + 1].turn && !STOP.has(words[i].w) && new RegExp(`\\b${cap(words[i].w)}\\W+${cap(words[i + 1].w)}\\b`).test(words[i].turn.text);
export function people(words, asked) {
  const out = [];
  const take = (i) => { const got = []; for (; i < words.length && got.length < 3 && !STOP.has(words[i].w) && /^[a-zāēīōū']+$/.test(words[i].w) && words[i].w.length > 1; i++) if (words[i].w !== got.at(-1)?.w) got.push(words[i]); return got.length ? { value: got.map((x) => cap(x.w)).join(' '), turn: got[0].turn, next: i } : null; };
  for (let i = 0; i < words.length; i++) {
    if (/^(company|company's|street|bank)$/.test(words[i - 1]?.w)) continue;
    const two = words[i].w + ' ' + (words[i + 1]?.w ?? ''), three = two + ' ' + (words[i + 2]?.w ?? '');
    const at = three === 'my name is' ? i + 3 : two === "my name's" || two === 'name is' || two === 'this is' || (two.startsWith('i am ') && named(words, i + 2)) ? i + 2 : words[i].w === "i'm" && named(words, i + 1) ? i + 1 : -1;
    const got = at > 0 && take(words[at]?.w === 'also' ? at + 1 : at);
    if (got && !(two === 'this is' && got.value.split(' ').length < 2)) { out.push({ ...got, weak: two === 'this is' }); i = got.next - 1; }
  }
  if (!out.length && asked) { const i = words.findIndex((x) => !STOP.has(x.w) && !/^(it's|it|sure|yep)$/.test(x.w)), got = i >= 0 && take(i); if (got) out.push({ ...got, weak: got.value.split(' ').length < 2 }); }
  // "S M Y T H": a spelled name replaces the word it sounds like.
  for (let i = 0; i < words.length; i++) {
    let k = i, s = ''; while (/^[a-z]$/.test(words[k]?.w ?? '')) s += words[k++].w;
    if (s.length >= 3 && out.length) { const o = out.at(-1), names = o.value.split(' '), at = names.findLastIndex((n) => alike(n, s) >= 0.5 || n[0].toLowerCase() === s[0]); if (at >= 0) { names[at] = cap(s); out.push({ value: names.join(' '), turn: words[i].turn, spelled: true }); } }
    i = Math.max(i, k - 1);
  }
  return out.sort((a, b) => !!b.weak - !!a.weak);
}

// Card numbers must not be kept. Runs of 13 to 19 digits that pass the card check are blanked before anything is stored.
export function hideCards(text) {
  return text.replace(/(?:\b(?:\d+|zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple)\b[\s,.-]*){4,}/gi, (run) => {
    const digits = digitRuns(wordsOf([{ text: run }])).map((d) => d.value).join('');
    if (digits.length < 13 || digits.length > 19) return run;
    const sum = [...digits].reverse().reduce((s, d, i) => s + (i % 2 ? (d * 2 > 9 ? d * 2 - 9 : d * 2) : +d), 0);
    return sum % 10 ? run : '[card number hidden] ';
  });
}

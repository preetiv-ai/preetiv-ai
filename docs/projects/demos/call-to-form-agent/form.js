// Fills a form from a call. Give it the turns heard so far and it returns every box, how sure it is, and what staff should ask next.
// It works everything out again after each turn, so the same call always gives the same form.
import { wordsOf, digitRuns, amounts, times, days, choices, people, addresses } from './find.js';

const NOD = /^(um+|uh+|uhm|mm-?hm+|mhm|okay|ok|alright|all right|right|yeah|yes|yep|sure|thank you|thanks|great|got it|one moment.*|no problem|perfect|hmm|bye|hello)?[\s.,!?]*$/i;
const YES = /^\W*(um+|uh+)?\W*(yes|yeah|yep|correct|that's (right|correct|it)|right|exactly|sure is)\b/i, NO = /^\W*(um+|uh+)?\W*(no|nope|sorry|actually|not)\b/i;
const BYE = /(have|had)?( an?)? (great|good|nice|lovely|wonderful) (rest of your )?day/g;
const FIX = /\b(sorry|actually|i mean|no wait|wait|correction|not .{1,20} but)\b/i, AGAIN = /\b(repeat|again|say that|last|final|first|didn't (get|catch|hear)|one more)\b/i, CHECKS = /anything else/i;

const sameClock = (a, b) => a.replace(/ [AP]M/, '') === b.replace(/ [AP]M/, '') && (!/M$/.test(a) || !/M$/.test(b));
const show = (f, v) => (v == null ? '' : f.type === 'amount' ? '$' + (Number.isInteger(+v) ? v : (+v).toFixed(2)) : f.type === 'digits' && v.length === 10 ? v.replace(/(...)(...)(....)/, '$1-$2-$3') : String(v));
const aloud = (f, v) => (f.type === 'digits' ? [...v].join(' ').replace(/^(. . .) (. . .) (. . . .)$/, '$1, $2, $3') : show(f, v));
export { show };

// Turns by the same person in a row are one stretch. "Okay" and "mm-hmm" do not break up someone else's stretch.
function stretches(turns) {
  const out = [];
  turns.forEach((t, i) => {
    if (!t.text.replace(/<unk>|\[[a-z]+\]/g, '').trim()) return;
    const turn = { ...t, i }, last = out.at(-1);
    if (last && last.who === t.who) return void last.turns.push(turn);
    const before = out.at(-2);
    if (before && before.who === t.who && last.turns.every((x) => NOD.test(x.text))) { before.turns.push(turn); before.nods = [...(before.nods ?? []), ...last.turns]; out.pop(); return; }
    out.push({ who: t.who, turns: [turn] });
  });
  for (const s of out) { s.text = s.turns.map((t) => t.text).join(' '); s.words = wordsOf(s.turns); }
  return out;
}

function requestOf(form, turns) {
  const score = {}, quote = {};
  for (const t of turns) {
    const text = t.text.toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ');
    for (const [id, r] of Object.entries(form.requests)) for (const say of r.says) if (say.test(text)) { score[id] = (score[id] ?? 0) + (t.who === 'caller' ? 2 : 1.5); quote[id] ??= t.i; }
  }
  const [best, next] = Object.entries(score).sort((a, b) => b[1] - a[1]);
  if (!best) return { status: 'missing' };
  return { value: best[0], turn: quote[best[0]], status: next && next[1] > best[1] * 0.75 ? 'check' : best[1] >= 3 ? 'confirmed' : 'heard', others: next ? [next[0]] : [] };
}

// Everything in one stretch that could go in this box.
function look(form, id, f, s, asked) {
  let words = s.words;
  if (f.ignore) { const m = f.ignore.exec(words.map((x) => x.w).join(' ')); if (m) { const from = words.map((x) => x.w).join(' ').slice(0, m.index).split(' ').length - 1; words = words.filter((_, i) => i < from || i >= from + m[0].split(' ').length); } }
  switch (f.type) {
    case 'person': return s.who === 'caller' ? people(words, asked).filter((p) => !f.never?.test(p.value)) : [];
    case 'amount': { const i = f.after ? words.findIndex((x) => f.after.test(x.w)) : 0; return i < 0 ? [] : amounts(words.slice(i), asked); }
    case 'time': return times(words, asked);
    case 'address': return addresses(words);
    case 'day': return days(words, f.only);
    case 'yesno': return asked && YES.test(s.text) ? [{ value: 'Yes', turn: s.turns[0] }] : asked && NO.test(s.text) ? [{ value: 'No', turn: s.turns[0] }] : [];
    case 'text': { const t = asked && s.who === 'caller' ? s.turns : []; return t.length ? [{ value: s.turns.map((x) => x.text).join(' '), turn: t[0] }] : []; }
    case 'choice': {
      const answer = asked && s.who === 'caller', found = choices(words, f.options, answer && !f.short ? f.near : 0);
      if (!found.length && answer && f.short) found.push(...choices(words, f.short)); if (!found.length && answer && f.short) found.push(...choices(words, f.options, f.near));
      if (!f.cue) return found;
      // "from my checking account": the word before decides which box it is for. Without one it counts only as an answer.
      const other = form.fields[f.differs]?.cue ?? [], cueOf = (c) => { for (let k = c.from - 1; k >= Math.max(0, c.from - 4); k--) { if (f.cue.includes(words[k].w)) return 1; if (other.includes(words[k].w)) return -1; } return 0; };
      const mine = found.filter((c) => cueOf(c) === 1);
      return mine.length ? mine : asked ? found.filter((c) => cueOf(c) === 0) : [];
    }
    case 'digits': {
      const runs = digitRuns(words);
      if (f.before) {                                // a house number stands right before its street
        const street = form.fields[f.before], at = choices(words, street.options)[0] ?? (asked ? choices(words, street.short ?? {})[0] ?? choices(words, street.options, street.near)[0] : undefined);
        const r = at ? runs.filter((r) => r.to <= at.from && at.from - r.to <= 1).at(-1) : asked ? runs.find((r) => r.from <= 6 && r.value.length !== 5) : null;
        return r && r.value.length <= f.max ? [r] : [];
      }
      const whole = runs.filter((r) => r.value.length >= f.min && r.value.length <= f.max);
      if (whole.length) return whole.slice(-1);
      // Digits in pieces: "five three ... it's two two". In an address, only those after the place names count.
      const places = f.min > 7 ? [] : Object.values(form.fields).filter((d) => d.type === 'choice' && /address/.test(d.about)).flatMap((d) => choices(words, { ...d.options }).concat(choices(words, d.short ?? {}))), from = Math.max(0, ...places.map((p) => p.to));
      const joined = runs.filter((r) => r.from >= from).map((r) => r.value).join('');
      if (asked && from && joined.length >= f.min && joined.length <= f.max) return [{ value: joined, turn: runs.at(-1).turn }];
      if (f.min > 7 && joined.length >= f.min && joined.length <= f.max) return [{ value: joined, turn: runs.at(-1).turn }];
      const part = runs.filter((r) => r.value.length >= 2).at(-1);
      return (asked || s.who === 'staff') && part && f.tail ? [{ ...part, part: true, value: f.min > 7 ? joined : part.value, long: joined.length > f.max }] : [];
    }
  }
  return [];
}

function fill(form, id, parts) {
  const f = form.fields[id], about = f.about && new RegExp(f.about, 'i'), own = f.about && new RegExp(`(${f.about}).{0,15}\\b(is|are)\\b`, 'i');
  let heard = [], short = null, asked = false, again = false, lastAsked = -1;
  const same = (a, b) => a === b || (f.type === 'time' && sameClock(a, b)) || (f.type === 'person' && a.toLowerCase() === b.toLowerCase());
  const add = (value, turn, who, more = {}) => {
    const had = heard.find((h) => same(h.value, value));
    if (!had) return void heard.push({ value, turns: [turn.i], who: [who], last: turn.i, sure: turn.sure ?? 1, ...more });
    if (value.length > had.value.length) had.value = value;
    had.last = turn.i;
    if (!had.turns.includes(turn.i)) { had.turns.push(turn.i); had.who.push(who); }
    if (!more.close) had.close = false;
  };
  parts.forEach((s, n) => {
    if (s.who === 'staff') {
      const question = about && !CHECKS.test(s.text) && about.test(s.text.toLowerCase().replace(BYE, ''));
      for (const c of f.type === 'person' || f.type === 'yesno' || f.type === 'text' ? [] : look(form, id, f, s, false)) {
        if (!c.part) add(c.value, c.turn, 'staff');
        else for (const h of heard) if (c.value.length >= 3 && h.value.includes(c.value)) { if (!h.turns.includes(c.turn.i)) { h.turns.push(c.turn.i); h.who.push('staff'); } }
      }
      again = AGAIN.test(s.text) && (question || (asked && !CHECKS.test(s.text)));
      asked = question || again;
      if (asked) lastAsked = n;
      return;
    }
    if (f.from === 'staff') return;
    if (own?.test(s.text.toLowerCase()) || (f.part && Object.entries(form.fields).some(([k, d]) => k !== id && d.part === f.part && d.type === 'choice' && choices(s.words, d.options).length))) asked = true;  // "my address is" answers even a question we could not make out
    const found = look(form, id, f, s, asked);
    for (const c of found) {
      if (c.long) { short = { value: c.value, turn: c.turn.i }; continue; }
      if (!c.part) { if (c.spelled || FIX.test(s.text)) heard = heard.filter((h) => same(h.value, c.value)); add(c.value, c.turn, 'caller', { close: !!c.close }); short = null; continue; }
      const whole = heard.at(-1);
      if (whole && c.value.length >= 3) { if (whole.value.endsWith(c.value) || whole.value.startsWith(c.value)) add(whole.value, c.turn, 'caller'); else if (again && c.value.length >= 4) add(whole.value.slice(0, -c.value.length) + c.value, c.turn, 'caller'); }
      else if (!whole) { if (short && short.value.length + c.value.length === f.min && !again) { add(short.value + c.value, c.turn, 'caller'); short = null; } else short = { value: c.value, turn: c.turn.i }; }
    }
    // "So that is the 5th?" "Yes." A yes after staff said the value counts as hearing it again.
    const before = parts[n - 1];
    if (YES.test(s.text) && before) for (const h of heard) if (h.turns.some((i) => before.turns.some((t) => t.i === i)) && !h.turns.includes(s.turns[0].i)) { h.turns.push(s.turns[0].i); h.who.push('caller'); }
    if (!NOD.test(s.text)) asked = again = false;
  });
  if (!heard.length) return { id, value: null, status: 'missing', part: short, lastAsked };
  // The value heard most often wins, then the one the caller said last.
  const rank = (h) => h.turns.length * 100 + (h.who.includes('caller') ? 50 : 0) + h.last / 1000;
  const [best, ...rest] = heard.sort((a, b) => rank(b) - rank(a));
  const rival = rest.find((h) => h.turns.length >= best.turns.length);
  const status = rival ? 'check' : best.turns.length > 1 || f.from === 'staff' ? 'confirmed' : 'heard';
  return { id, value: best.value, status, turns: best.turns, who: best.who, sure: best.sure, close: !!best.close, others: rest.map((h) => h.value), lastAsked };
}

// `edits` holds what staff typed or picked: { request, fields: { id: value } }. It always wins over what was heard.
export function read(form, turns, edits = {}) {
  const list = turns.map((t, i) => ({ ...t, i })), parts = stretches(turns);
  const request = edits.request ? { value: edits.request, status: 'typed', others: [] } : requestOf(form, list);
  const ids = [...form.always, ...(form.requests[request.value]?.fields ?? [])];
  const fields = ids.map((id) => (edits.fields && id in edits.fields ? { id, value: edits.fields[id] || null, status: edits.fields[id] ? 'typed' : 'missing', others: [] } : fromModel(form, id, fill(form, id, parts), edits.model, list)));
  const by = Object.fromEntries(fields.map((f) => [f.id, f]));
  for (const f of fields) { const other = by[form.fields[f.id].differs]; if (other && f.value && f.value === other.value && !(f.status === 'typed' && other.status === 'typed')) { f.status = 'check'; f.clash = other.id; } }
  for (const f of fields) { f.label = form.fields[f.id].label; f.shown = show(form.fields[f.id], f.value); f.problem = problem(form.fields[f.id], f.value); if (f.problem) f.status = 'check'; }
  const missing = fields.filter((f) => f.status === 'missing' && !form.fields[f.id].optional), check = fields.filter((f) => f.status === 'check');
  return { request, fields, next: nextQuestion(form, request, missing, check, fields, parts), ready: !!request.value && request.status !== 'check' && !missing.length && !check.length };
}

// A value the model found goes in where the rules found nothing, and counts as heard once.
// Where both found something and they differ, staff decide.
function fromModel(form, id, f, model, turns) {
  const m = model?.[id]; if (!m || !turns[m.turn] || problem(form.fields[id], m.value)) return f;
  if (f.status === 'missing') return { ...f, value: m.value, status: 'heard', turns: [m.turn], who: [turns[m.turn].who], others: [], model: true };
  if (f.status === 'heard' && form.fields[id].type !== 'text' && m.value.toLowerCase() !== f.value.toLowerCase()) return { ...f, status: 'check', others: [m.value] };
  return f;
}

// Would the system that receives the form accept this value? Typed values are checked too.
export function problem(f, v) {
  if (v == null || v === '') return null;
  if (f.type === 'digits' && !(new RegExp(`^\\d{${f.min},${f.max}}$`).test(v))) return f.min === f.max ? `Needs ${f.min} digits` : `Needs ${f.min} to ${f.max} digits`;
  if (f.type === 'amount' && !(Number(v) > 0)) return 'Needs an amount above zero';
  if (f.type === 'time' && !/^(1[0-2]|[1-9]):[0-5]\d [AP]M$/.test(v)) return 'Morning or afternoon?';
  if (f.type === 'choice' && !(v in f.options)) return 'Not on the list';
  return null;
}

// One thing at a time: what is missing, then what disagrees, then what was heard only once and matters.
function nextQuestion(form, request, missing, check, fields, parts) {
  const open = parts.at(-1)?.who === 'staff' ? parts.length - 1 : -1, waiting = (f) => open >= 0 && f.lastAsked === open;
  if (!request.value) return { kind: 'ask', say: 'How can I help you today?' };
  if (request.status === 'check') return { kind: 'check', id: 'request', say: `Is this about: ${form.requests[request.value].name.toLowerCase()}, or ${form.requests[request.others[0]].name.toLowerCase()}?` };
  const f = missing.find(waiting) ?? missing[0];
  if (f && waiting(f)) return { kind: 'wait', id: f.id, say: 'Waiting for the answer' };
  if (f?.part) return { kind: 'ask', id: f.id, say: `I have ${[...f.part.value].join(' ')} for the ${f.label.toLowerCase()}. Can you say all ${form.fields[f.id].min} digits again?`, why: `${f.part.value.length} of ${form.fields[f.id].min} digits heard` };
  if (f) return { kind: 'ask', id: f.id, say: form.fields[f.id].ask };
  if (check.length) {
    const c = check[0], d = form.fields[c.id];
    if (c.clash) return { kind: 'check', id: c.id, say: `${d.ask} I have ${c.shown} for both.` };
    if (c.problem && !c.others.length) return { kind: 'check', id: c.id, say: d.ask, why: c.problem };
    return { kind: 'check', id: c.id, say: `Is the ${c.label.toLowerCase()} ${aloud(d, c.value)}, or ${aloud(d, c.others[0])}?`, why: 'Heard two different answers' };
  }
  const once = fields.filter((f) => f.status === 'heard' && f.value), spell = once.length === 1 && form.fields[once[0].id].spell;
  if (spell) return { kind: 'readback', id: once[0].id, ids: [once[0].id], say: spell, why: `Heard once, as ${once[0].value}` };
  if (once.length) return { kind: 'readback', id: once[0].id, ids: once.map((f) => f.id), say: 'Can I read that back? ' + once.map((f) => `${f.label}: ${aloud(form.fields[f.id], f.value)}`).join('. ') + '.', why: 'Heard only once' };
  return { kind: 'done', say: 'Everything is filled in. Check it and approve.' };
}

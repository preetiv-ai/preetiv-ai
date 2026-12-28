{
const $ = id => document.getElementById(id);
const pct = x => Math.round(100 * x) + '%';
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
const OWN = 'litpilot-own-review';

// Exact two-sided McNemar test: could the gains and losses be a coin toss?
function mcnemar(gained, lost) {
  const n = gained + lost;
  if (!n) return 1;
  let term = Math.pow(0.5, n), sum = 0;
  for (let i = 0; i <= Math.min(gained, lost); i++) { sum += term; term *= (n - i) / (i + 1); }
  return Math.min(1, 2 * sum);
}
// The same order every visit, mixed, with a document's two summaries in different halves.
function order(items) {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const first = [], second = [], seen = new Set();
  for (const i of mix(items.map((_, i) => i))) { const d = items[i].doc; (seen.has(d) ? second : first).push(i); seen.add(d); }
  return [...first, ...mix(second)];
}
function valid(d) {
  return d && Array.isArray(d.items) && d.items.length > 0 && d.items.every(x =>
    x && typeof x.text === 'string' && typeof x.source === 'string' && ['before', 'after'].includes(x.from) && x.doc !== undefined);
}
function hash(t) { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }

let data, seq, votes, key;
function open(d) {
  data = d; seq = order(d.items); key = 'litpilot-votes-' + hash(JSON.stringify(d.items));
  votes = store.get(key); if (!Array.isArray(votes)) votes = [];
  $('sample').hidden = d === window.REVIEW;
  votes.length >= seq.length ? results() : next();
}
function next() {
  $('result').hidden = true; $('review').hidden = false;
  const done = votes.length >= seq.length, item = data.items[seq[Math.min(votes.length, seq.length - 1)]];
  $('title').textContent = item.title || data.title || ''; $('source').textContent = item.source; $('text').textContent = item.text || '(the model wrote nothing)';
  $('count').textContent = done ? 'All judged' : `Summary ${votes.length + 1} of ${seq.length}`;
  $('bar').style.width = 100 * votes.length / seq.length + '%';
  $('undo').disabled = !votes.length; $('yes').disabled = $('no').disabled = done; $('show').disabled = !tally().docs.length;
}
function tally() {
  const by = new Map();
  votes.forEach((v, n) => { const x = data.items[seq[n]]; if (!by.has(x.doc)) by.set(x.doc, {}); by.get(x.doc)[x.from] = { ok: v, x }; });
  const docs = [...by.values()].filter(d => d.before && d.after), n = docs.length;
  const count = w => docs.filter(d => d[w].ok).length;
  const gained = docs.filter(d => d.after.ok && !d.before.ok).length, lost = docs.filter(d => d.before.ok && !d.after.ok).length;
  return { docs, n, before: count('before'), after: count('after'), gained, lost, p: mcnemar(gained, lost) };
}
function vote(ok) { if (votes.length >= seq.length) return; votes.push(ok); store.set(key, votes); votes.length >= seq.length ? results() : next(); }
function undo() { if (!votes.length) return; votes.pop(); store.set(key, votes); next(); }

function bar(parent, name, share, cls) {
  const r = document.createElement('div'); r.className = 'bar ' + (cls || '');
  const s = document.createElement('span'), t = document.createElement('div'), i = document.createElement('i'), b = document.createElement('b');
  s.textContent = name; i.style.width = 100 * share + '%'; b.textContent = pct(share); t.append(i); r.append(s, t, b); parent.append(r);
}
function results() {
  const t = tally(); $('review').hidden = true; $('result').hidden = false;
  $('verdict').textContent = `You approved ${t.before} of ${t.n} before training and ${t.after} of ${t.n} after`;
  $('rates').textContent = ''; bar($('rates'), 'Original model', t.before / t.n); bar($('rates'), 'After training', t.after / t.n, 'after');
  $('note').textContent = t.p < 0.05 ? `A gap this size would rarely come from luck alone (p = ${t.p.toFixed(3)}).`
    : `This could easily be luck (p = ${t.p.toFixed(2)}): you approved only the trained version on ${t.gained} documents and only the original on ${t.lost}. More documents would settle it.`;
  $('reveal').textContent = '';
  for (const d of t.docs) {
    const box = document.createElement('div'); box.className = 'pair';
    const h = document.createElement('b'); h.textContent = d.before.x.title || String(d.before.x.source).slice(0, 90); box.append(h);
    for (const [w, name] of [['before', 'Original'], ['after', 'Trained']]) { const p = document.createElement('p'); p.textContent = `${name}, ${d[w].ok ? 'approved' : 'rejected'}: ${d[w].x.text}`; box.append(p); }
    $('reveal').append(box);
  }
}
$('yes').onclick = () => vote(true); $('no').onclick = () => vote(false); $('undo').onclick = undo;
$('show').onclick = results; $('back').onclick = next;
$('clear').onclick = () => { votes = []; store.del(key); next(); };
$('copy').onclick = async () => {
  const t = tally(), text = `${data.title || 'Blind review'}: approved ${t.before}/${t.n} before training, ${t.after}/${t.n} after (gained ${t.gained}, lost ${t.lost}, McNemar p = ${t.p.toFixed(3)})`;
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch { $('note').textContent = text; }
  setTimeout(() => $('copy').textContent = 'Copy results', 1500);
};
addEventListener('keydown', e => {
  if ($('review').hidden || e.ctrlKey || e.metaKey || e.altKey || e.repeat || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase(); if (k === 'a') vote(true); else if (k === 'r') vote(false); else if (k === 'u') undo();
});
$('file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  let d; try { d = JSON.parse(await f.text()); } catch { d = null; }
  if (!valid(d)) { $('filemsg').textContent = "That isn't a review.json from this project, so nothing was changed."; return; }
  const kept = store.set(OWN, d);
  $('filemsg').textContent = `Loaded ${d.items.length} summaries. They are at the top of the page and stay in this browser.` + (kept ? '' : ' The file is too big to remember, so load it again if you reload.');
  open(d); scrollTo({ top: 0 });
};
$('sample').onclick = () => { store.del(OWN); $('file').value = ''; $('filemsg').textContent = ''; open(window.REVIEW); };
const own = store.get(OWN); open(valid(own) ? own : window.REVIEW);

const R = window.RESULTS, C = window.CONTROL;
const group = (title, rows, note) => {
  const g = document.createElement('div'), h = document.createElement('p'), b = document.createElement('b'); g.className = 'group';
  b.textContent = title; h.append(b); g.append(h); rows.forEach(r => bar(g, ...r));
  if (note) { const p = document.createElement('p'); p.textContent = note; g.append(p); } $('charts').append(g);
};
const c = R.choices.total, e = C.total, o = R.judges.openassistant, k = R.judges.skywork;
$('finding').textContent = 'On public data, one training run made no clear difference';
group(`How often the model sides with people, on ${c.before.of} pairs of summaries it never saw`,
  [['Original model', c.before.share], ['After training', c.after.share, 'after']], '50% is guessing.');
group('How often a judge model picks the trained summary over the original one, on paper abstracts',
  [['OpenAssistant judge', o.after_beats_before_papers.share], ['Skywork judge', k.after_beats_before_papers.share]], '50% means no preference.');
group(`Check that the training works: a made-up rule, "the shorter one wins", on ${e.before.of} unseen pairs`,
  [['Original model', e.before.share], ['After training', e.after.share, 'after']],
  `With ${C.pairs} pairs that follow a clear rule, its summaries went from ${Math.round(C.words[0])} words to ${Math.round(C.words[1])}. So the training works. Most likely the public choices are too mixed to teach this small model much in one pass.`);
$('caveat').textContent = `Trained on ${R.training.pairs.toLocaleString('en')} human choices between summaries of Reddit posts (OpenAI, 2020), with a ${R.training.base.split('/')[1]} model. On new Reddit posts the OpenAssistant judge did prefer the trained model, ${pct(o.after_beats_before_posts.share)} of the time, but it learned from the same public collection, and the Skywork judge saw no difference (${pct(k.after_beats_before_posts.share)}). Both judges agree with people only ${pct(o.check.agrees / o.check.pairs)} to ${pct(k.check.agrees / k.check.pairs)} of the time, so your own approvals above are the better test.`;
}

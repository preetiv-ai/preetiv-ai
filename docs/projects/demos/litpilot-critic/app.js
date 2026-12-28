{
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KIND = { wrong_number: 'wrong number', reversed: 'reversed', overclaim: 'claims too much', wrong_detail: 'wrong detail', not_in_paper: 'not in the paper' };
let paper, view, chosen;

const last = (s, who) => s.events.filter(e => e.who === who).at(-1);

function mark(s) {
  if (view === 'planted') {
    const e = s.events[0], caught = e.verdict !== 'accepted';
    if (s.error) return caught
      ? `<s>${esc(s.text)}</s><span class="tag bad">Planted error, caught</span>`
      : `${esc(s.text)}<span class="tag bad">Planted error, missed</span>`;
    return esc(s.text) + (caught ? '<span class="tag bad">Correct, but the critic challenged it</span>' : '<span class="tag">Accepted</span>');
  }
  const critic = last(s, 'critic'), writer = last(s, 'writer');
  if (writer?.action === 'drop') return `<s>${esc(s.text)}</s><span class="tag bad">Dropped</span>`;
  const changed = critic.sentence !== s.text;
  const text = changed ? `<s>${esc(s.text)}</s><span class="fixed">${esc(critic.sentence)}</span>` : esc(s.text);
  const state = critic.verdict === 'accepted' ? (changed ? 'Corrected, then accepted' : 'Accepted') : 'Still disputed';
  return text + `<span class="tag${critic.verdict === 'accepted' && !changed ? '' : ' bad'}">${state}</span>`;
}

function step(e) {
  if (e.who === 'writer') {
    const does = { revise: 'LitPilot corrects it', defend: 'LitPilot defends it with a quote', drop: 'LitPilot drops it', none: 'LitPilot has no answer' };
    return `<li><b>${does[e.action]}</b>${e.text ? `<p class="q">${esc(e.text)}</p>` : ''}</li>`;
  }
  const out = e.trace.filter(t => t.action === 'search').map(t => `<li><b>Critic searches the paper</b><p>${esc(t.query)}</p></li>`);
  const fake = e.trace.filter(t => /^That quote is not in the paper/.test(t.observation)).length;
  if (fake) out.push(`<li><b>Quote refused</b><p>The critic gave ${fake === 1 ? 'a quote that is' : `${fake} quotes that are`} not in the paper, so it had to try again.</p></li>`);
  const quote = e.quote ? `<p class="q">“${esc(e.quote)}”</p>` : '';
  if (e.by === 'number check') out.push(`<li><b>Number check fails</b><p>${esc(e.reason)}</p></li>`);
  else if (e.overruled) {
    out.push(`<li><b>Critic objects (${KIND[e.kind]})</b><p>${esc(e.overruled)}</p>${quote}</li>`);
    out.push('<li><b>Second look: a nitpick</b><p>The critic takes the objection back and accepts the sentence.</p></li>');
  } else if (e.verdict === 'accepted') out.push(`<li><b>Critic accepts, quoting the paper</b>${quote}</li>`);
  else if (e.verdict === 'unsure') out.push(`<li><b>Critic can't rule</b><p>${esc(e.reason)}</p></li>`);
  else out.push(`<li><b>Critic challenges (${KIND[e.kind]})</b><p>${esc(e.reason)}</p>${quote}</li>`);
  return out.join('');
}

function draw() {
  const list = paper[view];
  $('v-own').hidden = !paper.own;
  for (const v of ['own', 'planted']) $('v-' + v).setAttribute('aria-pressed', v === view);
  $('cite').innerHTML = `${esc(paper.citation)} <a href="https://doi.org/${esc(paper.doi)}">Read the paper</a>`;
  $('sentences').innerHTML = list.map((s, i) => `<li><button type="button" data-i="${i}" aria-pressed="${i === chosen}">${mark(s)}</button></li>`).join('');
  const s = list[chosen];
  $('notes').innerHTML = `<h2>${s.error ? `Planted error: ${KIND[s.error]}` : `Sentence ${chosen + 1}`}</h2><ol>${s.events.map(step).join('')}</ol>`
    + (s.correct ? `<p><b>The correct sentence</b><span class="q">${esc(s.correct)}</span></p>` : '');
  if (view === 'own') $('outcome').textContent = paper.status === 'saved' ? 'Saved. The critic cleared every sentence that is left.' : 'Not saved yet. A person has to settle the disputed sentences.';
  else {
    const bad = list.filter(x => x.error), got = bad.filter(x => x.events[0].verdict !== 'accepted').length;
    $('outcome').textContent = `The critic caught ${got} of the ${bad.length} planted errors.`;
  }
}

const interesting = list => Math.max(0, list.findIndex(s => s.error || s.events.length > 1));
function show(p, v) {
  paper = p; view = p[v] ? v : 'planted'; chosen = interesting(p[view]);
  draw();
}
$('paper').innerHTML = DATA.papers.map((p, i) => `<option value="${i}">${esc(p.title)}</option>`).join('');
$('paper').onchange = e => show(DATA.papers[e.target.value], view);
$('v-own').onclick = () => show(paper, 'own');
$('v-planted').onclick = () => show(paper, 'planted');
$('sentences').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  chosen = +b.dataset.i; draw();
  $('sentences').querySelectorAll('button')[chosen].focus({ preventScroll: true });
  if (innerWidth <= 820) $('notes').scrollIntoView({ block: 'nearest' });
};

const row = (name, n, of) => `<div class="row"><span>${name}</span><span>${n} of ${of}</span><div class="track"><i style="width:${of ? 100 * n / of : 0}%"></i></div></div>`;
const R = DATA.results, methods = [['critic', 'Critic agent'], ['critic without second look', 'Critic agent without the second look'], ['one prompt', 'One prompt that checks the whole summary']];
$('finding').textContent = DATA.finding;
$('test-note').textContent = DATA.note;
$('caught').innerHTML = methods.map(([k, n]) => row(n, R[k].caught, R[k].errors)).join('');
$('alarms').innerHTML = methods.map(([k, n]) => row(n, R[k].false_alarms, R[k].correct)).join('');
$('kinds').innerHTML = Object.entries(R['by kind']).filter(([, v]) => v.errors).map(([k, v]) => row(KIND[k][0].toUpperCase() + KIND[k].slice(1), v.caught, v.errors)).join('');
$('limits').innerHTML = DATA.limits.map(t => `<li>${esc(t)}</li>`).join('');
show(DATA.papers[DATA.start || 0], 'own');
}

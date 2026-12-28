import { checkHistory } from './engine.js';
import { FIELDS, reading } from './data.js';
import { startApp, oneDay, compare } from './sim.js';
import { train, predict } from './model.js';
import { weekly, study, outside } from './outputs.js';

const ME = '0', $ = id => document.getElementById(id);
const START = [['summary', 'walk'], ['summary', 'place'], ['summary', 'heart'], ['research', 'walk'], ['research', 'mood'], ['training', 'walk'], ['training', 'sleep'], ['training', 'heart']];
const date = d => new Date(2026, 1, 1 + d).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' });
const n = (count, one, many = `${one}s`) => `${count.toLocaleString('en-NZ')} ${count === 1 ? one : many}`;

let store, removed, actions, length, showAll = false;

function begin() {
  store = startApp();
  removed = new Set(); // "day|field", only so the page can draw what is gone
  actions = [];
  length = { summary: 90, research: 90, training: 90, partner: 90 };
  for (const [p, f] of START) store.grant(ME, p, f);
  for (let i = 0; i < 10; i++) oneDay(store);
}

// Every change goes through here, so the page can be rebuilt by replaying the list.
const DO = {
  yes: (p, f, detail) => store.grant(ME, p, f, { days: length[p], detail }),
  no: (p, f) => store.withdraw(ME, { purpose: p, field: f }),
  length: (p, days) => {
    length[p] = days;
    let r;
    for (const g of mine(p)) r = store.grant(ME, p, g.field, { days, detail: g.detail });
    return r;
  },
  days: count => {
    const total = { deleted: [], stillUsed: [], reduced: [], askedOutside: 0, ranOut: false };
    for (let i = 0; i < count; i++) {
      const r = oneDay(store)[ME];
      if (!r) continue;
      total.ranOut = true;
      total.deleted.push(...r.deleted); total.stillUsed.push(...r.stillUsed); total.askedOutside += r.askedOutside;
    }
    return total;
  },
  terms: () => store.changePurpose('partner', { text: 'Send my data to an insurer, which may pass it to its marketing partners.' })[ME],
};

function act(name, ...args) {
  const result = DO[name](...args);
  actions.push([name, ...args]);
  for (const v of result?.deleted ?? []) removed.add(`${v.day}|${v.field}`);
  return result;
}

const mine = p => Object.values(store.people[ME].grants).filter(g => g.purpose === p);
const isOn = (p, f) => store.people[ME].grants[`${p}.${f}`];

function describe(r, start) {
  const parts = [start];
  if (r.deleted.length) parts.push(`${n(r.deleted.length, 'value')} deleted.`);
  if (r.reduced.length) parts.push(`${n(r.reduced.length, 'start point')} cut down to the area.`);
  if (r.stillUsed.length) parts.push(`${n(r.stillUsed.length, 'value')} kept for other uses you still allow.`);
  if (r.askedOutside) parts.push(`The insurer was asked to delete ${n(r.askedOutside, 'copy', 'copies')}.`);
  return parts.join(' ');
}
const say = text => { $('say').textContent = text; };

// ---------- Drawing ----------

function output(p) {
  if (p === 'summary') {
    const w = weekly(store, ME), bits = [];
    if (w.place) bits.push(`usually from ${w.place}`);
    if (w.heart) bits.push(`${Math.round(w.heart)} bpm on average`);
    if (w.sleep) bits.push(`${w.sleep.toFixed(1)} hours sleep`);
    const head = w.km === null ? 'No distance' : `${w.km.toFixed(1)} km`;
    return `<strong>${head}</strong>${bits.length ? `in the last 7 days: ${bits.join(', ')}` : w.km === null ? 'Nothing to show from the last 7 days.' : 'in the last 7 days'}`;
  }
  if (p === 'research') {
    const s = study(store), inIt = store.read('research', ME).some(r => r.walk && r.mood !== undefined);
    return `<strong>${s.long === null || s.short === null ? 'Too few people' : `Mood ${s.long.toFixed(1)} v ${s.short.toFixed(1)}`}</strong>after walks over and under 5 km. ${n(s.people, 'person', 'people')}, ${inIt ? 'including you' : 'not you'}.`;
  }
  if (p === 'training') {
    const m = train(store.read('training')), guess = predict(m, { walk: { km: 5, minutes: 60 }, sleep: 7 });
    return `<strong>${guess === null ? 'Too few people' : `${guess.toFixed(2)} bpm`}</strong>predicted for 5 km in an hour. Learned from ${n(m.walks, 'walk')}, ${m.shares[ME] ? `${m.shares[ME].n} of them yours` : 'none of them yours'}.`;
  }
  const c = outside(store, ME);
  return `<strong>${n(c.held, 'copy', 'copies')}</strong>of your data with the insurer.${c.asked ? ` Asked to delete ${c.asked} more, no answer yet.` : ''}${c.confirmed ? ` It says ${c.confirmed} ${c.confirmed === 1 ? 'is' : 'are'} deleted.` : ''}<button id="terms-change" ${store.purposes.partner.version > 1 ? 'disabled' : ''}>${store.purposes.partner.version > 1 ? 'Terms changed: you were asked again' : 'Let the insurer change its terms'}</button>`;
}

function draw() {
  const focused = document.activeElement?.id;
  $('day').textContent = `Today is ${date(store.today)}`;
  const today = reading(Number(ME), store.today);
  const names = Object.fromEntries(Object.entries(store.purposes).map(([p, w]) => [p, { summary: 'your summary', research: 'the study', training: 'the model', partner: 'the insurer' }[p] ?? w.name]));
  const values = store.held(ME);
  $('phone').innerHTML = Object.entries(FIELDS).map(([f, field]) => {
    const v = values.find(x => x.day === store.today && x.field === f);
    const to = v ? Object.keys(v.uses).map(p => names[p]) : [];
    return `<div><b>${field.name}: ${field.show(today[f])}</b><span class="${v ? 'out' : ''}">${v ? `Sent${v.detail === 'coarse' ? ', area only,' : ''} for ${to.join(', ')}` : removed.has(`${store.today}|${f}`) ? 'Sent, then deleted' : 'Stays on your phone'}</span></div>`;
  }).join('');

  $('cards').innerHTML = Object.entries(store.purposes).map(([p, w]) => {
    const on = mine(p);
    return `<article class="card"><div><h3>${w.name}</h3><p class="quiet">${w.who}</p></div><p>${w.text}</p><ul class="ask">${Object.entries(w.asks).map(([f, a]) => {
      const g = isOn(p, f), choose = FIELDS[f].coarsen && a.detail !== 'coarse';
      return `<li><label class="sw" for="s-${p}-${f}"><div><b>${FIELDS[f].name}${a.detail === 'coarse' ? ', area only' : ''}</b><span>${a.why}</span></div><input type="checkbox" role="switch" id="s-${p}-${f}" data-p="${p}" data-f="${f}" ${g ? 'checked' : ''}></label>${g && choose ? `<select id="d-${p}-${f}" data-detail="${p}|${f}" aria-label="Detail of start point"><option value="exact">Exact spot</option><option value="coarse" ${g.detail === 'coarse' ? 'selected' : ''}>Area only</option></select>` : ''}</li>`;
    }).join('')}</ul><div><label class="len">${on.length ? `Yes until ${date(Math.min(...on.map(g => g.until)))}` : 'If you say yes, for'}<select id="len-${p}" data-len="${p}">${[[7, '1 week'], [30, '30 days'], [90, '90 days'], [365, '1 year']].map(([d, t]) => `<option value="${d}" ${length[p] === d ? 'selected' : ''}>${t}</option>`).join('')}</select></label><div class="pair"><button id="on-${p}" data-on="${p}" ${on.length === Object.keys(w.asks).length ? 'disabled' : ''}>Yes to all</button><button id="off-${p}" data-off="${p}" ${on.length ? '' : 'disabled'}>No to all</button></div></div><div class="now">${output(p)}</div></article>`;
  }).join('');

  $('count').textContent = values.length ? `The app holds ${n(values.length, 'value')} about you` : 'The app holds nothing about you';
  const state = new Map(values.map(v => [`${v.day}|${v.field}`, v.detail]));
  $('hold').innerHTML = Object.entries(FIELDS).map(([f, field]) => {
    const held = values.filter(v => v.field === f).length, gone = [...removed].filter(k => k.endsWith(`|${f}`)).length;
    return `<div><b>${field.name}</b><div class="cells" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => {
      const k = `${store.today - 27 + i}|${f}`;
      return `<i class="${state.get(k) ?? (removed.has(k) ? 'gone' : '')}"></i>`;
    }).join('')}</div><span class="quiet">${held} held, ${gone} deleted</span></div>`;
  }).join('');

  const h = store.people[ME].history, bad = checkHistory(h);
  $('intact').textContent = `${n(h.length, 'line')}. ${bad < 0 ? 'Each is chained to the one before, and none has been altered.' : `Line ${bad + 1} has been altered.`}`;
  const verb = { agreed: 'You said yes to', changed: 'You changed', withdrawn: 'You withdrew', 'ran out': 'Time ran out for', 'wording changed': 'Terms changed, so your yes ended for' };
  $('history').innerHTML = h.slice(showAll ? 0 : -6).reverse().map(l => `<li>${verb[l.what]} ${FIELDS[l.field].name.toLowerCase()} for "${store.purposes[l.purpose].name}"<small>${date(l.day)}${l.until ? `, until ${date(l.until)}` : ''}, line ${l.hash.slice(0, 8)}</small></li>`).join('');
  $('more').hidden = h.length <= 6;
  $('more').textContent = showAll ? 'Show the latest 6' : `Show all ${h.length}`;

  const byPurpose = {};
  for (const a of store.receipt(ME).agreed) (byPurpose[a.purpose] ??= { ...a, data: [] }).data.push(a.data.toLowerCase() + (a.data === FIELDS.place.name && a.detail === 'coarse' ? ' (area only)' : ''));
  $('terms').innerHTML = Object.values(byPurpose).map(a => `<p>"${a.wording}"<br><span class="quiet">${a.usedBy}: ${a.data.join(', ')}</span></p>`).join('') || '<p>You agree to nothing right now.</p>';
  $('all').disabled = !Object.keys(store.people[ME].grants).length;
  if (focused) $(focused)?.focus({ preventScroll: true });
}

// ---------- Controls ----------

$('cards').addEventListener('change', e => {
  const { p, f, detail, len } = e.target.dataset;
  if (p) {
    const name = FIELDS[f].name, use = store.purposes[p].name;
    if (e.target.checked) { act('yes', p, f, 'exact'); say(`${name} on for "${use}". It starts with the next walk. Earlier data stays out.`); }
    else say(describe(act('no', p, f), `${name} off for "${use}".`));
  } else if (detail) {
    const [dp, df] = detail.split('|'), r = act('yes', dp, df, e.target.value);
    say(e.target.value === 'coarse' ? describe(r, 'Only the area from now on.') : 'Exact spot from the next walk. Earlier ones stay as they were.');
  } else if (len) {
    act('length', len, Number(e.target.value));
    say(mine(len).length ? `"${store.purposes[len].name}" now ends on ${date(store.today + length[len])}.` : 'Saved for when you say yes.');
  }
  draw();
});

$('cards').addEventListener('click', e => {
  const { on, off } = e.target.dataset;
  if (on) {
    for (const f of Object.keys(store.purposes[on].asks)) if (!isOn(on, f)) act('yes', on, f, 'exact');
    say(`Everything on for "${store.purposes[on].name}", starting with the next walk.`);
  } else if (off) say(describe(act('no', off), `Everything off for "${store.purposes[off].name}".`));
  else if (e.target.id === 'terms-change') {
    const had = mine('partner').length;
    say(describe(act('terms'), had ? 'New terms, so your old yes no longer counts.' : 'New terms. You had not agreed to the old ones either.'));
  } else return;
  draw();
});

const move = days => {
  const r = act('days', days);
  say(describe(r, `${n(days, 'day')} later.${r.ranOut ? ' Some of your choices ran out.' : ''}`));
  draw();
};
$('next').onclick = () => move(1);
$('month').onclick = () => move(30);
$('all').onclick = () => { say(describe(act('no'), 'Everything withdrawn.')); draw(); };
$('again').onclick = () => { begin(); say('Back to the start.'); draw(); };
$('more').onclick = () => { showAll = !showAll; draw(); };

const copy = async (what, data) => {
  try { await navigator.clipboard.writeText(JSON.stringify(data, null, 2)); say(`${what} copied.`); }
  catch { say('This browser blocked copying.'); }
};
$('copyReceipt').onclick = () => copy('Receipt', store.receipt(ME));
$('copyData').onclick = () => copy('Your data', store.held(ME));

function start(saved) {
  begin();
  for (const [name, ...args] of saved?.actions ?? []) act(name, ...args);
  draw();
  $('bars').innerHTML = compare().designs.map(d => `<div><b>${d.name}</b><div class="bar"><i><u style="width:${d.share * 100}%"></u></i><strong>${d.share ? `${(d.share * 100).toFixed(d.share < 0.1 ? 1 : 0)}%` : '0%'}</strong></div></div>`).join('');
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ actions }));
if (hot?.ready) hot.ready(start); else start(hot?.data);

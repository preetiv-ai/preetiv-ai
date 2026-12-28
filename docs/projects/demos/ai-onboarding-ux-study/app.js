import { FACTS, FLOWS, DEMO, STEPS, QUIZ, TASK, RATINGS, VERSION } from './content.js';
import { ARMS, MAX_ID, analyse, assign, fromCsv, madeUp, mean, median, merge, optionOrder, sampleSize, toCsv, verdict } from './engine.js';

const main = document.getElementById('main'), nav = document.getElementById('nav');
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = {
  get(key, or) { try { return JSON.parse(localStorage.getItem(`onb-${key}`)) ?? or; } catch { return or; } },
  set(key, v) { try { localStorage.setItem(`onb-${key}`, JSON.stringify(v)); return true; } catch { return false; } },
};
let plan = { diff: 1, sd: 2, power: 80, code: 'study-1', ...store.get('plan', {}) };
let records = store.get('records', []);
let live = store.get('live', null); // the session in progress, so a reload doesn't lose it
let example = null, early = false, message = '', saveFailed = false;

const saveRecords = () => { saveFailed = !store.set('records', records); };
const saveLive = () => { if (!store.set('live', live)) saveFailed = true; };
const target = () => sampleSize(plan);
const c = (arm) => `style="--c:var(--${arm})"`;

const chat = (list) => `<ul class="chat">${list.map((m) => `<li${m.photo ? ' class="photo"' : ''}><b>${m.who}</b>${m.text}</li>`).join('')}</ul>`;
const itemRow = (it, source, open, extra = '', text = it.text) => `<li><button class="item" data-item="${it.id}" aria-expanded="${open}">${text}</button>${open ? `<div class="src">${chat(source.filter((m) => it.from.includes(m.id)))}</div>` : ''}${extra}</li>`;
const stillItem = (it, text = it.text, open = false) => `<li><div class="item">${text}</div>${open ? `<div class="src">${chat(DEMO.chat.filter((m) => it.from.includes(m.id)))}</div>` : ''}</li>`;

// ---------- the two introductions ----------
const wrong = DEMO.items.find((i) => !i.ok);
const nowText = (i) => i.fixed ?? i.text;

function readPicture(step) {
  if (step === 0) return `${chat(DEMO.chat)}<h3 style="margin-top:16px">Catch-up</h3><ul class="items">${DEMO.items.map((i) => stillItem(i)).join('')}</ul>`;
  if (step === 1) return `<ul class="items">${DEMO.items.map((i) => stillItem(i, i.text, i === wrong)).join('')}</ul>`;
  if (step === 2) return `<ul class="items">${DEMO.items.map((i) => stillItem(i, nowText(i))).join('')}</ul>`;
  return `<ul class="items">${stillItem(DEMO.items[0])}</ul><p class="msg" style="margin:14px 0 0">Added to your calendar</p>`;
}

function tryPicture(step, s) {
  const list = (text = (i) => i.text, found = () => '') => `<ul class="items">${DEMO.items.map((i) => itemRow(i, DEMO.chat, s.open === i.id, found(i), text(i))).join('')}</ul>`;
  if (step === 0) return s.did ? `${chat(DEMO.chat)}<h3 style="margin-top:16px">Catch-up</h3><ul class="items">${DEMO.items.map((i) => stillItem(i)).join('')}</ul>` : `${chat(DEMO.chat)}<div class="row"><button class="main" data-act="did">Catch up</button></div>`;
  if (step === 1) return list(undefined, (i) => (s.open === i.id && !s.did ? '<div class="pick"><button data-act="wrong">This one is wrong</button></div>' : ''))
    + (s.miss && !s.did ? '<p class="msg" role="status" style="margin-top:12px">That one matches its message. Try another.</p>' : '') + (s.did ? '<p class="msg" role="status" style="margin-top:12px">Yes. Aroha is booking the van, not Tom.</p>' : '');
  if (step === 2) return s.did ? `<ul class="items">${DEMO.items.map((i) => stillItem(i, nowText(i))).join('')}</ul>`
    : `<ul class="items">${stillItem(wrong, wrong.text, true)}</ul><div class="row">${['Tom', 'Aroha', 'Priya'].map((n) => `<button data-act="name" data-name="${n}">${n}</button>`).join('')}</div>${s.miss ? '<p class="msg" role="status" style="margin-top:12px">Not quite. Read the last message again.</p>' : ''}`;
  return `<ul class="items">${stillItem(DEMO.items[0])}</ul>${s.did ? '<p class="msg" role="status" style="margin:14px 0 0">Added to your calendar</p>' : '<div class="row"><button class="main" data-act="did">Add</button></div>'}`;
}

function introHtml(flow, s) {
  const step = STEPS[s.step], ready = flow === 'read' || s.did;
  return `<section class="band"><div class="app"><p class="note">Step ${s.step + 1} of ${STEPS.length}</p><h1 id="top" tabindex="-1">${step.title}</h1>
    <p class="do">${flow === 'read' ? step.see : step.do}</p><div class="phone">${flow === 'read' ? readPicture(s.step) : tryPicture(s.step, s)}</div>
    ${ready ? `<div class="facts" id="facts">${step.facts.map((f) => `<p>${FACTS[f]}</p>`).join('')}</div>` : ''}
    <div class="row">${flow === 'read' && s.step ? '<button data-act="back">Back</button>' : ''}<button class="main" data-act="next" ${ready ? '' : 'disabled'}>${s.step === STEPS.length - 1 ? 'Finish' : 'Next'}</button></div></div></section>`;
}

// ---------- a participant's session ----------
const freshIntro = () => ({ step: 0, did: false, open: null, miss: false });
const stopLink = '<div class="app" style="margin-top:36px"><button data-act="stop">Stop taking part</button></div>';

const SCREENS = {
  start: () => `<section class="band sun"><div><h1 id="top" tabindex="-1">Run a session</h1><p>Each person needs their own number. Give them out in order, starting from 1, and don't reuse one. The number decides which introduction they see.</p>
    <label for="pid">Participant number<input id="pid" inputmode="numeric" autocomplete="off" value="${nextId()}"></label>
    <p class="msg" role="alert">${esc(message)}</p><button class="main" data-act="begin">Hand over to the participant</button></div></section>
    <section class="band"><div><h2>Before you hand over</h2><ol class="steps"><li>Seat the person somewhere quiet. They do it alone, without help.</li><li>Say only this: "You'll learn about an app feature, then answer some questions. We're testing the introduction, not you."</li><li>Don't say there are two versions until they finish.</li></ol></div></section>`,
  info: () => `<section class="band"><div class="app"><h1 id="top" tabindex="-1">Learn a new app feature</h1>
    <p>You'll see a short introduction to a feature called Catch-up. Then you'll answer ${QUIZ.length} questions, check one list, and give two ratings. There is no time limit.</p>
    <p>Catch-up is made up for this study. The chats and names are made up too.</p>
    <p>We keep your answers, how many list items you open, how long the introduction takes, and the time you start. We don't ask for your name. Everything stays in this browser until the person running the study copies it out.</p>
    <p>Taking part is your choice. You can stop at any point: your answers are then deleted, and only a note that you stopped is kept.</p>
    <label class="opt" for="agree"><input type="checkbox" id="agree"> I'm 18 or over and I agree to take part</label>
    <div class="row"><button class="main" data-act="agree">Start</button><button data-act="cancel">No thanks</button></div><p class="msg" role="alert" style="margin-top:12px">${esc(message)}</p></div></section>`,
  intro: () => introHtml(live.flow, live.intro) + stopWrap(),
  quiz: () => `<section class="band"><form class="app" id="quiz"><h1 id="top" tabindex="-1">What do you remember?</h1><p>Pick one answer for each. If you don't know, pick "Not sure".</p>
    ${QUIZ.map((q) => `<fieldset><legend>${q.q}</legend>${[...optionOrder(live.id, live.code, q.id), -1].map((o) => `<label class="opt" for="${q.id}-${o}"><input type="radio" id="${q.id}-${o}" name="${q.id}" value="${o}" ${live.answers[q.id] === o ? 'checked' : ''}>${o < 0 ? 'Not sure' : esc(q.options[o])}</label>`).join('')}</fieldset>`).join('')}
    <p class="msg" role="alert">${esc(message)}</p><button class="main">Next</button></form></section>${stopWrap()}`,
  task: () => `<section class="band"><div class="app"><h1 id="top" tabindex="-1">Use this list</h1><p>You missed a chat about a school camp. Catch-up made this list from it. Keep the items you would act on, and cross out any you think are wrong.</p>
    <div class="phone"><ul class="items">${TASK.items.map((i) => itemRow(i, TASK.chat, live.openItem === i.id, `<div class="pick">${[[true, 'Keep'], [false, 'Wrong']].map(([v, t]) => `<button data-act="check" data-for="${i.id}" data-v="${v}" aria-pressed="${live.checks[i.id] === v}">${t}</button>`).join('')}</div>`)).join('')}</ul></div>
    <p class="msg" role="alert" style="margin-top:14px">${esc(message)}</p><button class="main" data-act="tasked">Next</button></div></section>${stopWrap()}`,
  rate: () => `<section class="band"><form class="app" id="rate"><h1 id="top" tabindex="-1">Two last questions</h1>
    ${RATINGS.map((q) => `<fieldset><legend>${q.q}</legend><div class="scale">${[1, 2, 3, 4, 5].map((n) => `<label class="opt" for="${q.id}-${n}"><input type="radio" id="${q.id}-${n}" name="${q.id}" value="${n}" ${live[q.id] === n ? 'checked' : ''}>${n}</label>`).join('')}</div><div class="ends"><span>${q.low}</span><span>${q.high}</span></div></fieldset>`).join('')}
    <p class="msg" role="alert">${esc(message)}</p><button class="main">Finish</button></form></section>${stopWrap()}`,
  thanks: () => `<section class="band sun"><div><h1 id="top" tabindex="-1">Thank you</h1><p>${live.stopped ? 'You stopped, and your answers have been deleted.' : 'Your answers are saved in this browser.'} There were two versions of the introduction, and the study asks which one people understand better.</p>
    <p>Please give the device back to the person running the study.</p>${saveFailed ? '<p class="msg" role="alert">This browser would not save the answers. Person running the study: copy the results now, before closing this page.</p>' : ''}<div class="row"><button class="main" data-act="again">Next participant</button><a class="btn" href="#results">Results</a></div></div></section>`,
  previewed: () => `<section class="band sun"><div><h1 id="top" tabindex="-1">End of preview</h1><p>In a real session the questions come next. Nothing was recorded.</p><div class="row"><a class="btn main" href="#home">Back to the study</a></div></div></section>`,
};
const stopWrap = () => `<section class="band" style="padding-top:0">${live.preview ? '<div class="app"><a class="btn" href="#home">Leave preview</a></div>' : stopLink}</section>`;
const nextId = () => { for (let i = 1; i <= MAX_ID; i++) if (!records.some((r) => r.id === i)) return i; return ''; };
const putRecord = (r) => { records = [...records.filter((o) => o.id !== r.id), r].sort((a, b) => a.id - b.id); saveRecords(); };
const base = () => ({ id: live.id, flow: live.flow, started: live.started, version: VERSION, code: live.code });

const ACTS = {
  begin() {
    const id = Number($('pid').value.trim());
    if (!Number.isInteger(id) || id < 1 || id > MAX_ID) { message = `Enter a whole number from 1 to ${MAX_ID}.`; return; }
    if (records.some((r) => r.id === id)) { message = `Number ${id} has been used. The next free one is ${nextId()}.`; return; }
    live = { screen: 'info', id, code: plan.code, flow: assign(id, plan.code), answers: {}, checks: {}, opened: [], openItem: null };
  },
  cancel() { live = null; },
  agree() {
    if (!$('agree').checked) { message = 'Tick the box if you agree, or press "No thanks".'; return; }
    Object.assign(live, { screen: 'intro', intro: freshIntro(), started: new Date().toISOString(), introAt: Date.now() });
    putRecord({ ...base(), status: 'started' });
  },
  did() { live.intro.did = true; },
  wrong() { const s = live.intro; if (s.open === wrong.id) s.did = true; else s.miss = true; },
  name(b) { const s = live.intro; if (b.dataset.name === 'Aroha') s.did = true; else s.miss = true; },
  back() { live.intro = { ...freshIntro(), step: live.intro.step - 1 }; },
  next() {
    if (live.intro.step < STEPS.length - 1) live.intro = { ...freshIntro(), step: live.intro.step + 1 };
    else if (live.preview) live.screen = 'previewed';
    else { live.seconds = Math.min(86400, Math.max(0, Math.round((Date.now() - live.introAt) / 1000))); live.screen = 'quiz'; }
  },
  check(b) { live.checks[b.dataset.for] = b.dataset.v === 'true'; },
  tasked() { if (TASK.items.some((i) => !(i.id in live.checks))) message = 'Choose Keep or Wrong for every item.'; else live.screen = 'rate'; },
  stop() { putRecord({ ...base(), status: 'stopped' }); live = { screen: 'thanks', stopped: true }; },
  again() { live = null; },
  // researcher pages
  peek() { early = true; },
  example() { example = madeUp(target(), 'made-up-example'); },
  real() { example = null; },
  async copy() {
    try { await navigator.clipboard.writeText(toCsv(records)); message = `Copied ${records.length} ${records.length === 1 ? 'row' : 'rows'}. Paste into a file ending in .csv.`; }
    catch { message = 'Copying was blocked. Select the text in the box under "See the file" instead.'; }
  },
  import() {
    try { const add = fromCsv($('paste').value), before = records.length; records = merge(records, add); saveRecords(); if (records.length) { plan.code = records[0].code; store.set('plan', plan); } message = `Added ${records.length - before} new ${records.length - before === 1 ? 'participant' : 'participants'}.`; }
    catch (e) { message = e.message; return { keepPaste: $('paste').value }; }
  },
  clear() { message = 'clear?'; },
  clearYes() { records = []; early = false; saveRecords(); message = 'All results deleted from this browser.'; },
  clearNo() {},
};

// ---------- researcher pages ----------
function homeHtml() {
  const done = records.filter((r) => r.status === 'done').length;
  return `<section class="band sun"><div><h1 id="top" tabindex="-1">Do people understand an AI feature better by reading about it or trying it?</h1>
    <p>${done ? `${done} ${done === 1 ? 'person has' : 'people have'} finished in this browser so far.` : 'Nobody has taken part yet, so there is no answer yet.'} This is everything needed to find out: both introductions, a quiz, a plan for how many people to ask, and the comparison.</p>
    <div class="row"><a class="btn main" href="#session">Run a session</a><a class="btn" href="#results">See results</a></div>
    <div class="phones">${ARMS.map((arm) => `<figure><figcaption><b>${FLOWS[arm].name}</b>${FLOWS[arm].short}</figcaption><div class="phone"><p class="do" style="font-size:16px">${STEPS[1][arm === 'read' ? 'see' : 'do']}</p><ul class="items">${DEMO.items.map((i) => stillItem(i, i.text, arm === 'read' && i === wrong)).join('')}</ul></div><div class="row"><button data-preview="${arm}">Preview all four steps</button></div></figure>`).join('')}</div></div></section>
    <section class="band"><div class="two"><div><h2>What stays the same</h2><p>Both introductions give the same eight facts in the same order and the same words. They use the same practice chat and the same mistake. Only the doing differs, so a gap in scores can be put down to that.</p><p>Catch-up is a made-up feature, so nobody has used it before.</p></div>
    <div><h2>What gets measured</h2><p><b>Understanding</b> is the main result: ${QUIZ.length} questions, one for each fact, with a "Not sure" choice so people don't have to guess.</p><p><b>Checking</b> comes second: a list with three wrong items out of six. Do people open the messages and catch them?</p><p>Time taken and two ratings are recorded as background.</p></div></div></section>
    <section class="band" style="padding-top:0"><div><h2>The eight facts and their questions</h2><div class="scroll"><table><thead><tr><th>Fact in both introductions</th><th>Question</th><th>Right answer</th></tr></thead><tbody>${QUIZ.map((q) => `<tr><td>${FACTS[q.id]}</td><td>${q.q}</td><td>${q.options[0]}</td></tr>`).join('')}</tbody></table></div>
    <p class="note" style="margin-top:16px">Why these facts: Microsoft's tested <a href="https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design">guidelines for human-AI interaction</a> say to make clear at the start what a system can do and how often it gets things wrong. Showing help at the moment of use follows <a href="https://www.nngroup.com/articles/new-ai-users-onboarding/">Nielsen Norman Group's advice on onboarding new AI users</a>, which came from watching six people.</p></div></section>`;
}

function planHtml() {
  const started = records.length > 0;
  return `<section class="band sun"><div class="two"><div><h1 id="top" tabindex="-1">Plan the study</h1><p>Decide these before the first person, and don't change them after.</p>
    <label for="p-diff">Smallest gap worth finding<small>In questions out of ${QUIZ.length}</small><input id="p-diff" type="number" min="0.25" max="4" step="0.25" value="${esc(plan.diff)}"></label>
    <label for="p-sd">How much scores vary between people<small>Standard deviation. 2 is a careful guess: replace it after a small trial run</small><input id="p-sd" type="number" min="0.5" max="4" step="0.1" value="${esc(plan.sd)}"></label>
    <label for="p-power">Chance of finding that gap if it is real<select id="p-power">${[80, 90].map((p) => `<option value="${p}" ${plan.power === p ? 'selected' : ''}>${p}%</option>`).join('')}</select></label>
    <label for="p-code">Study code<small>${started ? "Locked, because sessions have been recorded" : 'Sets who sees which introduction. Use the same code on every device'}</small><input id="p-code" maxlength="40" value="${esc(plan.code)}" ${started ? 'disabled' : ''}></label></div>
    <div><span class="big" id="need">${target()}</span><p>people in total, half in each introduction</p><p id="p-msg" class="msg" role="alert"></p></div></div></section>
    <section class="band"><div class="two"><div><h2>Rules set in advance</h2><ol class="steps"><li>The main result is the quiz score. Everything else is background.</li><li>Everyone who finishes counts, however fast they went.</li><li>People who stop are reported by group, never replaced quietly.</li><li>Look at the comparison once, when everyone is done. Checking early and stopping on a good day makes false results more likely.</li></ol></div>
    <div><h2>Before asking real people</h2><ol class="steps"><li>Try it with three or four people first and leave them out of the results. Fix any question they misread.</li><li>If this is for a university or an employer, get its ethics approval first.</li><li>Ask people who are like the feature's future users. Friends who work in tech will score high on both.</li><li>Give everyone the same kind of device.</li></ol></div></div></section>`;
}

function resultsHtml(paste = '') {
  const data = example ?? records, need = target(), a = analyse(data), done = ARMS.reduce((s, k) => s + a.flows[k].n, 0);
  const show = example || early || done >= need, stopped = ARMS.map((k) => a.flows[k].stopped);
  const top = example ? `<div class="fake" role="status">Made-up example. No real person gave these answers.<button data-act="real">Close example</button></div>` : '';
  let body;
  if (!done && !example) body = `<section class="band sun"><div><h1 id="top" tabindex="-1">No results yet</h1><p>Nobody has finished a session in this browser. The plan is for ${need} people.</p><div class="row"><a class="btn main" href="#session">Run a session</a><button data-act="example">See a made-up example</button></div></div></section>`;
  else if (!show) body = `<section class="band sun"><div><span class="big">${done} of ${need}</span><h1 id="top" tabindex="-1" style="margin-top:12px">people have finished</h1><p>The comparison stays hidden until everyone is done. Looking early and stopping when it looks good makes false results more likely.</p><div class="row"><a class="btn main" href="#session">Run a session</a><button data-act="peek">Show it now anyway</button><button data-act="example">See a made-up example</button></div></div></section>`;
  else body = comparisonHtml(a, done, need);
  const tools = example ? '' : `<section class="band"><div class="two"><div><h2>Save the results</h2><p>They live only in this browser until you copy them out.</p><div class="row"><button data-act="copy" ${records.length ? '' : 'disabled'}>Copy as CSV</button><button data-act="clear" ${records.length ? '' : 'disabled'}>Delete all</button></div>
    ${message === 'clear?' ? `<p class="msg" role="alert" style="margin-top:14px">Delete all ${records.length} from this browser? This can't be undone.</p><div class="row"><button data-act="clearYes">Yes, delete</button><button data-act="clearNo">Keep them</button></div>` : `<p class="msg" role="status" style="margin-top:14px">${esc(message)}</p>`}
    ${records.length ? `<details><summary>See the file</summary><textarea id="file" readonly aria-label="Results as CSV">${esc(toCsv(records))}</textarea></details>` : ''}</div>
    <div><h2>Add results from another device</h2><label for="paste">Paste the CSV here<textarea id="paste">${esc(paste)}</textarea></label><button data-act="import">Add them</button></div></div>
    ${done ? `<p class="note" style="margin-top:26px">Finished: ${ARMS.map((k) => `${a.flows[k].n} ${FLOWS[k].name.toLowerCase()}`).join(', ')}. Stopped: ${stopped.join(' and ')}. Started but not finished: ${ARMS.map((k) => a.flows[k].unfinished).join(' and ')}.</p>` : ''}</section>`;
  return top + body + tools;
}

function comparisonHtml(a, done, need) {
  const q = a.quiz, f = a.flows, pos = (x) => 50 + (Math.max(-4, Math.min(4, x)) / 4) * 50, one = (x) => (x == null ? '-' : x.toFixed(1));
  const key = `<div class="key">${ARMS.map((k) => `<span ${c(k)}>${FLOWS[k].name} (${f[k].n})</span>`).join('')}</div>`;
  const count = (k, s) => f[k].scores.filter((x) => x === s).length, top = Math.max(1, ...ARMS.flatMap((k) => QUIZ.map((_, i) => count(k, i)).concat(count(k, 8))));
  const avg = (x) => (x.length ? one(mean(x)) : '-');
  const rows = [['Wrong items caught, out of 3', (k) => avg(f[k].caught)], ['List decisions right, out of 6', (k) => avg(f[k].task)], ['Items opened to check, out of 6', (k) => avg(f[k].opened)], ['Seconds on the introduction, middle person', (k) => (f[k].n ? Math.round(median(f[k].seconds)) : '-')], ...RATINGS.map((r) => [`${r.q} (1 to 5)`, (k) => avg(f[k].ratings[r.id])]), ['Stopped partway', (k) => f[k].stopped]];
  return `<section class="band sun"><div><h1 id="top" tabindex="-1">${example ? 'Made-up example: ' : ''}${verdict(q, plan.diff)}</h1>${!example && done < need ? `<p class="msg">Early look: ${done} of ${need} people. Treat this as unfinished.</p>` : ''}
    <div class="two" style="margin-top:24px">${ARMS.map((k) => `<div><span class="big">${one(f[k].mean)}</span>average right out of ${QUIZ.length}, ${FLOWS[k].name.toLowerCase()}</div>`).join('')}</div></div></section>
    ${q?.p != null ? `<section class="band"><div><h2>How big is the gap?</h2><p>The dot is the measured gap in questions. The bar is the range the real gap probably falls in (95% interval, ${q.low.toFixed(1)} to ${q.high.toFixed(1)}). If it crosses the middle line, either introduction could be better.</p>
    <div class="gap" role="img" aria-label="Gap ${q.diff.toFixed(2)} questions, interval ${q.low.toFixed(2)} to ${q.high.toFixed(2)}"><div class="axis"></div><div class="zero"></div><div class="ci" style="left:${pos(q.low)}%;width:${pos(q.high) - pos(q.low)}%"></div><div class="pt" style="left:${pos(q.diff)}%"></div><span style="left:0">4 more after reading</span><span style="right:0">4 more after trying</span></div></div></section>` : ''}
    <section class="band" style="padding-top:0"><div class="two"><div><h2>Scores</h2>${ARMS.map((k) => `<h3 style="margin-top:14px"><i class="dot" ${c(k)}></i>${FLOWS[k].name}</h3><div class="hist" ${c(k)}>${Array.from({ length: 9 }, (_, s) => `<i tabindex="0" style="height:${(count(k, s) / top) * 100}%" data-t="${count(k, s)} scored ${s}" aria-label="${count(k, s)} scored ${s}"></i>`).join('')}</div><div class="ticks">${Array.from({ length: 9 }, (_, s) => `<span>${s}</span>`).join('')}</div>`).join('')}<p class="note">People at each number of right answers</p></div>
    <div><h2>Which facts landed</h2>${key}<div class="bars">${QUIZ.map((x) => `<span>${FACTS[x.id]}</span><span>${ARMS.map((k) => { const p = f[k].n ? Math.round((100 * f[k].byQuestion[x.id]) / f[k].n) : 0; return `<span class="bar" ${c(k)}><i style="width:${p * 0.78}%"></i>${p}%</span>`; }).join('')}</span>`).join('')}</div></div></div></section>
    <section class="band" style="padding-top:0"><div><h2>Background measures</h2><div class="scroll"><table><thead><tr><th></th>${ARMS.map((k) => `<th class="n">${FLOWS[k].name}</th>`).join('')}</tr></thead><tbody>${rows.map(([t, v]) => `<tr><td>${t}</td>${ARMS.map((k) => `<td class="n">${v(k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note" style="margin-top:12px">Not tested for significance. A gap here is a hint for the next study.</p></div></section>`;
}

// ---------- drawing and events ----------
let shown = '';
function draw(paste) {
  const view = ['plan', 'results', 'session'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  if (view !== 'session' && live?.preview) live = null;
  const screen = live?.screen ?? 'start', where = view === 'session' ? `${screen}${live?.intro?.step ?? ''}` : `${view}${example ? 'x' : ''}${early}`;
  const inSession = view === 'session' && !['start', 'thanks', 'previewed'].includes(screen);
  nav.hidden = inSession;
  for (const a of nav.children) a.toggleAttribute('aria-current', a.hash === `#${view}`);
  const focus = document.activeElement?.closest?.('main button') && document.activeElement;
  const back = focus && [focus.dataset.item && `[data-item="${focus.dataset.item}"]`, focus.dataset.for && `[data-for="${focus.dataset.for}"][data-v="${focus.dataset.v}"]`].find(Boolean);
  main.innerHTML = view === 'home' ? homeHtml() : view === 'plan' ? planHtml() : view === 'results' ? resultsHtml(paste) : SCREENS[screen]();
  if (where !== shown) { if (shown) { scrollTo(0, 0); $('top')?.focus({ preventScroll: true }); } shown = where; }
  else if (back) main.querySelector(back)?.focus({ preventScroll: true });
  message = message === 'clear?' ? message : '';
}

main.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.preview) { live = { preview: true, screen: 'intro', flow: b.dataset.preview, intro: freshIntro() }; location.hash = 'session'; return; }
  if (b.dataset.item) {
    const id = b.dataset.item;
    if (live.screen === 'task') { live.openItem = live.openItem === id ? null : id; if (!live.opened.includes(id)) live.opened.push(id); }
    else Object.assign(live.intro, { open: live.intro.open === id ? null : id, miss: false });
  } else if (b.dataset.act) {
    message = '';
    const agreed = b.dataset.act === 'begin' ? $('pid').value : null, out = await ACTS[b.dataset.act](b);
    if (location.hash === '#session' && !live?.preview) saveLive();
    draw(out?.keepPaste);
    if (agreed !== null && $('pid')) $('pid').value = agreed;
    return;
  } else return;
  if (!live.preview) saveLive();
  draw();
});

main.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'quiz') {
    const left = QUIZ.filter((q) => !(q.id in live.answers));
    if (left.length) message = `${left.length} ${left.length === 1 ? 'question' : 'questions'} left to answer. "Not sure" is fine.`; else live.screen = 'task';
  } else if (RATINGS.some((q) => !live[q.id])) message = 'Pick a number for both questions.';
  else {
    putRecord({ ...base(), status: 'done', seconds: live.seconds, answers: live.answers, checks: live.checks, opened: live.opened.length, ...Object.fromEntries(RATINGS.map((q) => [q.id, live[q.id]])) });
    live = { screen: 'thanks' };
  }
  saveLive();
  draw();
});

main.addEventListener('input', (e) => {
  const t = e.target;
  if (t.type === 'radio') {
    if (live.screen === 'quiz') live.answers[t.name] = Number(t.value); else live[t.name] = Number(t.value);
    saveLive();
  } else if (t.id.startsWith('p-')) {
    const next = { ...plan, diff: Number($('p-diff').value), sd: Number($('p-sd').value), power: Number($('p-power').value), code: $('p-code').value.trim() };
    const ok = next.diff >= 0.25 && next.diff <= 4 && next.sd >= 0.5 && next.sd <= 4 && next.code;
    $('p-msg').textContent = ok ? (sampleSize(next) > MAX_ID ? `That is more than the ${MAX_ID} numbers this study can hold.` : '') : 'Not saved. Gaps run from 0.25 to 4, variation from 0.5 to 4, and the code can\'t be empty.';
    if (ok) { plan = next; store.set('plan', plan); $('need').textContent = target(); }
  }
});

addEventListener('hashchange', () => { message = ''; draw(); });
draw();

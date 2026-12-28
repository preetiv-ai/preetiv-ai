// Turns a set of answers into a level, a list of what is missing and a report. No page code here.
(function (root) {
const T = typeof module !== 'undefined' ? require('./template.js') : root.Template;
const ITEMS = T.safeguards.flatMap(g => g.items.map(i => ({...i, group: g.group})));
const ANSWERS = {done: 'Finished', planned: 'Planned', no: 'Not started', na: 'Doesn’t apply'};
const RATING = ['', 'Low', 'Moderate', 'High'];

const blank = () => ({name: '', owner: '', about: '', instead: '', screen: {}, impact: {}, safeguards: {}, harms: []});

// Keeps only known fields with allowed values, so answers from a file can't add anything else.
function clean(raw) {
  const s = blank(), r = raw && typeof raw === 'object' ? raw : {}, text = v => typeof v === 'string' ? v.slice(0, 4000) : '';
  const pick = (v, list) => list.includes(v) ? v : undefined;
  for (const k of ['name', 'owner', 'about', 'instead']) s[k] = text(r[k]);
  for (const q of T.screen) { const v = pick(r.screen?.[q.id], ['yes', 'unsure', 'no']); if (v) s.screen[q.id] = v; }
  for (const q of T.impact) { const v = pick(r.impact?.[q.id], q.options.map(o => o[0])); if (v) s.impact[q.id] = v; }
  for (const i of ITEMS) {
    const v = r.safeguards?.[i.id]; if (!v || typeof v !== 'object') continue;
    s.safeguards[i.id] = {answer: pick(v.answer, Object.keys(ANSWERS)) || '', evidence: text(v.evidence)};
  }
  for (const h of Array.isArray(r.harms) ? r.harms.slice(0, 50) : []) if (h && typeof h === 'object') s.harms.push({
    what: text(h.what), severity: pick(h.severity, [1, 2, 3]) || 0, before: pick(h.before, [1, 2, 3]) || 0, after: pick(h.after, [1, 2, 3]) || 0,
    by: Array.isArray(h.by) ? ITEMS.map(i => i.id).filter(id => h.by.includes(id)) : []});
  return s;
}

// The worst of "what is at stake" and "can it be undone", plus one if nobody checks,
// or if reach, vulnerability and data are all high. Never an average: many mild answers can't hide a severe one.
function level(impact) {
  if (T.impact.some(q => !impact[q.id])) return 0;
  const base = Math.max(impact.stake, impact.undo);
  const up = impact.human === 4 || Math.min(impact.reach, impact.people, impact.data) >= 3;
  return Math.min(4, base + (up ? 1 : 0));
}
function why(impact) {
  const out = [], worst = Math.max(impact.stake, impact.undo);
  for (const id of ['stake', 'undo']) if (impact[id] === worst) out.push(label(id, impact[id]));
  if (impact.human === 4) out.push(label('human', 4));
  if (Math.min(impact.reach, impact.people, impact.data) >= 3) out.push('Wide reach, vulnerable people and sensitive data together');
  return out;
}
const label = (id, v) => T.impact.find(q => q.id === id).options.find(o => o[0] === v)?.[1] || '';

// "Finished" needs evidence and "doesn't apply" needs a reason. Without them the answer doesn't count.
function met(a) { return !!a && (a.answer === 'done' || a.answer === 'na') && !!a.evidence.trim(); }

const rate = (sev, lik) => sev && lik ? T.matrix[sev - 1][lik - 1] : 0;
// A harm's risk only drops once every safeguard named against it is finished. It can never go up.
function harm(h, safeguards) {
  const working = h.by.length > 0 && h.by.every(id => met(safeguards[id]) && safeguards[id].answer === 'done');
  const before = rate(h.severity, h.before), after = h.after ? Math.min(before, rate(h.severity, h.after)) : before;
  return {before, target: after, now: working ? after : before, working};
}

function assess(raw) {
  const s = clean(raw), answered = T.screen.filter(q => s.screen[q.id]).length;
  const full = T.screen.some(q => ['yes', 'unsure'].includes(s.screen[q.id]));
  const lv = level(s.impact), required = lv ? ITEMS.filter(i => i.from <= lv) : [];
  const missing = required.filter(i => !met(s.safeguards[i.id])).map(i => {
    const a = s.safeguards[i.id] || {answer: '', evidence: ''};
    const state = a.answer === 'planned' ? 'planned' : a.answer === 'done' ? 'no evidence' : a.answer === 'na' ? 'no reason' : 'not started';
    return {...i, state};
  });
  const harms = s.harms.map(h => ({...h, ...harm(h, s.safeguards)}));
  const unrated = harms.filter(h => !h.before || !h.what.trim()).length;
  const high = harms.filter(h => h.now === 3), stuck = harms.filter(h => h.target === 3);
  const noplan = missing.filter(i => i.state !== 'planned');
  let status;
  if (answered < T.screen.length && !full) status = 'screen';
  else if (!full) status = 'skip';
  else if (!lv) status = 'impact';
  else if (missing.length || high.length || unrated || !harms.length) status = 'notready';
  else status = 'ready';
  return {state: s, answered, full, level: lv, levelName: T.levels[lv - 1] || '', why: lv ? why(s.impact) : [], required, missing, noplan,
    done: required.length - missing.length, harms, high, stuck, unrated, accept: harms.filter(h => h.now === 2), status, signoff: T.signoff[lv - 1] || ''};
}

const HEAD = {
  screen: 'Finish the first check', skip: 'No full assessment needed', impact: 'Answer the impact questions',
  notready: 'Not ready to launch', ready: 'Ready for sign-off'};
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
function summary(r) {
  if (r.status === 'screen') return `${plural(T.screen.length - r.answered, 'question', 'questions')} left in the first check.`;
  if (r.status === 'skip') return 'Every answer in the first check was “no”. Keep this record, and repeat it if the system or its use changes.';
  if (r.status === 'impact') return 'At least one answer was “yes” or “unsure”, so the full assessment applies.';
  if (r.status === 'ready') return `Every required safeguard has evidence. ${r.signoff} decides.` + (r.accept.length ? ` They must accept ${plural(r.accept.length, 'moderate risk', 'moderate risks')} in writing.` : '');
  const p = [];
  if (r.missing.length) p.push(`${r.missing.length} of ${r.required.length} required safeguards are not finished`);
  if (r.high.length) p.push(plural(r.high.length, 'harm is still high risk', 'harms are still high risk'));
  if (r.unrated) p.push(plural(r.unrated, 'harm is not rated', 'harms are not rated'));
  if (!r.harms.length) p.push('no harms are listed');
  const t = p.join(', ');
  return t[0].toUpperCase() + t.slice(1) + '.';
}

// The report as blocks, so the page, Markdown and Word versions can't drift apart.
function report(raw) {
  const r = assess(raw), s = r.state, b = [], h = t => b.push({h: t}), p = t => b.push({p: t});
  b.push({title: 'Algorithmic impact assessment: ' + (s.name || 'untitled system')});
  p(`${HEAD[r.status]}. ${summary(r)}`);
  if (r.level) p(`Impact level: ${r.level} of 4, ${r.levelName.toLowerCase()}. Decided by: ${r.why.join('; ')}.`);
  if (r.level) p(`Sign-off: ${r.signoff}.`);
  h('The system');
  b.push({table: [['Accountable person', s.owner || 'Not named'], ['What it does', s.about || 'Not described'], ['What happens today, and simpler options', s.instead || 'Not described']]});
  h('First check');
  b.push({table: T.screen.map(q => [q.text, {yes: 'Yes', unsure: 'Unsure', no: 'No'}[s.screen[q.id]] || 'Not answered'])});
  if (r.status === 'skip' || r.status === 'screen') return b;
  h('Impact');
  b.push({table: T.impact.map(q => [q.text, s.impact[q.id] ? label(q.id, s.impact[q.id]) : 'Not answered'])});
  if (!r.level) return b;
  if (r.missing.length) { h('To finish before launch'); b.push({list: r.missing.map(i => `${i.text} (${i.state})`)}); }
  h('Possible harms');
  if (r.harms.length) b.push({head: ['Harm', 'Risk now', 'Risk once safeguards work', 'Safeguards'], table: r.harms.map(x => [x.what || 'Not described', RATING[x.now] || 'Not rated', RATING[x.target] || 'Not rated', x.by.map(id => ITEMS.find(i => i.id === id).text).join('; ') || 'None'])});
  else p('None listed yet.');
  h('Safeguards');
  b.push({head: ['Safeguard', 'Answer', 'Evidence or reason'], table: r.required.map(i => { const a = s.safeguards[i.id]; return [i.text, ANSWERS[a?.answer] || 'Not answered', a?.evidence || '']; })});
  h('Sign-off');
  b.push({table: [['Decision', ''], ['Name and role', ''], ['Date', ''], ['Reassess by', '']]});
  return b;
}
function markdown(blocks) {
  const c = t => String(t).replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/</g, '&lt;').replace(/\s*\n\s*/g, ' ');
  const row = r => '| ' + r.map(c).join(' | ') + ' |';
  return blocks.map(b => b.title ? '# ' + c(b.title) : b.h ? '## ' + b.h : b.p ? c(b.p) : b.list ? b.list.map(x => '- ' + c(x)).join('\n')
    : [row(b.head || ['Question', 'Answer']), row((b.head || [0, 0]).map(() => '---')).replace(/\\/g, ''), ...b.table.map(row)].join('\n')).join('\n\n') + '\n';
}

const AIA = {ITEMS, ANSWERS, RATING, HEAD, blank, clean, level, met, rate, harm, assess, summary, report, markdown};
if (typeof module !== 'undefined') module.exports = AIA; else root.AIA = AIA;
})(this);

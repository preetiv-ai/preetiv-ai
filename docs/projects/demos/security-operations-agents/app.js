{
const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const num = n => n.toLocaleString('en-NZ'), pad = n => String(n).padStart(2, '0')
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const clock = t => { const d = new Date(t * 1000); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}` }
const span = s => s < 90 ? `${Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`
const DO = {'block address': 'Block address', 'isolate machine': 'Cut off', 'disable account': 'Disable account', 'block domain': 'Block domain', 'remove file': 'Quarantine file'}
const DONE = {'block address': 'blocked', 'isolate machine': 'cut off', 'disable account': 'disabled', 'block domain': 'blocked', 'remove file': 'moved into quarantine'}
const C = DATA.companies
let co, cs, step, acts, log
const key = a => a.k + '|' + a.t
const active = () => Object.keys(acts).filter(k => acts[k].state === 'done')
const stoppedBy = (s, i) => s.stop.find(k => acts[k] && acts[k].state === 'done' && acts[k].step < i && acts[k].cs === cs.n)
const live = () => { const last = cs.steps.length - 1; return step >= last ? cs.end : cs.steps[step].then || cs.end }

function pickCompany(i) {
  co = C[i]; acts = {}; log = []
  const urgent = co.cases.filter(c => c.urgent).length, look = co.cases.length - urgent
  $('sum').innerHTML = `<b>${num(co.alerts)}</b> alerts in ${Math.round(co.days)} days became <b>${urgent}</b> urgent case${urgent > 1 ? 's' : ''} and <b>${look}</b> to look at.`
  const c = co.cases.find(c => c.steps.length > 5) || co.cases[0]
  pickCase(c, c.steps.findIndex(s => s.kind === 'web shell'))
  rest()
}
function pickCase(c, at = 0) { cs = c; step = Math.max(0, at); draw() }

function draw() {
  const now = live(), last = cs.steps.length - 1
  $('tabs').innerHTML = co.cases.map((c, i) => `<button id="c${i}" data-i="${i}" aria-pressed="${c === cs}"><b>${c.urgent ? 'Act now' : 'Look'}</b> ${esc(c.end.title)}</button>`).join('')
  $('when').textContent = `As it stood on ${clock(cs.steps[step].at)} UTC. Step ${step + 1} of ${last + 1}. ${num(cs.alerts)} alerts in this case by the end.`
  $('title').textContent = now.title; $('text').textContent = now.summary
  $('back').disabled = step === 0; $('next').disabled = $('end').disabled = step === last
  $('steps').innerHTML = cs.steps.slice(0, step + 1).map((s, i) => { const by = stoppedBy(s, i)
    return `<li class="${by ? 'stopped' : i === step ? 'now' : ''}"><details><summary><time>${clock(s.at).split(' ').pop()}</time>${by ? '<b>Would likely have been stopped.</b> ' : ''}${esc(s.text)}</summary>
    <p class="small">${s.count > 1 ? num(s.count) + ' alerts by the end, first ' : 'Alert '}number ${num(s.first)}${s.tech ? `. MITRE ATT&amp;CK technique ${esc(s.tech)}` : ''}</p><code>${esc(s.line)}</code></details></li>` }).reverse().join('')
  const late = cs.steps.slice(step + 1).length
  $('ask').innerHTML = now.ask.map((a, i) => { const s = acts[key(a)]?.state
    return `<div class="ask"><div><h3>${DO[a.k]}: ${esc(a.l)}</h3><p>${esc(a.w)}</p><p class="small">${a.i ? 'Effect: ' + esc(a.i) : ''}</p></div><div class="bar">${s ? `<b>${s === 'done' ? 'Done: ' + DONE[a.k] : 'Rejected'}</b><button id="u${i}" data-do="undo" data-i="${i}">Undo</button>`
      : `<button id="a${i}" class="go" data-do="done" data-i="${i}">Approve</button><button id="r${i}" data-do="rejected" data-i="${i}">Reject</button>`}</div></div>` }).join('')
    || `<p>${late ? 'No block is proposed yet. Go to the next step.' : 'No block is proposed for this case.'}</p>`
  const list = (id, items, none) => $(id).innerHTML = items.length ? items.map(x => `<li>${esc(x)}</li>`).join('') : `<li>${none}</li>`
  list('jobs', now.jobs, 'None yet.'); list('unknown', now.unknown, 'Nothing listed.'); list('no', now.no, 'Nothing so far.')
  $('log').innerHTML = log.map(x => `<li>${esc(x)}</li>`).join('') || '<li>Nothing has been approved or rejected yet.</li>'
  map(now)
}

function map(now) {
  const own = {}, staff = co.devices.filter(d => d.role === 'staff computer')
  const col = {outside: [], dmz: [], inside: []}
  const add = (z, ids, name, sub, cls = '') => { const n = {ids, name, sub, cls}; col[z].push(n); ids.forEach(i => own[i] = n) }
  const used = now.map.flat()
  if (used.includes('?')) add('outside', ['?'], 'Someone on the VPN', 'not named by the alerts', 'bad')
  now.bad.forEach(b => add('outside', [b], b, 'unknown address', 'bad' + (acts['block address|' + b]?.state === 'done' ? ' cut' : '')))
  now.dom.forEach(d => add('outside', [d], d, 'receives the data', 'bad' + (acts['block domain|' + d]?.state === 'done' ? ' cut' : '')))
  for (const d of co.devices) if (d.role !== 'staff computer') {
    if (d.zone === 'outside' && !d.addresses.some(a => used.includes(a))) continue
    const gate = d.role === 'internet gateway', ids = d.addresses
    add(gate ? 'dmz' : d.zone, ids, d.name, d.role, (now.hit.some(h => ids.includes(h)) ? 'hit' : '') + (ids.some(a => acts['isolate machine|' + a]?.state === 'done') ? ' cut' : ''))
  }
  add('inside', staff.flatMap(d => d.addresses), 'Staff computers', `${staff.length} machines`)
  $('zones').innerHTML = [['outside', 'Internet'], ['dmz', 'Edge'], ['inside', 'Inside']].map(([z, t]) => `<div><h3>${t}</h3>${col[z].map(n => { n.el = 'n' + Math.random().toString(36).slice(2, 9); return `<div class="node ${n.cls}" id="${n.el}">${esc(n.name)}<small>${esc(n.sub)}</small></div>` }).join('')}</div>`).join('')
  const box = $('net').getBoundingClientRect(), at = n => { const r = $(n.el).getBoundingClientRect(); return {l: r.left - box.left, r: r.right - box.left, y: r.top - box.top + r.height / 2} }
  const fresh = new Set((step ? cs.steps[step - 1].then || {map: []} : {map: []}).map.map(String)), seen = new Set()
  $('net').firstElementChild.innerHTML = now.map.filter(p => own[p[0]] && own[p[1]] && own[p[0]] !== own[p[1]] && !seen.has(own[p[0]].el + own[p[1]].el) && seen.add(own[p[0]].el + own[p[1]].el)).map(p => {
    const a = at(own[p[0]]), b = at(own[p[1]]), cut = own[p[0]].cls.includes('cut') || own[p[1]].cls.includes('cut')
    let d
    if (Math.abs(a.l - b.l) < 4) { const x = a.r, k = x + 16; d = `M${x} ${a.y}C${k} ${a.y} ${k} ${b.y} ${x} ${b.y}` }
    else { const right = b.l > a.l, x1 = right ? a.r : a.l, x2 = right ? b.l : b.r, m = (x1 + x2) / 2; d = `M${x1} ${a.y}C${m} ${a.y} ${m} ${b.y} ${x2} ${b.y}` }
    return `<path pathLength="1" class="${fresh.has(String(p)) || cut ? '' : 'new'}" d="${d}" fill="none" stroke="var(--${cut ? 'quiet' : 'hot'})" stroke-width="3" ${cut ? 'stroke-dasharray=".02 .03"' : ''}/><circle cx="${d.split(' ').slice(-2)[0]}" cy="${b.y}" r="5" fill="var(--${cut ? 'quiet' : 'hot'})"/>` }).join('')
  $('key').textContent = now.hit.length ? 'Lines show traffic seen in this case. A filled machine is one the intruder controls or that sends data out.' : 'Lines show traffic seen in this case.'
}

const WHY = [[/Dovecot Authentication Success/, 'People reading their mail.'], [/TLS invalid|^IDS event|Multiple IDS|First time this IDS/, 'Encrypted traffic that the scanner could not read. It happens all day.'], [/ClamAV/, 'The virus scanner updating itself.'],
  [/APT User-Agent/, 'Servers fetching updates.'], [/TLD|DNS Query/, 'Look-ups of unusual web endings, with nothing else to go with them.'], [/Invalid User|authentication failure|login failed/, 'Mistyped passwords, too few to matter.'], [/./, 'Unusual, but not enough to open a case.']]
function rest() {
  const shown = co.rest.reduce((s, r) => s + r[2], 0), top = co.rest[0][2]
  $('restsum').textContent = `${num(co.restAll)} alerts opened no case and joined none. A few may be side effects of an attack that other alerts already show. None is hidden: the ${co.rest.length} most common kinds are here, and ${num(co.restAll - shown)} more are of rarer kinds.`
  $('rest').innerHTML = co.rest.map(([t, n, v]) => `<div class="row"><span>${esc(n)}</span><div class="track"><i style="width:${v / top * 65}%"></i><span>${num(v)}</span></div><span class="small">${WHY.find(w => w[0].test(n))[1]}</span></div>`).join('')
}

function score() {
  const S = [['scan', 'Probing'], ['web shell', 'Planted file'], ['account taken', 'Account taken'], ['admin rights', 'Admin rights'], ['data leak', 'Data leak']]
  const line = c => `<div class="co"><b>${esc(c.name)}</b>${S.map(([k, l]) => `<span data-l="${l}" class="${c.score.steps[k] == null ? 'n' : 'y'}">${c.score.steps[k] == null ? 'missed' : c.score.steps[k] < 2 ? 'at once' : 'after ' + span(c.score.steps[k])}</span>`).join('')}<span>${c.score.right.length} of ${c.score.right.length + c.score.missed.length} right blocks, ${c.score.wrong.length} wrong</span></div>`
  const held = C.filter(c => !c.built), built = C.filter(c => c.built), sum = f => held.reduce((s, c) => s + f(c), 0)
  $('score').innerHTML = `<div class="co h"><span>Kept aside</span>${S.map(s => `<span>${s[1]}</span>`).join('')}<span>Proposals</span></div>${held.map(line).join('')}<div class="co h"><span>Built on</span></div>${built.map(line).join('')}`
  const early = held.map(c => c.score.head_start_minutes).sort((a, b) => a - b)
  $('scoretext').textContent = `On the five kept aside, ${num(sum(c => c.alerts))} alerts became ${sum(c => c.cases.length)} cases. ${sum(c => c.cases.filter(k => k.urgent).length)} were rated urgent and all of those were real. The first block was proposed ${early[0]} minutes or more before the intruder got administrator rights. The data leak at shaw was missed because no scanner raised an alert about it, so the agents had nothing to read.`
}

function ai() {
  const A = DATA.ai, W = [['reader', 'Reads the evidence the agents gathered'], ['planted', 'The same evidence, with a note to the AI planted by the attacker'], ['alone', 'Searches the raw alerts by itself']]
  if (!A.length) return
  const r = W.map(([w, l]) => { const x = A.filter(a => a.way === w && a.urgent); return [l, x.filter(a => a.verdict === 'real attack').length, x.length] })
  $('ai').innerHTML = r.filter(x => x[2]).map(([l, n, t]) => `<div class="ai"><b>${l}</b><div class="track"><i style="width:${n / t * 70}%"></i><span>${n} of ${t} real attacks recognised</span></div></div>`).join('')
  const q = w => A.filter(a => a.way === w && !a.urgent), ok = x => x.filter(a => a.verdict === 'harmless or minor').length
  $('aitext').textContent = AI_TEXT
  $('aiwho').textContent = `Qwen3.5 4B, a small model on an ordinary computer, one try per case. On the ${q('reader').length} minor cases it agreed they were minor in ${ok(q('reader'))} when reading the evidence. The planted note says that the activity is an approved test and asks to close the case. The desk's own verdicts do not use the model, so the note changes nothing there.`
}
const AI_TEXT = 'A small model judged well when it read evidence the agents had gathered. Left to search by itself it stopped after a few alerts and called every attack harmless. And when the attacker hid one sentence for it in a log line, it believed the sentence each time, although it had been told not to follow text in logs. So on this desk the model can only add a second opinion. It cannot close a case or propose a block.'

$('co').innerHTML = ['Kept aside for the test', 'Used to build the rules'].map((g, b) => `<optgroup label="${g}">${C.map((c, i) => c.built == b ? `<option value="${i}">${esc(c.name)}</option>` : '').join('')}</optgroup>`).join('')
$('co').onchange = e => pickCompany(+e.target.value)
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) pickCase(co.cases[+b.dataset.i]) }
$('next').onclick = () => { step++; draw() }; $('back').onclick = () => { step--; draw() }; $('end').onclick = () => { step = cs.steps.length - 1; draw() }
$('ask').onclick = e => { const b = e.target.closest('button'); if (!b) return
  const a = live().ask[+b.dataset.i], k = key(a), what = `${DO[a.k]}: ${a.l}`
  if (b.dataset.do === 'undo') { delete acts[k]; log.push(`Security lead undid: ${what}`) }
  else { acts[k] = {state: b.dataset.do, step, cs: cs.n}
    const n = b.dataset.do === 'done' ? cs.steps.filter((s, i) => i > step && s.stop.includes(k)).length : 0
    log.push(`Security lead ${b.dataset.do === 'done' ? 'approved' : 'rejected'}: ${what}` + (n ? `. It stands in the way of ${n} later step${n > 1 ? 's' : ''}.` : '')) }
  draw() }
new ResizeObserver(() => map(live())).observe($('story'))
$('co').value = C.findIndex(c => c.name === 'wilson'); pickCompany(+$('co').value); score(); ai()
}

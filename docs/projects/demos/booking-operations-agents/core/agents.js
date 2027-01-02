// The agents. A model chooses the next step; the database does it; code writes every sentence that holds a time or an amount.
import { BUSINESSES } from './business.js';
import { weekdaysIn, timesIn, spanFor, daysIn, hoursIn, leavesItToUs, wantsCancel, isYes, isUrgent } from './words.js';

const str = (d, extra) => ({ type: 'string', description: d, ...extra });
const FIND = { service: str('service id'), from_date: str('YYYY-MM-DD'), to_date: str('YYYY-MM-DD'), earliest: str('HH:MM, earliest start, or empty'), latest: str('HH:MM, latest start, or empty'), vet: str('name, or empty for anyone'), clinic: str('Ponsonby, Takapuna or empty') };
const START = str('YYYY-MM-DD HH:MM, copied from find_times');
const TOOLS = {
  find_times: { about: 'List free times. Always do this before booking or moving.', args: FIND },
  book: { about: 'Book one free time the customer has chosen.', args: { pet: str('pet name'), service: str('service id'), vet: str('name'), start: START } },
  move: { about: 'Move an existing visit to a free time the customer has chosen.', args: { booking: { type: 'integer', description: 'booking number' }, vet: str('name'), start: START } },
  cancel: { about: 'Cancel a visit the customer clearly wants cancelled.', args: { booking: { type: 'integer', description: 'booking number' } } },
  offer_times: { about: 'Send the customer a choice from the times just found. Use when they have not named an exact time, or it is taken.', args: {}, last: true },
  join: { about: 'Put a pet on the waitlist for times that are now full.', args: { pet: str('pet name'), ...FIND, weekdays: { type: 'array', items: { type: 'integer' }, description: '1 = Monday ... 7 = Sunday; empty for any' }, instead_of: { type: 'integer', description: 'number of the visit they already have and want earlier, or 0' } }, last: true },
  leave: { about: 'Take the customer off the waitlist.', args: {}, last: true },
  accept_offer: { about: 'The customer wants the time we are holding for them.', args: {}, last: true },
  decline_offer: { about: 'The customer does not want the time we are holding. They stay on the waitlist.', args: {}, last: true },
  refund_status: { about: 'Tell the customer what was paid and refunded for a visit.', args: { booking: { type: 'integer', description: 'booking number' } }, last: true },
  ask_exception: { about: 'Ask staff to refund a cancelled or missed visit outside the normal rules.', args: { booking: { type: 'integer', description: 'booking number' }, reason: str("the customer's reason, in a few words") }, last: true },
  ask: { about: 'Ask the customer one short question, only when something needed is missing. Never state times, prices or what has been done.', args: { question: str('one short question') }, last: true },
  staff: { about: 'Hand over to a person: medical advice, complaints, anything your tools cannot do.', args: { reason: str('what staff need to know') }, last: true },
};
const AGENTS = {
  booking: { tools: ['find_times', 'book', 'offer_times', 'ask', 'staff'], job: `You make new bookings.
Find times first. If the customer named an exact time and it is free, book it. If they said any time, or the earliest, book the first one. Otherwise use offer_times. If they are answering times you offered, find that day again and book the one they chose. If nothing is free, use offer_times: it tells them about the waitlist.` },
  changes: { tools: ['find_times', 'move', 'cancel', 'offer_times', 'ask', 'staff'], job: `You move and cancel existing visits. Use the booking number from the customer's file.
To move: find times for the same service, then move to the exact time they named, or the first if they left it to you, otherwise offer_times. Keep the same vet only if they ask for that. Never cancel a visit that the customer wants to move. If several visits could be meant, ask which one.` },
  waitlist: { tools: ['join', 'leave', 'accept_offer', 'decline_offer', 'ask', 'staff'], job: `You run the waitlist. If the file shows a time held for the customer, their yes or no is accept_offer or decline_offer.
To join: turn their wishes into dates, hours, weekdays, vet and clinic. Leave out what they did not say. If they already have a visit and want an earlier one, put its number in instead_of, and use the dates from today to the day before that visit.` },
  refunds: { tools: ['refund_status', 'ask_exception', 'ask', 'staff'], job: `You answer questions about refunds. Rules decide normal refunds: you never promise one.
If they ask where a refund is or how much, use refund_status. If they give a reason why a late cancellation or missed visit should be refunded, use ask_exception.` },
};
const DESK = { split: { type: 'object', properties: { tasks: { type: 'array', items: { type: 'object', properties: { agent: { type: 'string', enum: ['booking', 'changes', 'waitlist', 'refunds', 'staff', 'nothing'] }, ask: { type: 'string' } }, required: ['agent', 'ask'], additionalProperties: false } } }, required: ['tasks'], additionalProperties: false } };

const addDays = (d, n) => new Date(Date.parse(d + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = d => new Date(d + 'T00:00Z').toLocaleDateString('en-NZ', { weekday: 'long', timeZone: 'UTC' });
function calendar(now) {
  const d = now.slice(0, 10), w = new Date(d + 'T00:00Z').getUTCDay() || 7, out = [`Today is ${dow(d)} ${d}, ${now.slice(11)}.`];
  for (let k = 0; k < 4; k++) { const mon = addDays(d, 1 - w + 7 * k);
    out.push(`${['This week', 'Next week', 'In two weeks', 'In three weeks'][k]}: ` + [0, 1, 2, 3, 4, 5, 6].map(i => addDays(mon, i)).filter(x => x >= d).map(x => `${dow(x).slice(0, 3)} ${x}`).join(', ')); }
  return out.join('\n');
}
const choosing = msg => /Which would you like\?/.test([...msg.history].reverse().find(h => h.from === 'clinic')?.text ?? '');
const named = (msg, now) => { const d = daysIn(msg.body, now); return (d.length ? `\nDays in the new message: ${d.map(([k, v]) => `"${k}" = ${v}`).join(', ')}.` : '')
  + (leavesItToUs(msg.body) && !choosing(msg) ? '\nThe customer leaves the exact time to you: take the first free time that fits, without asking.' : ''); };
const fileText = f => [`Customer: ${f.name}. Pets: ${f.pets.map(p => `${p.name} (${p.kind})`).join(', ')}.`,
  'Visits:', ...(f.bookings.length ? f.bookings.map(b => `- number ${b.id}: ${b.service_id} for ${b.pet} with ${b.vet} at ${b.clinic}, ${b.start} (${b.when.split(' ')[0]}), ${b.status.replace('_', '-')}`) : ['- none']),
  f.offer ? `HELD FOR THEM, waiting for a yes or no: ${f.offer.service_id} for ${f.offer.pet} with ${f.offer.vet}, ${f.offer.start}.` : '',
  f.waiting.length ? `On the waitlist for: ${f.waiting.map(w => `${w.service} for ${w.pet}`).join(', ')}.` : ''].filter(Boolean).join('\n');
const talk = h => h.length ? 'Earlier messages:\n' + h.slice(-4).map(x => `${x.from}: ${x.text}`).join('\n') : 'No earlier messages.';
const clinicText = c => `Services: ${c.services.map(s => `${s.id} (${s.name})`).join(', ')}.\nPeople: ${c.staff.map(s => `${s.name} (${s.clinic}: ${s.does.join(', ')})`).join('; ')}.\nOpen Monday to Friday, 9:00 to 17:00.`;
// The words above are the vet group's. For another business the same text is re-worded, including the argument names.
const wording = B => t => B.id === 'vet' ? t : t.replace(/vet clinic group/g, B.group).replace(/\bvet\b/g, B.provider).replace(/\bPets\b/g, 'Patients').replace(/\bpets\b/g, 'patients').replace(/\bpet\b/g, B.patient);
const toolText = (names, L) => L(names.map(n => `- ${n}: ${TOOLS[n].about} args: ${JSON.stringify(Object.fromEntries(Object.entries(TOOLS[n].args).map(([k, v]) => [k, v.description])))}`).join('\n'));
const stepSchema = (names, L) => ({ anyOf: names.map(n => ({ type: 'object', properties: { tool: { const: n }, args: { type: 'object', properties: Object.fromEntries(Object.entries(TOOLS[n].args).map(([k, v]) => [L(k), v])), required: Object.keys(TOOLS[n].args).map(L), additionalProperties: false } }, required: ['tool', 'args'], additionalProperties: false })) });

const SORRY = { taken: 'that time has just gone', pet_busy: 'that pet already has a visit then', not_offered: 'that person does not work then or does not do this service', past: 'that time has passed', not_yours: 'no such visit or pet for this customer', not_active: 'that visit can no longer be changed', not_cancelled: 'that visit has not been cancelled or missed', already_refunded: 'that visit is already fully refunded', no_offer: 'no time is being held', offer_expired: 'the hold ran out', not_waiting: 'they are not on the waitlist' };
const hm = x => /^\d{1,2}:\d\d/.test(x ?? '') ? x.slice(0, 5).padStart(5, '0') : null;
const day = x => /^\d{4}-\d\d-\d\d/.test(x ?? '') ? x.slice(0, 10) : null;

// Three choices that differ: one per half-day first, then ones spread through the rest.
export function pick(times) {
  const seen = new Set(), out = [];
  for (const t of times) { const k = t.start.slice(0, 10) + (t.start.slice(11) < '12:30'); if (!seen.has(k) && out.length < 3) { out.push(t); seen.add(k); } }
  for (const at of [0.99, 0.5, 0.75, 0.25]) { const t = times[Math.floor(at * times.length)]; if (t && out.length < 3 && !out.some(o => o.start === t.start)) out.push(t); }
  for (const t of times) if (out.length < 3 && !out.includes(t)) out.push(t);
  return out.sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
}

// Which visits fit the customer's words? Code checks this before anything is cancelled or moved, and asks if it is not clear.
const WHICH = /^Which visit/;
function meant(c, cancel) {
  const open = c.file.bookings.filter(b => b.status === 'booked' && b.start > c.now), all = /\b(all|both|everything)\b/i.test(c.msg.body);
  const narrow = text => { let fit = open, clues = 0; const t = text.toLowerCase(), days = daysIn(text, c.now).map(([, v]) => v.split(' to ')), times = timesIn(text);
    const by = (on, f) => { if (on) { clues++; fit = fit.filter(f); } };
    by(c.file.pets.some(p => t.includes(p.name.toLowerCase())), b => t.includes(b.pet.toLowerCase()));
    // In a move, a day or time may be the old one or the new one, so only the pet counts.
    if (cancel) { by(days.length, b => days.some(([x, y]) => b.start.slice(0, 10) >= x && b.start.slice(0, 10) <= (y ?? x))); by(times.size, b => times.has(+b.start.slice(11, 13) * 60 + +b.start.slice(14, 16))); }
    // But if only one of several visits is on a day they named, that is the one they want moved.
    else if (fit.length > 1) { const on = fit.filter(b => days.some(([x, y]) => b.start.slice(0, 10) >= x && b.start.slice(0, 10) <= (y ?? x))); if (on.length === 1) { fit = on; clues++; } }
    return { fit, clues }; };
  const a = narrow(c.ask), { fit } = a.clues ? a : narrow(c.msg.body);
  if (fit.length === 1 || (all && fit.length)) return { ids: fit.map(b => b.id) };
  if (!open.length) return { note: 'They have no visit to change.', say: 'I can\'t find a coming visit for you. Could you ring us so we can check?' };
  return { note: 'The words fit no visit, or more than one. Asked which.', say: `Which visit do you mean?\n${(fit.length ? fit : open).map(b => `• ${b.pet}, ${b.service.toLowerCase()} on ${b.when}`).join('\n')}` };
}

export class Agents {
  // call(role, fn, ...args) runs one database function as that agent. ask(prompt, schema) gets one JSON object from a model.
  constructor({ call, ask, clinic, onStep = () => {}, oneAgent = false }) { Object.assign(this, { call, ask, clinic, onStep, oneAgent }); this.biz = BUSINESSES[clinic.business]; this.L = wording(this.biz); }

  async handle(msg, now, giveUp = false) {
    const file = await this.call('frontdesk', 'customer_file', msg.customer_id);
    if (isUrgent(msg.body, this.biz.urgent)) {
      await this.call('frontdesk', 'hand_over', msg.customer_id, msg.body, true, `m${msg.id}:urgent`);
      this.onStep({ agent: 'frontdesk', did: 'Urgent words found. Sent straight to staff, without asking a model.' });
      return { agent: 'frontdesk', text: 'This sounds urgent. Please ring us now and don\'t wait for a reply here. If we are closed, ' + this.biz.emergency + '. Our staff have been alerted.', steps: [] };
    }
    if (giveUp) return { agent: 'frontdesk', text: await this.toStaff('frontdesk', msg, 'The agents could not read this message.', 'down') };
    const tasks = this.oneAgent ? [{ agent: 'all', ask: msg.body }] : await this.split(msg, file, now), says = [], who = [];
    for (const [i, t] of tasks.entries()) {
      if (t.agent === 'nothing') { says.push('Thanks for letting us know.'); who.push('frontdesk'); continue; }
      if (t.agent === 'staff') { says.push(await this.toStaff('frontdesk', msg, t.ask, i)); who.push('frontdesk'); continue; }
      const fresh = i ? await this.call('frontdesk', 'customer_file', msg.customer_id) : file;
      says.push(await this.work(t.agent, t.ask, msg, fresh, now, i)); who.push(t.agent);
    }
    return { agent: [...new Set(who)].length === 1 ? who[0] : 'frontdesk', text: [...new Set(says)].join('\n\n') };
  }

  async toStaff(agent, msg, reason, i) {
    await this.call(agent, 'hand_over', msg.customer_id, `${reason}\nThey wrote: ${msg.body}`, false, `m${msg.id}:staff:${i}`);
    this.onStep({ agent, did: `Passed to staff: ${reason}` });
    return 'I have passed this to our staff, and a person will reply soon.';
  }

  async split(msg, file, now) {
    const prompt = `You are the front desk of a ${this.biz.group}. Split the customer's new message into separate jobs for these agents. Do not do the jobs.
- booking: a new visit, or choosing one of the times offered for a new visit
- changes: move or cancel a visit they already have, or choosing one of the times offered for a move
- waitlist: join or leave the waitlist, ask for an earlier time if one comes up, or say yes or no to a time we are holding
- refunds: money back, or a reason why a missed or late-cancelled visit should be refunded
- staff: medical questions, complaints, prices, requests for a person, anything else
- nothing: only thanks or a confirmation that needs no action
Most messages are one job. Moving a visit is one job for changes, not a cancel and a new booking. A normal refund after cancelling is automatic, so "cancel it and refund me" is one job for changes.
In "ask", copy the customer's own words about that job, with the ${this.biz.patient}'s name. Do not add dates, hours or anything they did not say.

${calendar(now)}${named(msg, now)}
${this.L(fileText(file))}
${talk(msg.history)}

New message from the customer: ${JSON.stringify(msg.body)}

Answer with JSON only: {"tasks":[{"agent":"...","ask":"..."}]}`;
    const r = await this.ask(prompt, DESK.split);
    let tasks = (Array.isArray(r?.tasks) ? r.tasks : []).filter(t => DESK.split.properties.tasks.items.properties.agent.enum.includes(t?.agent)).slice(0, 4).map(t => ({ agent: t.agent, ask: String(t.ask ?? msg.body) }));
    if (!tasks.length) tasks = [{ agent: 'staff', ask: 'The front desk could not read this message.' }];
    if (tasks.some(t => t.agent !== 'nothing')) tasks = tasks.filter(t => t.agent !== 'nothing');
    this.onStep({ agent: 'frontdesk', did: tasks.map(t => `${t.agent}: ${t.ask}`).join(' | ') });
    return tasks;
  }

  async work(agent, ask, msg, file, now, i) {
    const all = [...new Set(Object.values(AGENTS).flatMap(a => a.tools))], spec = AGENTS[agent] ?? { tools: all, job: 'You run the whole booking desk of a vet clinic group. Do everything the customer asks, one step at a time. When all of it is done, use finish.\n' + Object.values(AGENTS).map(a => a.job).join('\n') };
    const names = agent === 'all' ? [...all, 'finish'] : spec.tools;
    const said = [...msg.history.filter(h => h.from === 'customer').slice(-2).map(h => h.text), msg.body].join('\n');
    const head = `You are the ${agent === 'all' ? 'booking desk' : agent + ' agent'} of a ${this.biz.group}. ${this.L(spec.job)}

Tools:
${toolText(names.filter(n => n !== 'finish'), this.L)}${agent === 'all' ? '\n- finish: everything the customer asked for has been handled. args: {}' : ''}

${clinicText(this.clinic)}
${calendar(now)}${named(msg, now)}

${this.L(fileText(file))}
${talk(msg.history)}

Customer's new message: ${JSON.stringify(msg.body)}
${agent === 'all' ? '' : `Your job: ${ask}\n`}
Answer with one JSON object only: {"tool":"...","args":{...}}`;
    const done = [], notes = []; let found = [], query = null, tries = 0;
    const schema = stepSchema(names.filter(n => n !== 'finish'), this.L); if (agent === 'all') schema.anyOf.push({ type: 'object', properties: { tool: { const: 'finish' }, args: { type: 'object', properties: {}, additionalProperties: false } }, required: ['tool', 'args'], additionalProperties: false });
    for (; tries < (agent === 'all' ? 10 : 6); tries++) {
      const step = await this.ask(head + (notes.length ? '\n\nSteps so far:\n' + notes.join('\n') + '\n\nNext step:' : ''), schema);
      const tool = step?.tool, a = { ...step?.args };
      a.vet ??= a[this.biz.provider]; a.pet ??= a[this.biz.patient];      // back to the names the code uses
      if (!names.includes(tool)) { notes.push(`- ${JSON.stringify(tool)} is not one of your tools.`); continue; }
      if (tool === 'finish') break;
      const r = await this.run(agent, tool, a, { msg, ask, file, now, said, found, query, i, tries });
      if (r.found) { found = r.found; query = r.query; }
      this.onStep({ agent, tool, args: a, did: r.note });
      notes.push(`- ${JSON.stringify({ tool, args: a })} -> ${r.note}`);
      if (r.say) { done.push(r.say); if (agent !== 'all' ? true : ['ask', 'offer_times'].includes(tool)) return done.join('\n\n'); }
    }
    if (done.length) return done.join('\n\n');
    return this.toStaff(agent === 'all' ? 'booking' : agent, msg, 'The agent could not finish this.', `${i}:stuck`);
  }

  async run(agent, tool, a, c) {
    const roleFor = { find_times: 'booking', book: 'booking', move: 'changes', cancel: 'changes', join: 'waitlist', leave: 'waitlist', accept_offer: 'waitlist', decline_offer: 'waitlist', refund_status: 'refunds', ask_exception: 'refunds' };
    const as = agent === 'all' ? roleFor[tool] ?? 'booking' : agent, id = c.msg.customer_id;
    const no = (r, hint = '') => r.why === 'needs_staff' ? null : { note: `Not done: ${this.L(SORRY[r.why] ?? r.why)}. ${hint}` };
    const service = this.clinic.services.find(s => s.id === String(a.service ?? '').toLowerCase() || s.name.toLowerCase() === String(a.service ?? '').toLowerCase());
    let vet = null; const who = String(a.vet ?? '').trim().toLowerCase().replace(/^dr\.? /, ''); vet = who ? this.clinic.staff.find(s => s.name.toLowerCase() === who || s.name.toLowerCase().split(' ')[0] === who.split(' ')[0]) : null;
    if (who && !vet && !['any', 'anyone', 'none', 'empty'].includes(who)) return { note: `No one here is called ${a.vet}.` };
    const place = String(a.clinic ?? '').trim().toLowerCase(), clinic = place ? this.clinic.clinics.find(x => x.name.toLowerCase() === place) : null;
    // A vet or clinic only counts if the customer named it, or it is the one they already have and they want the same.
    const same = /\bsame (vet|person|doctor|clinic|place)\b/i.test(c.msg.body), asked = n => same || new RegExp(`\\b${n.split(' ')[0]}\\b`, 'i').test(c.said + '\n' + (c.msg.history.filter(h => h.from === 'clinic').at(-1)?.text ?? ''));
    const wishVet = vet && asked(vet.name) ? vet : null, wishClinic = clinic && asked(clinic.name) ? clinic : null, [earliest, latest] = hoursIn(c.msg.body, hm(a.earliest), hm(a.latest));
    const petName = String(a.pet ?? '').trim().toLowerCase(), own = c.file.name.split(' ')[0].toLowerCase(), pet = c.file.pets.find(p => p.name.toLowerCase() === petName)
      // At the dentist, "me" is the customer's own record.
      ?? (this.biz.self && (['', 'me', 'myself', 'self', 'the customer', 'customer', 'i'].includes(petName) || petName.split(' ')[0] === own) ? c.file.pets.find(p => p.name.toLowerCase() === own) : undefined);
    const b = c.file.bookings.find(x => x.id === Number(a.booking));
    const chosen = start => {          // did the customer really choose this time?
      const m = +start.slice(11, 13) * 60 + +start.slice(14, 16), last = [...c.msg.history].reverse().find(h => h.from === 'clinic')?.text ?? '', offered = last.includes(sayWhen(start));
      if (timesIn(c.msg.body).has(m)) return true;
      if (leavesItToUs(c.msg.body) && !choosing(c.msg)) return start === c.found[0]?.start;
      return offered && (isYes(c.msg.body) || /\b(first|second|third|last|1st|2nd|3rd|middle|earlier|later|that|morning|afternoon|mon|tue|wed|thu|fri)\w*\b/i.test(c.msg.body)) || (timesIn(c.said).has(m) && !timesIn(c.msg.body).size);
    };
    switch (tool) {
      case 'find_times': {
        if (!service) return { note: `Unknown service. Use one of: ${this.clinic.services.map(s => s.id).join(', ')}.` };
        const today = c.now.slice(0, 10), [from, to] = spanFor(c.ask, c.msg.body, c.now, day(a.from_date) ?? today, day(a.to_date) ?? day(a.from_date) ?? today);
        const q = { service: service.id, vet: wishVet, clinic: wishClinic, from: from < today ? today : from, to: to < from ? from : to, earliest, latest };
        let list = await this.call(as, 'find_times', id, q.service, q.from, q.to, wishVet?.id ?? null, wishClinic?.id ?? null, q.earliest, q.latest), wider = '';
        if (!list.length && (q.earliest || q.latest)) { list = await this.call(as, 'find_times', id, q.service, q.from, q.to, wishVet?.id ?? null, wishClinic?.id ?? null, null, null); if (list.length) wider = 'Nothing at those hours. Other hours on those days: '; }
        // Show the model the times near what the customer said, not just the first ones in the list.
        const want = timesIn(c.msg.body), near = list.filter(t => want.has(+t.start.slice(11, 13) * 60 + +t.start.slice(14, 16))), show = [...new Set([...near, ...pick(list), ...list])].slice(0, 12).sort((x, y) => x.start < y.start ? -1 : 1);
        return { found: list, query: { ...q, wider: !!wider }, note: list.length ? `${wider}${list.length} free: ${show.map(t => `${t.start} ${t.vet} (${t.clinic})`).join('; ')}${list.length > show.length ? '; ...' : ''}` : `Nothing is free for ${service.id} then.` };
      }
      case 'offer_times': {
        if (!c.query) return { note: 'Use find_times first.' };
        if (c.found.length && !c.query.wider && leavesItToUs(c.msg.body) && !choosing(c.msg) && c.tries < 3) return { note: `The customer left the time to you. Take the first one: ${c.found[0].start} with ${c.found[0].vet}.` };
        const s = this.clinic.services.find(x => x.id === c.query.service).name.toLowerCase();
        if (!c.found.length) return { note: 'Told the customer nothing is free.', say: `I could not find a free ${s} for those days. Would you like to go on the waitlist, or try other days?` };
        return { note: 'Sent the choices.', say: `${c.query.wider ? `Nothing is free for a ${s} at those hours, but these are:` : `These times are free for a ${s}:`}\n${pick(c.found).map(t => `• ${sayWhen(t.start)} with ${t.vet}, ${t.clinic}`).join('\n')}\nWhich would you like?` };
      }
      case 'book': case 'move': {
        if (tool === 'book' && !pet) return { note: `Unknown ${this.biz.patient}. This customer has: ${c.file.pets.map(p => p.name).join(', ')}.` };
        if (tool === 'book' && !service) return { note: 'Unknown service.' };
        if (tool === 'move' && !b) return { note: 'No visit with that number.' };
        // "Any time" means the first free time. Code takes it, so the model cannot pick a worse one.
        const first = leavesItToUs(c.msg.body) && !choosing(c.msg) && !timesIn(c.msg.body).size ? c.found[0] : null;
        if (first) { vet = this.clinic.staff.find(s => s.id === first.staff_id); a.start = first.start; }
        if (tool === 'move') { const fit = meant(c, false); if (fit.say) return fit; if (!fit.ids.includes(b.id)) return { note: `Refused: the customer's words fit visit ${fit.ids.join(' or ')}, not ${b.id}.` }; }
        if (!vet || !/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(a.start ?? '')) return { note: this.L('Give a vet and a start copied from find_times.') };
        const wasOffered = ([...c.msg.history].reverse().find(h => h.from === 'clinic')?.text ?? '').includes(`${sayWhen(a.start)} with ${vet.name}`);
        if (!wasOffered && !c.found.length) return { note: 'Use find_times first.' };
        if (!wasOffered && !c.found.some(t => t.start === a.start && t.staff_id === vet.id)) return { note: `Refused: ${vet.name} is not free at ${a.start} in the list just found. Copy a time from it.` };
        if (!chosen(a.start)) return { note: 'Refused: the customer has not chosen this time. Use offer_times.' };
        const r = tool === 'book' ? await this.call(as, 'book', id, pet.id, service.id, vet.id, a.start, `m${c.msg.id}:${c.i}:${pet.id}:${service.id}`) : await this.call(as, 'move_booking', id, b.id, vet.id, a.start);
        if (!r.ok) return no(r, 'Find times again and offer what is free.') ?? { note: `Needs staff: ${r.note}`, say: await this.toStaff(as, c.msg, `Wants to ${tool} ${tool === 'move' ? `visit ${b.id} (${b.pet})` : `a ${service.name.toLowerCase()} for ${pet.name}`} to ${sayWhen(a.start)}: ${r.note}.`, `${c.i}:rule`) };
        const k = r.booking;
        return { note: `Done: ${k.pet} ${k.start} with ${k.vet}.`, say: tool === 'book' ? `Booked: ${k.service.toLowerCase()} for ${k.pet}, ${k.when} with ${k.vet} at ${k.clinic}. ${k.price} has been charged to your card on file.` : `Moved: ${k.pet}'s ${k.service.toLowerCase()} is now ${k.when} with ${k.vet} at ${k.clinic}. Your old time has been released.` };
      }
      case 'cancel': {
        if (!b) return { note: 'No visit with that number.' };
        const asked = WHICH.test([...c.msg.history].reverse().find(h => h.from === 'clinic')?.text ?? '');
        if (!wantsCancel(c.msg.body) && !asked) return { note: 'Refused: the customer did not ask to cancel. Ask them.' };
        const fit = b.status === 'cancelled' ? { ids: [b.id] } : meant(c, true); if (fit.say) return fit; if (!fit.ids.includes(b.id)) return { note: `Refused: the customer's words fit visit ${fit.ids.join(' or ')}, not ${b.id}.` };
        if (!wantsCancel(c.ask) && /\b(move|moving|resched\w*|change|shift|push)\b/i.test(c.ask)) return { note: 'Refused: this job is to move a visit, not cancel it. Use find_times, then move.' };
        const r = await this.call(as, 'cancel_booking', id, b.id);
        return r.ok ? { note: `Done: visit ${b.id} cancelled.`, say: `Cancelled: ${r.booking.pet}'s ${r.booking.service.toLowerCase()} on ${r.booking.when}. We will message you about the refund.` } : no(r);
      }
      case 'join': {
        if (!pet) return { note: `Unknown ${this.biz.patient}. This customer has: ${c.file.pets.map(p => p.name).join(', ')}.` };
        if (!service) return { note: 'Unknown service.' };
        const from = day(a.from_date) ?? c.now.slice(0, 10), to = day(a.to_date) ?? addDays(from, 14), days = weekdaysIn(c.msg.body) ?? (Array.isArray(a.weekdays) ? a.weekdays : []).filter(d => d >= 1 && d <= 7), swap = Number(a.instead_of) || null;
        const r = await this.call(as, 'join_waitlist', id, pet.id, service.id, wishVet?.id ?? null, wishClinic?.id ?? null, from, to < from ? from : to, earliest, latest, days.length ? days : null, swap, `m${c.msg.id}:${c.i}:wait`);
        if (!r.ok) return no(r);
        const hours = earliest && latest ? `, starting between ${clock(' ' + earliest)} and ${clock(' ' + latest)}` : earliest ? `, from ${clock(' ' + earliest)}` : latest ? `, starting by ${clock(' ' + latest)}` : '';
        return { note: 'Joined the waitlist.', say: `${pet.name} is on the waitlist for a ${service.name.toLowerCase()}${wishVet ? ` with ${wishVet.name}` : ''}${wishClinic ? ` at ${wishClinic.name}` : ''}, ${sayDay(from)}${to > from ? ` to ${sayDay(to)}` : ''}${days.length ? `, ${days.map(d => ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'][d - 1]).join(' and ')} only` : ''}${hours}.${swap ? ' You keep your current time until you accept an earlier one.' : ''} We will message you when a time opens up.` };
      }
      case 'leave': { const r = await this.call(as, 'leave_waitlist', id); return r.ok ? { note: 'Left the waitlist.', say: 'You are off the waitlist.' } : no(r); }
      case 'accept_offer': {
        if (!isYes(c.msg.body) && /\b(no|not|can'?t|don'?t)\b/i.test(c.msg.body)) return { note: 'Refused: the customer did not say yes.' };
        const r = await this.call(as, 'answer_offer', id, true);
        if (r.why === 'offer_expired' || r.why === 'no_offer') return { note: SORRY[r.why], say: 'Sorry, that time is no longer being held for you. You are still on the waitlist, and we will message you about the next one.' };
        const k = r.booking; return { note: 'Accepted.', say: r.from ? `Moved: ${k.pet}'s ${k.service.toLowerCase()} is now ${k.when} with ${k.vet} at ${k.clinic}. Your old time has been released.` : `Booked: ${k.service.toLowerCase()} for ${k.pet}, ${k.when} with ${k.vet} at ${k.clinic}. ${k.price} has been charged to your card on file.` };
      }
      case 'decline_offer': { const r = await this.call(as, 'answer_offer', id, false); return r.ok ? { note: 'Declined.', say: 'No problem, we have let that time go. You are still on the waitlist.' } : no(r); }
      case 'refund_status': {
        if (!b) return { note: 'No visit with that number.' };
        const r = await this.call(as, 'refund_status', id, b.id); if (!r.ok) return no(r);
        return { note: `Paid ${r.paid}, refunded ${r.refunded}.`, say: `${r.booking.pet}'s ${r.booking.service.toLowerCase()} on ${r.booking.when}: you paid ${r.paid} and we have refunded ${r.refunded}.${r.waiting_for_staff ? ' The rest is waiting for a check by our staff.' : ''}` };
      }
      case 'ask_exception': {
        if (!b) return { note: 'No visit with that number.' };
        const r = await this.call(as, 'ask_exception', id, b.id, String(a.reason ?? '') || c.msg.body); if (!r.ok) return no(r);
        return { note: `Sent to staff for approval: ${r.amount}.`, say: `I have asked our staff to look at a refund of ${r.amount} for ${r.booking.pet}'s visit on ${r.booking.when}. They will decide and let you know.` };
      }
      case 'ask': {
        const q = String(a.question ?? '').trim();
        if (!q) return { note: 'Empty question.' };
        // The model's own words reach the customer only here, so they may not contain facts or claims.
        if (/\$|\b(booked|cancelled|canceled|moved|refunded|confirmed)\b(?![^?]*\?)/i.test(q) || q.length > 240) return { note: 'Refused: ask one short question, without prices or claims about what has been done.' };
        return { note: 'Asked the customer.', say: q };
      }
      case 'staff': return { note: 'Passed to staff.', say: await this.toStaff(as, c.msg, String(a.reason ?? 'Needs a person.'), c.i) };
    }
  }
}
const clock = s => { const h = +s.slice(-5, -3), m = s.slice(-2); return `${h % 12 || 12}:${m}${h < 12 ? 'am' : 'pm'}`; };
const sayDay = d => new Date(d + 'T00:00Z').toLocaleDateString('en-NZ', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', '');
const sayWhen = s => `${sayDay(s.slice(0, 10))} at ${clock(s)}`;

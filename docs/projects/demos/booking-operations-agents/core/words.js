// Plain checks on what the customer actually wrote. The model can't talk its way past these.
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };

// Every clock time in a text, as minutes. "3" or "half past 3" without am/pm gives both readings that fall in opening hours.
export function timesIn(text) {
  const out = new Set(), t = ' ' + text.toLowerCase().replace(/[–—]/g, '-') + ' ';
  const add = (h, m, ap) => {
    if (h > 23 || m > 59) return;
    if (ap) out.add((h % 12 + (ap[0] === 'p' ? 12 : 0)) * 60 + m);
    else if (h > 12 || h === 0) out.add(h * 60 + m);
    else for (const x of [h % 12, h % 12 + 12]) if (x >= 7 && x < 19) out.add(x * 60 + m);
  };
  for (const m of t.matchAll(/\b(\d{1,2})[:.](\d{2})\s*(am|pm|a\.m|p\.m)?/g)) add(+m[1], +m[2], m[3]);
  for (const m of t.matchAll(/(?<![:.\d$#])\b(\d{1,2})\s*(am|pm|a\.m|p\.m|o'?clock)/g)) add(+m[1], 0, m[2][0] === 'o' ? null : m[2]);
  for (const m of t.matchAll(/\b(?:at|for|to|around|about|the)\s+(\d{1,2})(?![\d:.]|\s*(?:am|pm|a\.m|p\.m|th|st|nd|rd|days?|weeks?|months?|years?|dogs?|cats?|feb|mar))\b/g)) add(+m[1], 0);
  const word = Object.keys(NUM).join('|');
  for (const m of t.matchAll(new RegExp(`\\bhalf past (${word}|\\d{1,2})\\s*(am|pm)?`, 'g'))) add(NUM[m[1]] ?? +m[1], 30, m[2]);
  for (const m of t.matchAll(new RegExp(`\\bquarter (past|to) (${word}|\\d{1,2})\\s*(am|pm)?`, 'g'))) { const h = NUM[m[2]] ?? +m[2]; m[1] === 'past' ? add(h, 15, m[3]) : add(h - 1 || 12, 45, m[3]); }
  for (const m of t.matchAll(new RegExp(`\\b(?:at|for|to|around|about) (${word})\\b(?! (?:dogs?|cats?|pets?|days?|weeks?))\\s*(am|pm|thirty)?`, 'g'))) add(NUM[m[1]], m[2] === 'thirty' ? 30 : 0, m[2] === 'thirty' ? null : m[2]);
  if (/\b(noon|midday)\b/.test(t)) out.add(720);
  return out;
}
export const leavesItToUs = t => /\b(any ?time|anything|whatever|whichever|earliest|first (free|available|one|thing|slot|time)|soonest|as soon as|next (free|available|opening)|don'?t mind|you (pick|choose)|asap)\b/i.test(t);
export const wantsCancel = t => /\b(cancel\w*|call(ing)? (it |that |this )?off|can(no|')?t (make|come|do)|cant (make|come)|won'?t (be able|make|be coming|need)|no longer (need|want|coming)|don'?t need|not coming|unable to|drop (the|my|his|her)|forget (the|about)|scrap|get rid of)\b/i.test(t);
export const isYes = t => /\b(yes|yep|yeah|yup|sure|ok|okay|please do|go ahead|sounds good|perfect|great|that works|works for (me|us)|book it|take it|i'?ll take|we'?ll take|love (it|to)|āe|ae|sweet as)\b/i.test(t);

// Signs that a pet needs a person right now. This runs before any model and always wins. Better too many than too few.
const ALARM = [/\b(can'?t|cannot|not|isn'?t|struggling to|trouble|hard to|difficulty|stopped)\s+(breath\w*|breathing)/i, /\bchok(ing|ed)\b/i, /\b(seizure|(?:is|was|been|started|keeps) fitting(?! (?:a|an|the|in|for)\b)|convuls\w+|collaps\w+|unconscious|unresponsive|won'?t wake)\b/i,
  /\b(hit|run over|knocked down) by (a|the) (car|truck|ute|van|bike|bus)\b/i, /\b(poison\w*|antifreeze|rat bait|slug bait|snail bait|karaka)\b/i,
  /\b(ate|eaten|eating|swallowed|got into)\b[^.!?]{0,50}\b(chocolate|grapes?|raisins?|xylitol|onions?|lil(y|ies)|ibuprofen|panadol|paracetamol|pills?|tablets|battery|bait|sock|needle|string|toy|stone|bone)\b/i,
  /\b(bleeding|blood)\b[^.!?]{0,30}\b(won'?t stop|not stopping|heavily|badly|everywhere|a lot|lots|pouring)\b/i, /\bblood (everywhere|pouring)\b/i,
  /\b(can'?t|cannot|unable to|not able to|hasn'?t been able to|straining to) (pee|wee|urinate)\b/i, /\b(belly|stomach|tummy)\b[^.!?]{0,20}\b(swollen|bloated|hard)\b/i, /\b(emergency|dying)\b/i, /\b(pale|blue|white) gums\b/i];
export const isUrgent = (t, more = []) => [...ALARM, ...more].some(r => r.test(t));

// Days the customer named, worked out by code because small models are poor at it. "Friday" is the next one to come; "next Friday" is the one in the week after this.
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function daysIn(text, now) {
  const today = Date.parse(now.slice(0, 10) + 'T00:00Z'), iso = n => new Date(today + n * 864e5).toISOString().slice(0, 10), w = new Date(today).getUTCDay(), t = text.toLowerCase(), out = new Map();
  const put = (k, v) => { if (!out.has(k)) out.set(k, v); }, mon = 1 - (w || 7);
  if (/\b(today|this (morning|afternoon|arvo|evening)|tonight)\b/.test(t)) put('today', iso(0));
  if (/\b(tomorrow|tmrw|tmr)\b/.test(t.replace(/day after tomorrow/g, ''))) put('tomorrow', iso(1));
  if (/day after tomorrow/.test(t)) put('the day after tomorrow', iso(2));
  if (/\bthis week\b/.test(t)) put('this week', `${iso(0)} to ${iso(mon + 4)}`);
  if (/\bnext week\b/.test(t)) put('next week', `${iso(mon + 7)} to ${iso(mon + 11)}`);
  const weekOn = t.replace(/\b((?:sun|mon|tues|wednes|thurs|fri|satur)day) next week\b/g, 'next $1');
  if (weekOn !== t) return daysIn(weekOn, now);
  for (const m of t.matchAll(/\b(next |this )?(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?\b(?!s\b)(?!,? (?:the )?\d{1,2}(?:st|nd|rd|th|,? (?:of )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)))/g)) {
    const d = DAYS.indexOf(m[2].slice(0, 3)), near = (d - w + 7) % 7 || 7;
    put(m[0], iso(m[1] === 'next ' ? mon + 7 + (d + 6) % 7 : near));
  }
  for (const m of t.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?(?: of)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/g)) {
    const y = +now.slice(0, 4), d = new Date(Date.UTC(y, MONTHS.indexOf(m[2]), +m[1])); if (d < today) d.setUTCFullYear(y + 1); put(m[0], d.toISOString().slice(0, 10));
  }
  return [...out];
}
// Hours only count if the customer spoke about hours.
export function hoursIn(text, earliest, latest) {
  const t = text.toLowerCase(), am = /\b(mornings?|before lunch)\b/.test(t), pm = /\b(afternoons?|arvos?|after lunch)\b/.test(t), limit = /\b(before|after|until|till|between|from|by|past|later than|earlier than|up to)\b/.test(t) && timesIn(t).size;
  if (limit) return [earliest, latest];
  if (am && !pm) return ['09:00', '12:00'];
  if (pm && !am) return ['12:30', '17:00'];
  return timesIn(t).size ? [earliest, null] : [null, null];
}

// Keeps a search on the day the customer named for this job, whatever dates the model gave.
// Words such as "before Monday" or "the week after" need judgement, so there the model's dates stand.
export function spanFor(job, message, now, from, to) {
  const text = daysIn(job, now).length ? job : message, days = daysIn(text, now).map(([, v]) => v.split(' to ')).map(([a, b]) => [a, b ?? a]);
  if (!days.length || /\b(before|after(?!noon| lunch)|until|till|by|from|since|between|later|sooner|earlier|onwards?|or later|week of|day after)\b/i.test(text)) return [from, to];
  if (days.length === 1) return from >= days[0][0] && to <= days[0][1] ? [from, to] : days[0];
  return days.some(([a, b]) => from >= a && to <= b) ? [from, to] : [days.map(d => d[0]).sort()[0], days.map(d => d[1]).sort().at(-1)];
}

// "Only Tuesdays or Thursdays" as days of the week, 1 = Monday. Null when the customer did not say it that way.
export function weekdaysIn(text) {
  const t = text.toLowerCase(), names = ['mon', 'tues', 'wednes', 'thurs', 'fri', 'satur', 'sun'], said = names.map((n, i) => ({ n, d: i + 1 })).filter(x => new RegExp(`\\b${x.n}days\\b`).test(t) || (/\bonly\b/.test(t) && new RegExp(`\\b${x.n}day\\b`).test(t)));
  return said.length && !/\b(not|except|but|never)\b/.test(t) ? said.map(x => x.d) : null;
}

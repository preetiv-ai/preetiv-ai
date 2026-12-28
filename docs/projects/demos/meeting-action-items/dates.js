// Finds a deadline in a sentence and works out the calendar date.
// Numeric dates are read day first, as in New Zealand.
(() => {
  const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, couple: 2 };

  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const toISO = (d) => d.toISOString().slice(0, 10);
  const plus = (d, n) => new Date(d.getTime() + n * 864e5);
  const make = (y, m, d) => { const x = new Date(Date.UTC(y, m, d)); return x.getUTCMonth() === m && x.getUTCDate() === d ? x : null; };
  const endOfMonth = (d, add = 0) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + add + 1, 0));
  const weekday = (base, name) => plus(base, ((DAYS.indexOf(name) - base.getUTCDay() + 7) % 7) || 7);
  const mondayOf = (d) => plus(d, -((d.getUTCDay() + 6) % 7));
  const friday = (base, weeks = 0) => { const f = plus(mondayOf(base), 4 + 7 * weeks); return f < base ? plus(f, 7) : f; };
  // A date said without a year means the next time it comes round.
  const upcoming = (base, m, d) => { const x = make(base.getUTCFullYear(), m, d); return x && x < base ? make(base.getUTCFullYear() + 1, m, d) : x; };

  const DAY = `(${DAYS.join('|')})`;
  const MONTH = `(${MONTHS.map((m) => `${m}|${m.slice(0, 3)}`).join('|')}|sept)`;
  const month = (s) => MONTHS.findIndex((m) => m.startsWith(s.toLowerCase().slice(0, 3)));
  const PART = '(?:\\s+(?:morning|afternoon|evening|night|lunchtime|lunch))?';
  const COUNT = '(\\d{1,2}|an?|one|two|three|four|five|six|seven|eight|nine|ten|(?:a )?couple(?: of)?)';
  const count = (s) => Number(s) || NUMBERS[s.toLowerCase().replace(/^a (?=couple)/, '').replace(/ of$/, '')];

  // Most specific first: a later pattern can't reuse text an earlier one took.
  const RULES = [
    [/\b(\d{4})-(\d{2})-(\d{2})\b/, (b, m) => make(+m[1], +m[2] - 1, +m[3])],
    [/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/, (b, m) => make(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1])],
    [`(?:${DAY},?\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b(?:,?\\s+(\\d{4}))?`, (b, m) => (m[4] ? make(+m[4], month(m[3]), +m[2]) : upcoming(b, month(m[3]), +m[2]))],
    [`(?:${DAY},?\\s+)?${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`, (b, m) => (m[4] ? make(+m[4], month(m[2]), +m[3]) : upcoming(b, month(m[2]), +m[3]))],
    [`(?:${DAY},?\\s+)?the\\s+(\\d{1,2})(?:st|nd|rd|th)\\b`, (b, m) => make(b.getUTCFullYear(), b.getUTCMonth() + (+m[2] < b.getUTCDate() ? 1 : 0), +m[2]) ?? make(b.getUTCFullYear() + 1, 0, +m[2])],
    [/\b(\d{1,2})\/(\d{1,2})\b(?!\/)/, (b, m) => upcoming(b, +m[2] - 1, +m[1])],
    [`${DAY}\\s+week\\b`, (b, m) => plus(weekday(b, m[1].toLowerCase()), 7)],
    [`next\\s+${DAY}${PART}`, (b, m) => plus(mondayOf(b), 7 + ((DAYS.indexOf(m[1].toLowerCase()) + 6) % 7))],
    [/\b(?:(?:the )?(?:end|close) of (?:the |this )?(?:day|play|business)|eod|cob)\b(?! (?:on )?(?:mon|tue|wed|thu|fri|sat|sun|tom))(?: today)?/, (b) => b],
    [`(?:this\\s+|(?:end of day|eod|cob|close of business)\\s+(?:on\\s+)?)?${DAY}${PART}`, (b, m) => weekday(b, m[1].toLowerCase())],
    [`(?:(?:end of day|eod|cob|close of business)\\s+)?tomorrow${PART}`, (b) => plus(b, 1)],
    [/\b(?:the )?end of (?:the |this )?week\b|\bthis week\b|\beow\b/, (b) => friday(b)],
    [/\b(?:the )?end of next week\b/, (b) => friday(b, 1)],
    [/\b(?:early|sometime|mid) next week\b/, (b) => friday(b, 1)],
    [/\bnext week\b/, (b) => friday(b, 1)],
    [/\b(?:the )?end of (?:the |this )?month\b|\bthis month\b|\beom\b/, (b) => endOfMonth(b)],
    [/\b(?:the )?(?:end of )?next month\b/, (b) => endOfMonth(b, 1)],
    [`(?:the )?end of ${MONTH}\\b`, (b, m) => { const y = b.getUTCFullYear(), k = month(m[1]); const x = new Date(Date.UTC(y, k + 1, 0)); return x < b ? new Date(Date.UTC(y + 1, k + 1, 0)) : x; }],
    [`(?:in|within)\\s+(?:the next\\s+)?${COUNT}\\s+(day|week|month|fortnight)s?(?:'?\\s+time)?\\b`, (b, m) => { const n = count(m[1]); return m[2].toLowerCase() === 'month' ? new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + n, b.getUTCDate())) : plus(b, n * { day: 1, week: 7, fortnight: 14 }[m[2].toLowerCase()]); }],
    [/\b(?:later |first thing )?today\b|\btonight\b|\bthis (?:morning|afternoon|evening|arvo)\b|\bright after (?:this|the) (?:call|meeting)\b|\b(?:(?:straight|right) )?after this\b(?=\s*(?:[,.!?]|$))|\b(?:right now|right away|straight away|immediately)\b|\b(?:after|before|at) lunch(?:time)?\b|\bnow\b(?=\s*[.!]?\s*$)/, (b) => b],
    // Real deadlines with no calendar date in the transcript.
    [/\bbefore (?:the |our )?(?:next (?:meeting|sprint|call|session|catch-?up|stand-?up)|launch|release|go-?live|demo|board meeting|workshop|review)\b|\basap\b|\bas soon as possible\b/, () => null],
  ].map(([re, fn]) => [typeof re === 'string' ? new RegExp(`\\b${re}`, 'gi') : new RegExp(re.source, 'gi'), fn]);

  const LEAD = /(?:^|[\s,(])((?:(?:due|done|ready|finished)\s+)?(?:by|before|until|till|no later than|on|due|to|for|at|from|since|last|of|every|around)?\s*)$/i;

  // Every date mentioned as { text, index, date, by }.
  function findDates(sentence, base) {
    const day = typeof base === 'string' ? parseISO(base) : base;
    const taken = [], found = [];
    for (const [re, fn] of RULES) {
      for (const m of sentence.matchAll(re)) {
        const start = m.index, end = start + m[0].length;
        if (taken.some(([a, b]) => start < b && end > a)) continue;
        taken.push([start, end]);
        if (/^['’]s\b/.test(sentence.slice(end))) continue; // "Friday's workshop"
        const lead = sentence.slice(0, start).match(LEAD)?.[1] ?? '';
        const word = lead.trim().toLowerCase();
        if (/^(from|since|last|every|of)$/.test(word)) continue;
        const open = /^(?:\s*$|\s*[,.;!?)]|\s+(?:and|so|if|at|to|then|or|please|with|for|when|because|but|latest|instead|okay|ok|is|works)\b)/i.test(sentence.slice(end));
        // "the Friday report" names a thing, it does not set a deadline.
        if (!word && !open && !/^(next|this|tomorrow|today|end|the end|in|within|tonight|right|straight|after|now|before|at|immediately)/i.test(m[0]) && start > 0) continue;
        const date = fn(day, m);
        if (date === undefined) continue;
        const by = /\b(by|before|due|until|till|no later than)\b/.test(word) || /^before|asap|as soon/i.test(m[0]);
        found.push({ text: (/^(for|to|at|around)$/.test(word) ? m[0] : lead.trimStart() + m[0]).trim(), index: start - (/^(for|to|at|around)$/.test(word) ? 0 : lead.trimStart().length), date: date && toISO(date), by, event: word === 'for' || word === 'to' });
      }
    }
    return found.sort((a, b) => a.index - b.index);
  }

  // The deadline of a sentence: "by ..." wins over a plain date.
  function findDue(sentence, base) {
    const all = findDates(sentence, base).filter((d) => !d.event);
    return all.find((d) => d.by) ?? all.at(-1) ?? null;
  }

  globalThis.MeetingDates = { findDates, findDue, parseISO, toISO, MONTH, month, make };
})();

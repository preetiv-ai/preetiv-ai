// Transcript segments in, structured notes out. No model or key needed.
//   buildNotes([{ start, end, text, speaker? }], { date: '2026-02-10' })
// Action items come from ../index.js. This file adds decisions, questions and
// key lines, and gives every entry the same shape: text plus where it was said.
import { extractActionItems } from '../index.js';

const { parseSegments, sentences, tokens } = globalThis.ActionItems;

const DECIDED = [
  /\b(?:we|we've|we have|they|everyone)(?: have| all|'ve)? (?:just )?(?:decided|agreed|settled|chose|chosen)\b(?! to disagree)/i,
  /\b(?:the|our|final) decision (?:is|was)\b/i,
  /\b(?:let's|we'll|we will|we're going to|we are going to|we're) (?:go(?:ing)?|stick(?:ing)?|stay(?:ing)?) (?:with|for|ahead)\b/i,
  /\blet's (?:hold|drop|skip|postpone|delay|cancel|keep|leave|move) (?!on\b)/i,
  /\b(?:is|are|has been|have been) (?:approved|signed off|confirmed)\b/i,
];
const UNDECIDED = /\?$|\b(?:haven't|have not|hasn't|not yet|didn't|never|if we|should we|unless)\b/i;
const SMALL_TALK = /^(?:how are|how's it|can you (?:all )?hear|is that (?:ok|okay|right|fine)|you know|right|okay|any other|anything else|does that make sense)/i;

// Every sentence, with the segment it began in.
function flatten(segments) {
  return parseSegments(segments).turns.flatMap((turn) => {
    let from = 0;
    return sentences(turn.text).map((text) => {
      const at = Math.max(from, turn.text.indexOf(text, from));
      from = at + text.length;
      const mark = turn.marks.findLast((m) => m.at <= at);
      return { text, speaker: turn.speaker, segment: mark.segment, start: mark.start };
    });
  });
}

// The sentences whose words come up most across the meeting, in spoken order.
function keyLines(lines, count) {
  const seen = new Map();
  const words = lines.map((l) => new Set(tokens(l.text).filter((w) => w.length > 3)));
  for (const set of words) for (const w of set) seen.set(w, (seen.get(w) ?? 0) + 1);
  return lines
    .map((line, i) => ({ line, i, size: words[i].size, score: [...words[i]].reduce((s, w) => s + Math.log(seen.get(w)), 0) / Math.sqrt(words[i].size || 1) }))
    .filter((x) => x.size >= 5 && x.line.text.split(' ').length <= 45 && !x.line.text.endsWith('?') && x.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .filter((x, n, all) => all.findIndex((y) => y.line.text === x.line.text) === n) // Whisper can repeat itself
    .slice(0, count)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.line);
}

const place = ({ text, speaker, segment, start }) => ({ text, source: [{ segment, start, speaker: speaker ?? null, quote: text }], checks: [] });

export function buildNotes(segments, { date } = {}) {
  const found = extractActionItems(segments, { date });
  const lines = flatten(segments);
  // "Let's hold the announcement" reads like a task to the extractor.
  const settled = (text) => DECIDED.some((r) => r.test(text)) && !UNDECIDED.test(text);
  const tasks = found.items.filter((x) => x.confidence >= 0.7 || !settled(x.evidence[0].text));
  const asked = new Set(tasks.flatMap((x) => x.evidence.map((e) => `${e.segment}|${e.text}`)));
  const free = lines.filter((l) => !asked.has(`${l.segment}|${l.text}`));
  return {
    method: 'rules',
    date: found.date,
    summary: null,
    key_lines: keyLines(lines, Math.min(5, Math.ceil(lines.length / 12))).map(place),
    decisions: free.filter((l) => settled(l.text)).map(place),
    action_items: tasks.map((x) => ({
      text: x.task, owners: x.owners, due: x.due,
      source: x.evidence.map((e) => ({ segment: e.segment, start: e.start, speaker: e.speaker ?? null, quote: e.text })),
      checks: x.confidence < 0.7 || x.task.split(' ').length > 25 ? ['Low confidence'] : [],
    })),
    questions: free.filter((l) => l.text.endsWith('?') && l.text.split(/\s+/).length >= 5 && !SMALL_TALK.test(l.text)).map(place),
    maybe: found.maybe.map(place),
  };
}

const clock = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '');

export function notesToMarkdown(notes, title = 'Meeting notes') {
  const at = (x) => (x.source[0] && clock(x.source[0].start) ? ` _(${clock(x.source[0].start)})_` : '');
  const check = (x) => (x.checks.length ? ` **Check: ${x.checks.join('; ')}**` : '');
  const list = (heading, rows, line) => (rows.length ? [`## ${heading}`, '', ...rows.map(line), ''] : []);
  const plain = (x) => `- ${x.text}${at(x)}${check(x)}`;
  return [
    `# ${title}`, '', `Date: ${notes.date}`, '',
    ...(notes.summary ? ['## Summary', '', notes.summary, ''] : list('Key lines', notes.key_lines, plain)),
    ...list('Decisions', notes.decisions, plain),
    ...list('Action items', notes.action_items, (x) => `- [ ] ${x.text} (${x.owners.join(' and ') || 'no owner yet'}${x.due ? `, due ${x.due.date ?? x.due.text}` : ''})${at(x)}${check(x)}`),
    ...list(notes.method === 'rules' ? 'Questions asked' : 'Open questions', notes.questions, plain),
  ].join('\n').trimEnd() + '\n';
}

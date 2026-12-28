// The research loop. Code decides what happens and when; the writer (a language model, or the no-model
// fallback) only fills in one step at a time, and code checks what it hands back.
import { HEADS, checkAnswer, contentWords, splitSentences, verdict } from "./support.js";

export const DEFAULTS = { rounds: 2, perSearch: 6, maxQuestions: 4 };

const tidy = (text) => text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\s\u2010-\u2015-]+/g, " ").trim();

// "The most", "the first" and "never" change a claim completely, and small models add them freely.
const STRONG = /\b(?:most|least|first|last|only|never|always|every|none|best|worst|(?:larg|small|high|low|long|short|old|young|earli|lat|fast|great|bigg)est)\b/gi;

/** Judge one sentence against only the quotes and passages it cites. */
async function check(sentence, notes, classify) {
  const cited = sentence.notes.map((id) => notes.get(id));
  const passages = [...new Set(cited.flatMap((n) => [n.quote, n.passage.text]))];
  const known = tidy(passages.join(" "));
  const strong = (sentence.text.match(STRONG) ?? []).filter((w) => !new RegExp(`\\b${w}\\b`, "i").test(known));
  if (strong.length) return { ok: false, reason: `the source does not say "${strong[0].toLowerCase()}"` };
  const head = classify ? HEADS.full : HEADS.lexical;
  const [result] = await checkAnswer(sentence.text.replace(/\s+/g, " "), passages, head, classify);
  if (!result) return { ok: false, reason: "makes no claim" };
  const outcome = verdict(result, head.threshold);
  const reason = outcome === "contradicted" ? "the source says otherwise"
    : result.missing.length ? `not in the source: ${result.missing.slice(0, 6).join(", ")}` : "the source does not say this";
  return { ok: outcome === "supported", score: result.score, reason };
}

const everySentence = (draft) => [...draft.summary, ...draft.sections.flatMap((s) => s.sentences)];

/** Keep only sentences that cite notes which exist, and say each thing once per part of the report. */
function withValidCitations(draft, notes) {
  const once = (sentences) => sentences.filter((s, i) => sentences.findIndex((o) => tidy(o.text) === tidy(s.text)) === i);
  const clean = (sentences) => once(sentences)
    .map((s) => ({ text: s.text.replace(/\s*\[[\dn, ]+\]/g, "").trim(), notes: [...new Set(s.notes)].filter((id) => notes.has(id)) }))
    .filter((s) => s.text && s.notes.length);
  return {
    title: draft.title,
    summary: clean(draft.summary),
    sections: draft.sections.map((s) => ({ heading: s.heading, sentences: clean(s.sentences) })).filter((s) => s.sentences.length),
  };
}

/**
 * Research a question and return a checked report.
 * writer: see writers.js. source: see search.js. classify: optional language-inference model, see nli.js.
 * onEvent receives each step as it happens. signal: an AbortSignal that stops the run.
 */
export async function research(question, { writer, source, classify, signal, onEvent = () => {}, ...options }) {
  const { rounds, perSearch, maxQuestions } = { ...DEFAULTS, ...options };
  const seen = new Map(); // passage id -> passage
  const notes = new Map(); // note id -> { id, quote, passage, part }
  const problems = [];

  const mustStop = (error) => error.fatal || signal?.aborted;

  const search = async (query, part) => {
    signal?.throwIfAborted();
    const found = await source.search(query, perSearch);
    const fresh = found.filter((p) => !seen.has(p.id));
    found.forEach((p) => seen.set(p.id, p));
    onEvent({ type: "search", part, query, passages: found, fresh: fresh.length });
    return found;
  };

  // 1. Look before planning, so the plan can react to what the question turns out to be about.
  const first = await search(question, null);
  const plan = await writer.plan(question, first);
  const parts = plan.questions.slice(0, maxQuestions);
  if (!parts.length) parts.push({ question, query: question });
  onEvent({ type: "plan", title: plan.title, parts });

  // 2. For each part: search, take notes, and search again if something is still missing.
  const gaps = [];
  await Promise.all(parts.map(async (part, index) => {
    const own = [];
    const read = new Set();
    const tried = new Set();
    let answered = false;
    for (let query = part.query; query && !answered && tried.size < rounds && !tried.has(tidy(query));) {
      tried.add(tidy(query));
      try {
        const found = await search(query, index);
        const unread = [...found, ...(tried.size === 1 ? first.slice(0, 2) : [])].filter((p) => !read.has(p.id) && read.add(p.id));
        if (!unread.length) break;
        // Fragments of a word or two are left out. The writer points at numbered sentences and code copies them, so a quote is always word for word.
        let count = 0;
        const passages = unread.map((passage) => ({ ...passage, sentences: splitSentences(passage.text).filter((s) => contentWords(s.text).length > 2).map((s) => ({ number: ++count, text: s.text })) }));
        const reply = await writer.takeNotes({ question, part: part.question, passages, notes: own });
        for (const number of new Set(reply.sentences)) {
          const at = passages.findIndex((p) => p.sentences.some((s) => s.number === number));
          if (at < 0) continue; // a number that was never shown
          const quote = passages[at].sentences.find((s) => s.number === number).text;
          if (!own.some((n) => tidy(n.quote) === tidy(quote))) own.push({ id: 0, quote, passage: unread[at], part: index });
        }
        answered = reply.answered && own.length > 0;
        query = reply.nextQuery;
        onEvent({ type: "notes", part: index, notes: [...own], answered });
      } catch (error) {
        if (mustStop(error)) throw error;
        problems.push(`${part.question}: ${error.message}`);
        break;
      }
    }
    part.notes = own;
    if (!answered) gaps.push(part.question);
  }));
  // The same sentence can turn up under two parts. Number each quote once, in reading order.
  const byQuote = new Map();
  for (const part of parts) for (const note of part.notes ?? []) {
    const key = tidy(note.quote);
    if (byQuote.has(key)) continue;
    note.id = notes.size + 1;
    byQuote.set(key, note);
    notes.set(note.id, note);
  }

  const report = { question, title: plan.title, summary: [], sections: [], gaps, problems, dropped: [], revised: 0, notes: [...notes.values()], passagesRead: seen.size, source: source.name };
  if (!notes.size) {
    onEvent({ type: "done", report });
    return report;
  }

  // 3. Write from the notes alone. The writer never sees the passages again.
  signal?.throwIfAborted();
  let draft = { title: plan.title, summary: [], sections: [] };
  try {
    draft = withValidCitations(await writer.draft({ question, title: plan.title, parts: parts.map((p) => p.question), notes: report.notes, gaps }), notes);
  } catch (error) {
    if (mustStop(error)) throw error;
    problems.push(`Writing: ${error.message}`);
  }
  report.firstDraft = structuredClone(draft);
  onEvent({ type: "draft", draft });

  // 4. Check every sentence against what it cites. Failures get one rewrite, then they are cut.
  const failed = [];
  for (const sentence of everySentence(draft)) {
    signal?.throwIfAborted();
    sentence.check = await check(sentence, notes, classify);
    if (!sentence.check.ok) failed.push(sentence);
    onEvent({ type: "check", sentence });
  }
  if (failed.length) {
    let rewrites = [];
    try {
      rewrites = await writer.revise(failed.map((s) => ({ text: s.text, reason: s.check.reason, notes: s.notes.map((id) => notes.get(id)) })));
    } catch (error) {
      if (mustStop(error)) throw error;
      problems.push(`Rewriting: ${error.message}`);
    }
    for (const [i, sentence] of failed.entries()) {
      const before = sentence.text;
      const text = rewrites[i]?.replace(/<\/?note[^>]*>/g, "").trim();
      if (text && everySentence(draft).some((s) => s.check.ok && tidy(s.text) === tidy(text))) {
        report.dropped.push({ text: before, reason: "once corrected, it repeats another sentence" });
        continue;
      }
      if (text) {
        const again = await check({ text, notes: sentence.notes }, notes, classify);
        if (again.ok) { Object.assign(sentence, { text, check: again, was: before }); report.revised++; continue; }
      }
      report.dropped.push({ text: before, reason: sentence.check.reason });
    }
    onEvent({ type: "revise", revised: report.revised, dropped: report.dropped });
  }
  const kept = (sentences) => sentences.filter((s) => s.check.ok);
  report.title = draft.title || plan.title;
  report.summary = kept(draft.summary);
  report.sections = draft.sections.map((s) => ({ ...s, sentences: kept(s.sentences) })).filter((s) => s.sentences.length);
  // If nothing the writer said held up, the notes still did: show those, word for word.
  if (!report.summary.length && !report.sections.length) {
    report.quotesOnly = true;
    report.summary = report.notes.slice(0, 4).map((n) => ({ text: n.quote, notes: [n.id], check: { ok: true } }));
  }
  onEvent({ type: "done", report });
  return report;
}

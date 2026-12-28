// True if most of the words in `a` are already in one of the other sentences.
const repeats = (a, others) => {
  const mine = [...new Set(words(a))];
  return others.some((o) => { const have = new Set(words(o)); return mine.filter((w) => have.has(w)).length > mine.length * 0.6; });
};

// When a review sentence fails for good, put back a note on the same paper that the critic already passed.
// Each note is used once, and only if the review doesn't say it already. Makes no model calls.
export function refill(sections, notes, say = () => {}) {
  const spare = new Map(notes.map((n) => [n.paper.id, [...n.claims]]));
  const kept = sections.flatMap((s) => s.sentences.map((x) => x.text)).filter(Boolean);
  const take = (id) => {
    const claims = spare.get(id) ?? [];
    const i = claims.findIndex((c) => !repeats(c, kept));
    return i < 0 ? '' : claims.splice(i, 1)[0];
  };
  return sections.map((s) => ({
    heading: s.heading,
    sentences: s.sentences.map(({ before, ...x }) => {
      if (x.text) return x;
      let text = '';
      const id = x.papers.find((p) => (text = take(p)));
      if (!text) return x;
      kept.push(text);
      say('summarizer', 'all', 'replaced', { where: 'review', before, sentence: text, papers: [id] });
      return { text, papers: [id] };
    }).filter((x) => x.text),
  })).filter((s) => s.sentences.length);
}

// Runs the three agents together. Plain code decides who works next; the agents only pass messages.
import { words } from './library.js';
import { searcher } from './searcher.js';
import { summarizer } from './summarizer.js';
import { critic } from './critic.js';

export async function teamReview(model, library, question, { count = 8, candidates = 16, onMessage = () => {} } = {}) {
  const search = searcher(model, library);
  const summarize = summarizer(model);
  const critique = critic(model);
  const log = [];
  const say = (from, to, type, data) => {
    const message = { from, to, type, ...data };
    log.push(message);
    onMessage(message);
  };

  // Check sentences that cite the same papers. The summary agent gets one try to fix each one that fails,
  // and the fix is checked again. Returns the sentences that passed, with '' for those that never did.
  async function settle(sentences, papers, where) {
    if (!sentences.length) return [];
    const titles = papers.map((p) => p.title);
    const first = await critique.check(sentences, papers);
    return Promise.all(sentences.map(async (sentence, i) => {
      if (first[i].ok) return sentence;
      const { problem, verdict } = first[i];
      say('critic', 'summarizer', 'reject', { where, sentence, problem, verdict, titles });
      const fixed = await summarize.fix(sentence, problem, papers);
      const [second] = fixed ? await critique.check([fixed], papers) : [{ ok: false }];
      if (second.ok) say('summarizer', 'critic', 'fixed', { where, before: sentence, sentence: fixed, titles });
      else say('critic', 'all', 'dropped', { where, sentence, titles });
      return second.ok ? fixed : '';
    }));
  }

  const read = new Set();
  const notes = [];
  async function readPapers(papers) {
    const fresh = papers.filter((p) => !read.has(p.id));
    fresh.forEach((p) => read.add(p.id));
    const done = await Promise.all(fresh.map(async (paper) => {
      const claims = await summarize.note(question, paper);
      say('summarizer', 'critic', 'note', { title: paper.title, claims });
      const kept = (await settle(claims, [paper], 'note')).filter(Boolean);
      return { paper, claims: kept };
    }));
    notes.push(...done.filter((n) => n.claims.length));
  }

  const queries = await search.plan(question);
  say('searcher', 'all', 'plan', { queries });
  const found = await search.find([question, ...queries], candidates);
  const picked = await search.screen(question, found, count);
  say('searcher', 'summarizer', 'papers', { found: found.length, titles: picked.map((p) => p.title) });
  await readPapers(picked);

  // With no usable notes there is nothing for the critic to compare, so the search goes on down the list.
  const missing = notes.length ? await critique.gaps(question, notes) : [{ gap: 'No paper so far answers the question', query: question }];
  if (missing.length) {
    say('critic', 'searcher', 'gaps', { missing });
    const more = (await search.find(missing.map((m) => m.query), candidates)).filter((p) => !read.has(p.id));
    const extra = await search.screen(question, more, 3);
    say('searcher', 'summarizer', 'papers', { found: more.length, titles: extra.map((p) => p.title) });
    await readPapers(extra);
  } else say('critic', 'all', 'covered', {});

  const papers = notes.map((n) => n.paper);
  if (!notes.length) return { question, papers, draft: [], sections: [], log };

  const draft = await summarize.write(question, notes);
  say('summarizer', 'critic', 'draft', { sentences: draft.reduce((n, s) => n + s.sentences.length, 0) });
  const byId = new Map(papers.map((p) => [p.id, p]));
  const checked = await Promise.all(draft.map(async (s) => ({
    heading: s.heading,
    sentences: await Promise.all(s.sentences.map(async (x) => ({ ...x, before: x.text, text: (await settle([x.text], x.papers.map((id) => byId.get(id)), 'review'))[0] }))),
  })));
  const sections = refill(checked, notes, say);
  say('critic', 'all', 'approved', { sentences: sections.reduce((n, s) => n + s.sentences.length, 0) });
  return { question, papers, draft, sections, log };
}

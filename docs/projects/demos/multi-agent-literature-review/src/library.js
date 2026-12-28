// Where papers come from. A library has search(query, count) and returns [{ id, title, abstract, year, authors, url }].

const STOP = new Set('a an and are as at be been by can do does for from has have how i in into is it its me of on or our papers paper research studies study such that the their there these they this to use used using was we what when where which while who why with work works would you any some find recent about'.split(' '));
export function words(text) {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/(ings?|ed|es|s)$/, '') : w));
}

// Keyword search (BM25) over papers you already have. The title counts twice.
export function localLibrary(papers) {
  const postings = new Map();
  const lengths = papers.map((p, i) => {
    const all = words(`${p.title} ${p.title} ${p.abstract}`);
    const counts = new Map();
    for (const w of all) counts.set(w, (counts.get(w) ?? 0) + 1);
    for (const [w, n] of counts) {
      if (!postings.has(w)) postings.set(w, []);
      postings.get(w).push([i, n]);
    }
    return all.length;
  });
  const average = lengths.reduce((a, b) => a + b, 0) / Math.max(1, papers.length);
  return {
    name: `${papers.length.toLocaleString('en')} saved papers`,
    async search(query, count = 10) {
      const scores = new Map();
      for (const w of new Set(words(query))) {
        const hits = postings.get(w) ?? [];
        const idf = Math.log(1 + (papers.length - hits.length + 0.5) / (hits.length + 0.5));
        for (const [i, n] of hits) {
          const s = (idf * n * 2.2) / (n + 1.2 * (0.25 + (0.75 * lengths[i]) / average));
          scores.set(i, (scores.get(i) ?? 0) + s);
        }
      }
      return [...scores].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, count).map(([i]) => papers[i]);
    },
  };
}

const tidy = (text) => text.replace(/\s+/g, ' ').trim();

// Hugging Face Papers: arXiv papers, mostly AI. Free, no key, and callable from a web page.
export function onlineLibrary({ fetch: get = fetch } = {}) {
  return {
    name: 'Hugging Face Papers',
    async search(query, count = 10) {
      const res = await get(`https://huggingface.co/api/papers/search?q=${encodeURIComponent(query.slice(0, 240))}`);
      if (res.status === 429) throw new Error('Hugging Face Papers has had too many searches. Try again in five minutes.');
      if (!res.ok) throw new Error(`Hugging Face Papers answered ${res.status}.`);
      return (await res.json())
        .map(({ paper: p }) => ({
          id: p.id,
          title: tidy(p.title),
          abstract: tidy(p.summary ?? ''),
          year: p.publishedAt ? Number(p.publishedAt.slice(0, 4)) : null,
          authors: (p.authors ?? []).map((a) => a.name),
          url: `https://arxiv.org/abs/${p.id}`,
        }))
        .filter((p) => p.abstract)
        .slice(0, count);
    },
  };
}

// Joins several result lists. A paper found near the top of several lists comes first.
export function fuse(lists) {
  const seen = new Map();
  for (const list of lists) {
    list.forEach((paper, rank) => {
      const entry = seen.get(paper.id) ?? { paper, score: 0 };
      entry.score += 1 / (60 + rank);
      seen.set(paper.id, entry);
    });
  }
  return [...seen.values()].sort((a, b) => b.score - a.score).map((e) => e.paper);
}

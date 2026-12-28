// Where evidence comes from. Every source is an object with search(query, limit), which resolves to passages:
// { id, title, url, text }. The agent never sees anything else, so adding a source means writing one function.
import { contentWords, splitSentences } from "./support.js";

const K1 = 1.2;
const B = 0.75;

/** BM25 keyword search over passages held in memory. Titles count as part of the text. */
export class Index {
  constructor(passages) {
    this.passages = passages;
    this.postings = new Map();
    this.lengths = new Float64Array(passages.length);
    passages.forEach((p, i) => {
      const words = contentWords(`${p.title} ${p.text}`);
      this.lengths[i] = words.length;
      const counts = new Map();
      for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
      for (const [w, n] of counts) {
        if (!this.postings.has(w)) this.postings.set(w, []);
        this.postings.get(w).push(i, n);
      }
    });
    this.average = this.lengths.reduce((a, b) => a + b, 0) / (passages.length || 1);
  }

  search(query, limit = 6) {
    const total = this.passages.length;
    const scores = new Map();
    for (const word of new Set(contentWords(query))) {
      const list = this.postings.get(word);
      if (!list) continue;
      const found = list.length / 2;
      const rarity = Math.log(1 + (total - found + 0.5) / (found + 0.5));
      for (let j = 0; j < list.length; j += 2) {
        const [i, n] = [list[j], list[j + 1]];
        const weight = (n * (K1 + 1)) / (n + K1 * (1 - B + (B * this.lengths[i]) / this.average));
        scores.set(i, (scores.get(i) ?? 0) + rarity * weight);
      }
    }
    return [...scores].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, limit).map(([i]) => this.passages[i]);
  }
}

/** Cut a document into passages of about `size` words, never through a sentence. Markdown headings are dropped. */
export function chunk({ title, url, text }, size = 110) {
  const passages = [];
  let current = [];
  let count = 0;
  const flush = () => {
    if (current.length) passages.push({ id: `${url || title}#${passages.length}`, title, url, text: current.join(" ") });
    current = [];
    count = 0;
  };
  for (const { text: sentence } of splitSentences(text.replace(/^#+\s.*$/gm, ""))) {
    const words = sentence.split(/\s+/).length;
    if (count && count + words > size) flush();
    current.push(sentence);
    count += words;
  }
  flush();
  return passages;
}

/** Search documents you already have: [{ title, url, text }]. */
export function documents(docs) {
  const index = new Index(docs.flatMap((d) => chunk(d)));
  return { name: "your documents", search: async (query, limit) => index.search(query, limit) };
}

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** Live Wikipedia. Needs no key, and works from a web page as well as from Node. */
export function wikipedia({ language = "en", pages = 3, fetch: get = globalThis.fetch } = {}) {
  const site = `https://${language}.wikipedia.org`;
  const cache = new Map();

  async function call(params, attempt = 0) {
    const query = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", ...params });
    const response = await get(`${site}/w/api.php?${query}`, { headers: { "Api-User-Agent": "research-to-report/1.0" } });
    if ((response.status === 429 || response.status >= 500) && attempt < 3) {
      const wait = Number(response.headers.get("retry-after")) || 2 ** attempt;
      await pause(Math.min(wait, 30) * 1000);
      return call(params, attempt + 1);
    }
    if (!response.ok) throw new Error(`Wikipedia answered ${response.status}`);
    const body = await response.json();
    if (body.error) throw new Error(`Wikipedia: ${body.error.info}`);
    return body.query ?? {};
  }

  // Whole-page text can only be asked for one page at a time.
  const page = (id) => {
    if (!cache.has(id)) {
      const loading = call({ prop: "extracts|info", inprop: "url", explaintext: "1", pageids: String(id) })
        .then(({ pages: [p] }) => chunk({ title: p.title, url: p.fullurl, text: (p.extract ?? "").replace(/^=+.*=+$/gm, "") }));
      loading.catch(() => cache.delete(id));
      cache.set(id, loading);
    }
    return cache.get(id);
  };

  return {
    name: "Wikipedia",
    async search(query, limit = 6) {
      const { search = [] } = await call({ list: "search", srsearch: query, srlimit: String(pages), srprop: "" });
      const found = await Promise.all(search.map((hit) => page(hit.pageid)));
      return new Index(found.flat()).search(query, limit);
    },
  };
}

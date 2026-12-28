// Turns a report into numbered references and Markdown.

/** One reference per source page, in the order the report first cites them, with every quote used from it. */
export function references(report) {
  const byId = new Map(report.notes.map((n) => [n.id, n]));
  const sources = new Map();
  const cite = (sentence) => {
    const numbers = new Set();
    for (const id of sentence.notes) {
      const { passage, quote } = byId.get(id);
      const key = passage.url || passage.title;
      if (!sources.has(key)) sources.set(key, { number: sources.size + 1, title: passage.title, url: passage.url, quotes: [] });
      const source = sources.get(key);
      if (!source.quotes.includes(quote)) source.quotes.push(quote);
      numbers.add(source.number);
    }
    return { ...sentence, numbers: [...numbers].sort((a, b) => a - b) };
  };
  return {
    summary: report.summary.map(cite),
    sections: report.sections.map((s) => ({ heading: s.heading, sentences: s.sentences.map(cite) })),
    sources: [...sources.values()],
  };
}

export const QUOTES_ONLY = "Nothing in the written draft held up against the sources, so these are the closest sentences found, word for word.";

const escape = (text) => text.replace(/([\\`*_[\]<>])/g, "\\$1").replace(/\s+/g, " ");
const paragraph = (sentences) => sentences.map((s) => `${escape(s.text)} ${s.numbers.map((n) => `[${n}]`).join("")}`).join(" ");

export function toMarkdown(report) {
  const { summary, sections, sources } = references(report);
  const out = [`# ${escape(report.title)}`, `*Question: ${escape(report.question)}*`];
  if (!sources.length) out.push("No source answered this question, so there is nothing to report.");
  if (report.quotesOnly) out.push(QUOTES_ONLY);
  if (summary.length) out.push(paragraph(summary));
  for (const s of sections) out.push(`## ${escape(s.heading)}`, paragraph(s.sentences));
  if (report.gaps.length) out.push("## Not found", report.gaps.map((g) => `- ${escape(g)}`).join("\n"));
  if (sources.length) {
    out.push("## Sources", sources.map((s) => {
      const link = /^https?:/.test(s.url ?? "") ? `[${escape(s.title)}](${s.url.replaceAll(")", "%29")})` : escape(s.title);
      return `${s.number}. ${link}\n${s.quotes.map((q) => `   - "${escape(q)}"`).join("\n")}`;
    }).join("\n"));
  }
  return `${out.join("\n\n")}\n`;
}

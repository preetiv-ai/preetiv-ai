// Turns a review into Markdown with numbered references. Only papers that are cited are listed.
export function toMarkdown({ question, papers, sections }) {
  if (!sections.length) return `# ${question}\n\n${papers.length ? 'No sentence passed the critic, so there is no review.' : 'No papers were found that answer this question.'}\n`;
  const order = [...new Set(sections.flatMap((s) => s.sentences.flatMap((x) => x.papers)))];
  const byId = new Map(papers.map((p) => [p.id, p]));
  const cite = (ids) => ids.map((id) => `[${order.indexOf(id) + 1}]`).join('');
  const body = sections.map((s) => `## ${s.heading}\n\n${s.sentences.map((x) => `${x.text} ${cite(x.papers)}`).join(' ')}`);
  const refs = order.map((id, i) => {
    const p = byId.get(id);
    const who = p.authors?.length ? `${p.authors[0]}${p.authors.length > 1 ? ' et al.' : ''} ` : '';
    return `${i + 1}. ${who}${p.year ? `(${p.year}). ` : ''}${p.title}.${p.url ? ` ${p.url}` : ''}`;
  });
  return `# ${question}\n\n${body.join('\n\n')}\n\n## References\n\n${refs.join('\n')}\n`;
}

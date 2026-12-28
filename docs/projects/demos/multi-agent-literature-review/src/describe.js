// One plain line for each message between agents. Used by the command line and the page.
const NAMES = { searcher: 'Search', summarizer: 'Summary', critic: 'Critic', all: 'everyone' };
export const agentName = (id) => NAMES[id];

export function messageText(m) {
  switch (m.type) {
    case 'plan': return `I'll search for: ${m.queries.join('; ')}`;
    case 'papers': return m.titles.length ? `Found ${m.found} papers, ${m.titles.length} worth reading: ${m.titles.join('; ')}` : `Found ${m.found} papers, none worth reading.`;
    case 'note': return `Notes on "${m.title}": ${m.claims.join(' ')}`;
    case 'reject': return `Turned down (${m.verdict === 'contradicted' ? 'the paper says otherwise' : 'not in the paper'}): "${m.sentence}" ${m.problem}`;
    case 'fixed': return `Rewrote it, and the critic accepted: "${m.sentence}"`;
    case 'dropped': return `Still not supported, so it is out: "${m.sentence}"`;
    case 'replaced': return `Used a note that already passed instead: "${m.sentence}"`;
    case 'gaps': return `Not covered yet: ${m.missing.map((g) => `${g.gap} (search "${g.query}")`).join('; ')}`;
    case 'covered': return 'The papers cover the question. No more searching needed.';
    case 'draft': return `Draft review ready, ${m.sentences} sentences. Please check each one.`;
    case 'approved': return `Review approved, ${m.sentences} sentences left.`;
    default: return m.type;
  }
}
export const describe = (m) => `${agentName(m.from)} to ${agentName(m.to)}: ${messageText(m)}`;

// The comment format, and the checks every comment must pass.
import { commentable } from './diff.js';

export const SEVERITIES = ['high', 'medium', 'low'];
export const CATEGORIES = ['bug', 'security', 'performance', 'error-handling', 'tests', 'maintainability'];

export const commentSchema = {
  type: 'object',
  properties: {
    path: { type: 'string', description: 'File path exactly as shown in the diff' },
    line: { type: 'integer', description: 'Line number from the diff. New-file number for RIGHT, old-file number for LEFT' },
    side: { type: 'string', enum: ['RIGHT', 'LEFT'], description: 'RIGHT for added or unchanged lines, LEFT for a removed line' },
    severity: { type: 'string', enum: SEVERITIES, description: 'high: wrong results, crash, data loss or security hole. medium: fails in some real case. low: worth fixing, not urgent' },
    category: { type: 'string', enum: CATEGORIES },
    title: { type: 'string', description: 'The problem in under 12 words' },
    explanation: { type: 'string', description: 'What goes wrong, and the input or situation that triggers it. 1 to 3 sentences' },
    suggestion: { type: 'string', description: 'Exact replacement for that one line, with its indentation, or an empty string if one line cannot fix it' },
  },
  required: ['path', 'line', 'side', 'severity', 'category', 'title', 'explanation', 'suggestion'],
  additionalProperties: false,
};

// Returns { comment } or { error }. The error text goes back to the model so it can fix the call.
export function checkComment(input, files) {
  if (!input || typeof input !== 'object') return { error: 'The comment must be an object.' };
  for (const key of commentSchema.required) {
    const want = key === 'line' ? 'number' : 'string';
    if (typeof input[key] !== want) return { error: `"${key}" must be a ${want}.` };
  }
  if (!SEVERITIES.includes(input.severity)) return { error: `Unknown severity "${input.severity}".` };
  if (!CATEGORIES.includes(input.category)) return { error: `Unknown category "${input.category}".` };
  if (!['LEFT', 'RIGHT'].includes(input.side)) return { error: `"side" must be LEFT or RIGHT.` };
  if (!input.title.trim() || !input.explanation.trim()) return { error: 'Title and explanation must not be empty.' };
  const file = files.find((f) => f.path === input.path);
  if (!file) return { error: `"${input.path}" is not in this diff. Files: ${files.map((f) => f.path).join(', ')}` };
  const lines = commentable(file, input.side);
  if (!lines.has(input.line)) {
    const near = [...lines.keys()].sort((a, b) => Math.abs(a - input.line) - Math.abs(b - input.line))[0];
    return { error: `Line ${input.line} (${input.side}) is not shown in the diff of ${input.path}. Nearest is ${near}.` };
  }
  const comment = {};
  for (const key of commentSchema.required) comment[key] = input[key];
  const target = lines.get(input.line);
  // GitHub applies a suggestion to the new file, so it makes no sense on a removed line.
  if (comment.side === 'LEFT' || comment.suggestion.trim() === target.text.trim()) comment.suggestion = '';
  comment.code = target.text;
  return { comment };
}

const words = (s) => new Set(s.toLowerCase().match(/[a-z_]{4,}/g) ?? []);

export function isDuplicate(a, b) {
  if (a.path !== b.path || a.side !== b.side || Math.abs(a.line - b.line) > 2) return false;
  if (a.line === b.line && a.category === b.category) return true;
  const x = words(a.title);
  const y = words(b.title);
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / Math.max(1, Math.min(x.size, y.size)) >= 0.5;
}

export function tidy(comments) {
  const rank = (c) => SEVERITIES.indexOf(c.severity);
  const kept = [];
  for (const c of [...comments].sort((a, b) => rank(a) - rank(b))) {
    if (!kept.some((k) => isDuplicate(k, c))) kept.push(c);
  }
  return kept;
}

export function toMarkdown(review) {
  const { comments, summary, skipped = [] } = review;
  const out = [];
  if (summary) out.push(summary, '');
  out.push(comments.length ? `${comments.length} comment${comments.length === 1 ? '' : 's'}` : 'No problems found.');
  for (const c of comments) {
    out.push('', `### ${c.severity}: ${c.title}`, `\`${c.path}:${c.line}\`${c.side === 'LEFT' ? ' (removed line)' : ''}, ${c.category}, found by ${c.source}`, '', c.explanation);
    if (c.suggestion) out.push('', fence(c.suggestion, 'diff', `- ${c.code}\n${c.suggestion.split('\n').map((l) => `+ ${l}`).join('\n')}`));
  }
  if (skipped.length) out.push('', `Not reviewed: ${skipped.map((s) => `${s.path} (${s.reason})`).join(', ')}`);
  return out.join('\n');
}

// A fence longer than any run of backticks inside, so code cannot close it early.
export function fence(content, lang, body = content) {
  const longest = Math.max(2, ...(body.match(/`+/g) ?? []).map((r) => r.length));
  const ticks = '`'.repeat(longest + 1);
  return `${ticks}${lang}\n${body}\n${ticks}`;
}

// The review pipeline: parse, run rules, let the model investigate, check its comments, tidy up.
import { parseDiff, skipReason, renderFile } from './diff.js';
import { checkComment, commentSchema, tidy } from './comments.js';
import { runRules } from './rules.js';
import { ONE_SHOT_SYSTEM, REVIEW_SYSTEM, TOOLS_NOTE, reviewPrompt, verifyPrompt, verifySchema } from './prompts.js';

const BATCH_CHARS = 60_000;

export function batchFiles(files, limit = BATCH_CHARS) {
  const batches = [];
  let size = Infinity;
  for (const f of files) {
    const n = renderFile(f).length;
    if (size + n > limit) {
      batches.push([]);
      size = 0;
    }
    batches.at(-1).push(f);
    size += n;
  }
  return batches;
}

// The changed parts of each file with some lines around them, taken from the new version.
export async function relatedCode(files, repo, pad = 20, maxChars = 60_000) {
  if (!repo) return '';
  const out = [];
  let used = 0;
  for (const f of files) {
    const text = await repo.read(f.path).catch(() => null);
    if (text === null) continue;
    const lines = text.split('\n');
    const show = new Set();
    for (const h of f.hunks) {
      const end = h.newStart + h.lines.filter((l) => l.new != null).length;
      for (let i = Math.max(1, h.newStart - pad); i <= Math.min(lines.length, end + pad); i++) show.add(i);
    }
    const part = [`FILE ${f.path}`];
    let last = 0;
    for (const i of [...show].sort((a, b) => a - b)) {
      if (last && i > last + 1) part.push('...');
      part.push(`${String(i).padStart(5)}  ${lines[i - 1]}`);
      last = i;
    }
    const block = part.join('\n');
    if (used + block.length > maxChars) {
      out.push(`FILE ${f.path}\n(left out: too long)`);
      continue;
    }
    used += block.length;
    out.push(block);
  }
  return out.join('\n\n');
}

function reviewTools({ files, repo, found, onStep }) {
  const tools = [
    {
      name: 'add_comment',
      description: 'Record one problem on one line of the diff. Returns an error if the line is not in the diff.',
      inputSchema: commentSchema,
      async execute(input) {
        const { comment, error } = checkComment(input, files);
        if (error) throw new Error(error);
        found.push({ ...comment, source: 'model' });
        onStep({ type: 'comment', path: comment.path, line: comment.line, title: comment.title });
        return 'Recorded.';
      },
    },
  ];
  if (repo?.read) {
    tools.push({
      name: 'read_file',
      description: 'Read lines from a file as it is after the change. Returns at most 400 lines.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          start: { type: 'integer', description: 'First line, counted from 1' },
          end: { type: 'integer', description: 'Last line' },
        },
        required: ['path', 'start', 'end'],
        additionalProperties: false,
      },
      async execute({ path, start, end }) {
        const lines = (await repo.read(path)).split('\n');
        const from = Math.max(1, start);
        const to = Math.min(lines.length, end, from + 399);
        onStep({ type: 'read', path, start: from, end: to });
        if (from > lines.length) return `The file has ${lines.length} lines.`;
        const body = lines.slice(from - 1, to).map((l, i) => `${String(from + i).padStart(5)}  ${l}`).join('\n');
        return `${body}\n(${path} has ${lines.length} lines)`;
      },
    });
  }
  if (repo?.search) {
    tools.push({
      name: 'search_code',
      description: 'Find lines containing an exact piece of text anywhere in the repository, such as a function name. Returns at most 60 matches.',
      inputSchema: {
        type: 'object',
        properties: { text: { type: 'string' } },
        required: ['text'],
        additionalProperties: false,
      },
      async execute({ text }) {
        onStep({ type: 'search', text });
        const hits = await repo.search(text);
        return hits.length ? hits.join('\n') : 'No matches.';
      },
    });
  }
  return tools;
}

const listSchema = {
  type: 'object',
  properties: { summary: { type: 'string' }, comments: { type: 'array', items: commentSchema } },
  required: ['summary', 'comments'],
  additionalProperties: false,
};

async function findProblems({ model, files, repo, title, description, onStep }) {
  const found = [];
  if (model.run) {
    const summary = await model.run({
      system: REVIEW_SYSTEM + TOOLS_NOTE,
      prompt: reviewPrompt({ title, description, files }),
      tools: reviewTools({ files, repo, found, onStep }),
    });
    return { found, summary: summary.trim(), rejected: 0 };
  }
  // Models without tool use get the surrounding code up front and answer once.
  const answer = await model.json({
    system: ONE_SHOT_SYSTEM,
    prompt: `${reviewPrompt({ title, description, files, related: await relatedCode(files, repo) })}\n\n${REVIEW_SYSTEM}`,
    schema: listSchema,
  });
  let rejected = 0;
  for (const c of answer.comments) {
    const { comment } = checkComment(c, files);
    if (comment) found.push({ ...comment, source: 'model' });
    else rejected++;
  }
  return { found, summary: answer.summary.trim(), rejected };
}

async function verifyComments({ model, files, repo, title, description, comments }) {
  const touched = files.filter((f) => comments.some((c) => c.path === f.path));
  const { verdicts } = await model.json({
    system: ONE_SHOT_SYSTEM,
    prompt: verifyPrompt({ title, description, files: touched, comments, related: await relatedCode(touched, repo) }),
    schema: verifySchema,
  });
  const byId = new Map(verdicts.map((v) => [v.id, v]));
  const kept = [];
  const dropped = [];
  comments.forEach((c, id) => {
    const v = byId.get(id);
    if (v && !v.keep) dropped.push({ ...c, reason: v.reason });
    else kept.push(c); // a missing verdict is not a reason to hide a comment
  });
  return { kept, dropped };
}

/**
 * @param {string} diff unified diff text
 * @param {object} options
 * @param {object} [options.model] { run?, json } from claude.js, local.js or the browser. Leave out for rules only
 * @param {object} [options.repo] { read(path), search?(text) } for the version after the change
 * @param {boolean} [options.verify] second pass that drops comments it can disprove
 */
export async function reviewDiff(diff, { model, repo, title = '', description = '', verify = true, onStep = () => {} } = {}) {
  const all = parseDiff(diff);
  const skipped = [];
  const files = all.filter((f) => {
    const reason = skipReason(f);
    if (reason) skipped.push({ path: f.path, reason });
    return !reason;
  });
  const comments = runRules(files);
  const summaries = [];
  let dropped = [];
  let rejected = 0;

  if (model && files.length) {
    for (const batch of batchFiles(files)) {
      const result = await findProblems({ model, files: batch, repo, title, description, onStep });
      if (result.summary) summaries.push(result.summary);
      rejected += result.rejected;
      let found = tidy(result.found);
      if (verify && found.length) {
        onStep({ type: 'verify', count: found.length });
        const checked = await verifyComments({ model, files: batch, repo, title, description, comments: found });
        found = checked.kept;
        dropped = dropped.concat(checked.dropped);
      }
      comments.push(...found);
    }
  }
  return {
    summary: summaries.join('\n\n'),
    comments: tidy(comments),
    dropped,
    rejected,
    skipped,
    filesReviewed: files.map((f) => f.path),
  };
}

// Reads a unified diff into files, hunks and numbered lines.
// Every comment the agent makes is checked against these line numbers.

const unquote = (p) =>
  p.startsWith('"') ? p.slice(1, -1).replace(/\\(["\\])/g, '$1') : p;

const cleanPath = (raw) => {
  const p = unquote(raw.replace(/\t.*$/, '').trim());
  return p === '/dev/null' ? null : p.replace(/^[ab]\//, '');
};

export function parseDiff(text) {
  const files = [];
  let file = null;
  let hunk = null;
  let oldLine = 0;
  let newLine = 0;
  let oldLeft = 0;
  let newLeft = 0;

  const startFile = () => {
    file = { path: null, oldPath: null, status: 'modified', binary: false, hunks: [] };
    files.push(file);
    hunk = null;
  };

  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    // Inside a hunk, the counts in its header decide what is content. A removed
    // line such as "-- note" would otherwise look like a "---" file header.
    if (hunk && (oldLeft > 0 || newLeft > 0)) {
      const mark = line[0];
      const body = line.slice(1);
      if (mark === '+') {
        hunk.lines.push({ type: 'add', old: null, new: newLine++, text: body });
        newLeft--;
        continue;
      }
      if (mark === '-') {
        hunk.lines.push({ type: 'del', old: oldLine++, new: null, text: body });
        oldLeft--;
        continue;
      }
      if (mark === ' ' || line === '') {
        hunk.lines.push({ type: 'ctx', old: oldLine++, new: newLine++, text: body });
        oldLeft--;
        newLeft--;
        continue;
      }
      if (mark === '\\') continue;
      hunk = null; // the hunk was cut short
    }

    if (line.startsWith('diff --git ')) {
      startFile();
      const m = line.match(/^diff --git ("?a\/.*?"?) ("?b\/.*"?)$/);
      if (m) {
        file.oldPath = cleanPath(m[1]);
        file.path = cleanPath(m[2]);
      }
    } else if (line.startsWith('--- ')) {
      if (!file || file.hunks.length) startFile();
      file.oldPath = cleanPath(line.slice(4));
      if (file.oldPath === null) file.status = 'added';
    } else if (line.startsWith('+++ ') && file) {
      const p = cleanPath(line.slice(4));
      if (p === null) {
        file.status = 'deleted';
        file.path = file.oldPath;
      } else file.path = p;
    } else if (line.startsWith('rename from ') && file) {
      file.status = 'renamed';
      file.oldPath = unquote(line.slice(12));
    } else if (line.startsWith('rename to ') && file) {
      file.path = unquote(line.slice(10));
    } else if (/^(Binary files |GIT binary patch)/.test(line) && file) {
      file.binary = true;
    } else {
      const m = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/);
      if (m && file) {
        oldLine = +m[1];
        oldLeft = m[2] === undefined ? 1 : +m[2];
        newLine = +m[3];
        newLeft = m[4] === undefined ? 1 : +m[4];
        hunk = { oldStart: oldLine, newStart: newLine, section: m[5], lines: [] };
        file.hunks.push(hunk);
      }
    }
  }
  return files.filter((f) => f.path);
}

const SKIP = [
  /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Cargo\.lock|composer\.lock|Gemfile\.lock|uv\.lock|go\.sum)$/,
  /(^|\/)(node_modules|vendor|dist|build|third_party)\//,
  /\.(min\.(js|css)|map|snap|svg|lock)$/,
];

export function skipReason(file) {
  if (file.binary) return 'binary';
  if (file.status === 'deleted') return 'deleted';
  if (!file.hunks.length) return 'no line changes';
  if (SKIP.some((re) => re.test(file.path))) return 'generated or vendored';
  return null;
}

// Lines GitHub accepts a comment on: anything shown in the diff.
export function commentable(file, side) {
  const key = side === 'LEFT' ? 'old' : 'new';
  const lines = new Map();
  for (const h of file.hunks) for (const l of h.lines) if (l[key] != null) lines.set(l[key], l);
  return lines;
}

// The diff as the model sees it, with the numbers it must use in comments.
export function renderFile(file) {
  const out = [`FILE ${file.path} (${file.status})`];
  for (const h of file.hunks) {
    out.push(`@@ ${h.section || 'lines ' + h.newStart + ' onward'}`);
    for (const l of h.lines) {
      const mark = { add: '+', del: '-', ctx: ' ' }[l.type];
      out.push(`${String(l.old ?? '').padStart(5)} ${String(l.new ?? '').padStart(5)} ${mark} ${l.text}`);
    }
  }
  return out.join('\n');
}

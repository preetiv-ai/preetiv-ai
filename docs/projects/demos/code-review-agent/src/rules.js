// Checks that need no AI. They only look at added lines, so old code is never flagged.

const PY = /\.pyi?$/;
const JS = /\.[cm]?[jt]sx?$/;
const TEST = /(^|\/)(tests?|__tests__|spec)\/|(^|\/)test_[^/]*$|[._](test|spec)\.[^/]+$/;

const RULES = [
  { id: 'merge-marker', on: /./, re: /^(<{7}|>{7})( |$)/, severity: 'high', category: 'bug',
    title: 'Merge conflict marker left in the file', explanation: 'This line is a leftover from an unfinished merge and will break the file.' },
  { id: 'private-key', on: /./, re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, severity: 'high', category: 'security',
    title: 'Private key committed', explanation: 'Anyone who can read the repo can use this key. Remove it, replace the key, and load it from a secret store.' },
  { id: 'secret', on: /./, tests: false, re: /\b(AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{36}|sk-ant-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,})/, severity: 'high', category: 'security',
    title: 'Access token committed', explanation: 'This looks like a real access token. Revoke it and load it from an environment variable.' },
  { id: 'password', on: /./, tests: false, re: /\b(password|passwd|secret|api_?key|auth_?token)\b["']?\s*[:=]\s*["'](?!.*(example|changeme|your|xxx|<|\{|\$))[^"'\s]{8,}["']/i, severity: 'high', category: 'security',
    title: 'Password or key written in the code', explanation: 'Anyone who can read the repo can read this value. Load it from an environment variable or secret store.' },
  { id: 'py-bare-except', on: PY, re: /^\s*except\s*:/, severity: 'medium', category: 'error-handling',
    title: 'Bare except hides every error', explanation: 'This also catches Ctrl+C and typos in the code above, so real failures go unnoticed. Name the exceptions you expect.' },
  { id: 'py-mutable-default', on: PY, re: /^\s*(async\s+)?def\s+\w+\(.*=\s*(\[\]|\{\}|(list|dict|set)\(\))\s*[,)]/, severity: 'medium', category: 'bug',
    title: 'Default value is shared between calls', explanation: 'Python creates this list or dict once, so changes made in one call show up in the next. Default to None and create it inside the function.' },
  { id: 'py-is-literal', on: PY, re: /\bis\s+(not\s+)?(["']|-?\d)/, severity: 'medium', category: 'bug',
    title: '"is" compares identity, not value', explanation: 'Whether two equal strings or numbers are the same object depends on the Python version. Use == or !=.' },
  { id: 'py-shell', on: PY, re: /\bshell\s*=\s*True\b/, severity: 'medium', category: 'security',
    title: 'Command runs through a shell', explanation: 'If any part of the command comes from a user, they can run their own commands. Pass a list of arguments without shell=True.' },
  { id: 'py-yaml', on: PY, re: /\byaml\.load\((?!.*Loader)/, severity: 'high', category: 'security',
    title: 'yaml.load without a safe loader', explanation: 'A crafted YAML file can run code here. Use yaml.safe_load.' },
  { id: 'sql', on: /./, re: /(\.execute\w*\(\s*f["']|\.(execute|query)\w*\(\s*`[^`]*\$\{|\.execute\w*\(\s*["'][^"']*["']\s*(%|\+)\s*)/, severity: 'high', category: 'security',
    title: 'SQL built by joining strings', explanation: 'A value containing a quote changes the query, which allows SQL injection. Use query parameters.' },
  { id: 'no-verify', on: /./, re: /\bverify\s*=\s*False\b|rejectUnauthorized\s*:\s*false/, severity: 'high', category: 'security',
    title: 'Certificate checks turned off', explanation: 'Anyone on the network path can read or change this traffic.' },
  { id: 'debugger', on: /./, re: /^\s*(debugger;?|breakpoint\(\)|import pdb.*|pdb\.set_trace\(\))\s*$/, severity: 'medium', category: 'bug',
    title: 'Debugger call left in', explanation: 'The program will stop here waiting for input.' },
  { id: 'js-empty-catch', on: JS, re: /\bcatch\s*(\([^)]*\))?\s*\{\s*\}/, severity: 'medium', category: 'error-handling',
    title: 'Error is caught and ignored', explanation: 'When this fails, nothing is logged and the code carries on as if it worked.' },
  { id: 'js-inner-html', on: JS, re: /\.innerHTML\s*\+?=\s*(?!\s*(["'][^"']*["']|``)\s*;?\s*$)/, severity: 'medium', category: 'security',
    title: 'HTML built from a value', explanation: 'If the value includes user input, it can run scripts in the page. Use textContent or escape it first.' },
  { id: 'js-focused-test', on: JS, tests: true, re: /\b(it|test|describe)\.only\(/, severity: 'medium', category: 'tests',
    title: 'Only this test will run', explanation: '.only makes the test runner skip every other test, so failures elsewhere are missed.' },
];

export function runRules(files) {
  const comments = [];
  for (const file of files) {
    const isTest = TEST.test(file.path);
    for (const hunk of file.hunks) {
      for (const l of hunk.lines) {
        if (l.type !== 'add') continue;
        for (const r of RULES) {
          if (!r.on.test(file.path) || (r.tests !== undefined && r.tests !== isTest)) continue;
          if (!r.re.test(l.text)) continue;
          comments.push({ path: file.path, line: l.new, side: 'RIGHT', severity: r.severity, category: r.category,
            title: r.title, explanation: r.explanation, suggestion: '', code: l.text, source: 'rules', rule: r.id });
        }
      }
    }
  }
  return comments;
}

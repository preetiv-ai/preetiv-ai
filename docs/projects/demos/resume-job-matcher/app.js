const CDN = 'https://cdn.jsdelivr.net/npm/';
const LIB = CDN + '@huggingface/transformers@4.3.2';
const MODEL = 'Xenova/all-MiniLM-L6-v2', REVISION = '751bff37182d3f1213fa05d7196b954e230abad9';
const PDF = CDN + 'pdfjs-dist@6.5.438/build/';
const DOCX = { src: CDN + 'mammoth@1.13.1/mammoth.browser.min.js', integrity: 'sha384-bQoq4ieEm8Csj50AInBmWbAeEP4t5EXnDZS9LUXf3XyBh09kWLkOpaMb7BxarpIL' };
const $ = (id) => document.getElementById(id);
const say = (text) => { $('status').textContent = text; };
const VERDICT = { strong: 'Covered', partial: 'Partly', gap: 'Not found', check: 'Check' };
const GROUPS = [['must', 'Requirements'], ['duty', 'What the job involves'], ['nice', 'Nice to have']];

function el(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids.filter((k) => k !== null && k !== undefined));
  return e;
}

// ---------- model ----------
let model = null;
function loadModel() {
  model ||= (async () => {
    const { pipeline } = await import(LIB);
    return pipeline('feature-extraction', MODEL, {
      dtype: 'q8', revision: REVISION,
      progress_callback: (p) => { if (p.status === 'progress' && /onnx$/.test(p.file) && p.total) say(`Downloading the language model: ${Math.round(100 * p.loaded / p.total)}%`); },
    });
  })();
  model.catch(() => { model = null; }); // let the next click try again
  return model;
}
async function embed(texts) {
  const pipe = await loadModel();
  const order = texts.map((_, i) => i).sort((a, b) => texts[a].length - texts[b].length), vecs = [];
  for (let i = 0; i < order.length; i += 16) {
    say(`Comparing meaning: ${Math.round(100 * i / order.length)}%`);
    await new Promise((r) => setTimeout(r)); // let the page repaint
    const ids = order.slice(i, i + 16);
    const out = await pipe(ids.map((k) => texts[k]), { pooling: 'mean', normalize: true }), d = out.dims[1];
    ids.forEach((k, n) => { vecs[k] = out.data.slice(n * d, (n + 1) * d); });
  }
  return vecs;
}

// ---------- files ----------
async function readFile(file) {
  if (/\.pdf$/i.test(file.name)) {
    const pdf = await import(PDF + 'pdf.min.mjs');
    pdf.GlobalWorkerOptions.workerSrc = PDF + 'pdf.worker.min.mjs';
    const doc = await pdf.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const { items } = await (await doc.getPage(i)).getTextContent();
      pages.push(items.map((t) => t.str + (t.hasEOL ? '\n' : '')).join(''));
    }
    return pages.join('\n');
  }
  if (/\.docx$/i.test(file.name)) {
    if (!window.mammoth) await new Promise((ok, fail) => {
      document.head.append(Object.assign(document.createElement('script'), { ...DOCX, crossOrigin: 'anonymous', onload: ok, onerror: () => fail(new Error('The Word reader could not be downloaded.')) }));
    });
    return (await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  }
  return file.text();
}
$('file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  say(`Reading ${file.name}`);
  try {
    const text = (await readFile(file)).trim();
    if (!text) { say('No text found in that file. It may be a scan. Paste the text instead.'); return; }
    $('resume').value = text; $('sample').value = '';
    say('File read. Check the text looks right, then compare.');
  } catch (err) { console.error(err); say('That file could not be read. Paste the text instead.'); }
});

// ---------- results ----------
let current = null; // { job, resume, vectors }
let run = 0;
async function compare() {
  const id = ++run;
  const job = Matcher.parseJob($('job').value), resume = Matcher.parseResume($('resume').value);
  $('out').replaceChildren();
  if (!resume.lines.length) return say('Add a resume first.');
  if (!job.requirements.length) return say('No requirements found in the job ad. Paste the full ad, one requirement per line.');
  $('go').disabled = true;
  let vectors = null;
  try {
    say('Loading the language model');
    const all = await embed([...job.requirements.map((r) => r.text), ...resume.lines.map((l) => l.text)]);
    vectors = { job: all.slice(0, job.requirements.length), resume: all.slice(job.requirements.length) };
  } catch (err) { console.error(err); }
  $('go').disabled = false;
  if (id !== run) return;
  say('');
  current = { job, resume, vectors };
  render();
}

function quote(j) { return el('blockquote', 'small', current.resume.lines[j].text); }

function requirement(r, q, i) {
  const list = (names) => names.join(', ');
  const listed = q.met.filter((m) => !m.shown).map((m) => m.skill), shown = q.met.filter((m) => m.shown).map((m) => m.skill);
  const why = [];
  if (r.check) why.push('Not scored. A resume rarely settles this, so check it yourself.');
  if (shown.length) why.push(`Found in the resume: ${list(shown)}.`);
  if (listed.length) why.push(`Only in the skills list: ${list(listed)}. Add where you used it.`);
  for (const x of q.related) why.push(`${x.skill} isn't there, but ${x.has} is a close relative.`);
  if (q.missing.length) why.push(`Not in the resume: ${list(q.missing)}.`);
  why.push(...q.notes);
  const absent = q.status === 'gap' && r.skills.length && !q.met.length && !q.related.length; // a quote would only mislead
  if (!r.check && !r.skills.length && !r.degree && q.evidence >= 0) why.push(q.status === 'gap' ? 'Closest line, though it says something different:' : 'Judged on similar meaning only. Read the line to confirm:');
  const body = el('div', 'body', el('div', 'req', r.text), ...why.map((w) => el('div', 'small soft', w)));
  if (q.evidence >= 0 && !r.check && !absent) body.append(quote(q.evidence));
  const toggle = el('button', '', r.off ? 'Count it' : 'Ignore');
  toggle.type = 'button'; toggle.dataset.i = i;
  toggle.setAttribute('aria-label', `${toggle.textContent}: ${r.text}`);
  toggle.onclick = () => { r.off = !r.off; render(); document.querySelector(`button[data-i="${i}"]`).focus(); };
  return el('li', r.off ? 'off' : '', el('span', 'v ' + q.status, VERDICT[q.status]), body, toggle);
}

function render() {
  const { job, resume, vectors } = current;
  const m = Matcher.match(job, resume, vectors);
  const out = [];
  if (!m.semantic) out.push(el('p', 'warn', 'The language model could not be loaded, so this result only compares words and named skills. Check your connection and compare again.'));
  const count = { strong: 0, partial: 0, gap: 0, check: 0 };
  job.requirements.forEach((r, i) => { if (!r.off) count[m.results[i].status]++; });
  const score = el('div', 'score', m.score === null ? '–' : String(Math.round(m.score * 100)), el('small', '', ' / 100'));
  score.id = 'score';
  out.push(el('section', 'top', score, el('div', 'counts', ...Object.keys(count).filter((k) => count[k]).map((k) => el('span', 'v ' + k, `${VERDICT[k]}: ${count[k]}`))),
    el('p', 'small soft', 'How much of this ad the resume covers in writing. It is not a chance of being hired, and should not be used to screen people.')));

  for (const [kind, title] of GROUPS) {
    const items = job.requirements.map((r, i) => [r, m.results[i], i]).filter(([r]) => r.importance === kind);
    if (items.length) out.push(el('h2', '', title), el('ul', 'reqs', ...items.map((x) => requirement(...x))));
  }
  const top = m.lineValue.slice(0, 5).filter((x) => x.drop >= 0.005);
  if (top.length) out.push(el('h2', '', 'Resume lines doing the most work'), el('p', 'small soft', 'Points the score would lose if the line were removed.'),
    el('ol', 'lines', ...top.map((x) => el('li', '', el('b', '', `${(x.drop * 100).toFixed(1)} pts`), el('span', '', resume.lines[x.line].text)))));
  if (job.skipped.length) out.push(el('details', '', el('summary', '', `Lines of the ad left out (${job.skipped.length})`), ...job.skipped.map((s) => el('p', 'small soft', s))));
  $('out').replaceChildren(...out);
}

// ---------- start ----------
$('sample').append(new Option('Your own text', ''), ...SAMPLES.map((s, i) => new Option(s.name, i)));
$('sample').addEventListener('change', () => {
  const s = SAMPLES[$('sample').value] || { resume: '', job: '' };
  run++; $('go').disabled = false;
  $('resume').value = s.resume; $('job').value = s.job; $('out').replaceChildren(); say('');
});
for (const id of ['resume', 'job']) $(id).addEventListener('input', () => { $('sample').value = ''; });
$('go').addEventListener('click', compare);
$('sample').value = '0'; $('resume').value = SAMPLES[0].resume; $('job').value = SAMPLES[0].job;

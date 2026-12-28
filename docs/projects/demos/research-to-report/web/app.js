import { research } from "../src/agent.js";
import { loadClassifier } from "../src/nli.js";
import { QUOTES_ONLY, references, toMarkdown } from "../src/report.js";
import { documents, wikipedia } from "../src/search.js";
import { viewerClaude } from "../src/viewer.js";
import { ModelWriter, QuoteWriter } from "../src/writers.js";
import { step } from "./steps.js";

const TRANSFORMERS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js";
const $ = (id) => document.getElementById(id);
const make = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const load = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
};

const AROUND = 90; // characters shown on each side of a quote
let current; // the report on show
let running; // AbortController of a live run
let sample = null; // Claude on the visitor's account, inside claude.ai only

// ---- Showing a run ----

function showStep({ title, detail }) {
  const item = make("li");
  item.append(make("b", title), ...detail.map((line) => make("small", line)));
  $("route").append(item);
}

function sentenceNodes(sentences) {
  const nodes = [];
  for (const s of sentences) {
    // A span, because a real button can't wrap across lines like the text around it.
    const button = make("span", s.text);
    button.role = "button";
    button.tabIndex = 0;
    button.setAttribute("aria-pressed", "false");
    button.onclick = () => {
      showEvidence(s, button);
      if (matchMedia("(max-width: 1050px)").matches) $("evidence").scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    button.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); button.click(); } };
    button.show = () => showEvidence(s, button);
    nodes.push(button, make("sup", s.numbers.join(", ")), " ");
  }
  return nodes;
}

function showEvidence(sentence, button) {
  document.querySelectorAll("#report [role=button]").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
  const notes = new Map(current.notes.map((n) => [n.id, n]));
  const parts = [make("h3", "What the source says")];
  const cited = Map.groupBy(sentence.notes.map((id) => notes.get(id)), (n) => n.passage.id);
  for (const group of cited.values()) {
    const { passage } = group[0];
    const quotes = group.map((n) => ({ text: n.quote, at: passage.text.indexOf(n.quote) })).sort((a, b) => a.at - b.at);
    const text = make("p");
    let end = 0;
    quotes.forEach(({ text: quote, at }, i) => {
      const before = passage.text.slice(end, Math.max(at, end));
      // Only a little of the text around a quote, so the quote itself stands out.
      text.append(before.length <= 2 * AROUND ? before : `${i ? `${before.slice(0, AROUND)} ` : ""}\u2026${before.slice(-AROUND)}`, make("mark", quote));
      end = Math.max(end, at + quote.length);
    });
    const after = passage.text.slice(end);
    text.append(after.length <= AROUND ? after : `${after.slice(0, AROUND)}\u2026`);
    const source = make("p");
    if (/^https:\/\//.test(passage.url)) {
      const link = make("a", passage.title);
      link.href = passage.url;
      source.append("From ", link);
    } else source.textContent = `From ${passage.title}`;
    parts.push(text, source);
  }
  if (sentence.was) parts.push(make("h3", "Rewritten after checking"), make("p", `First version: ${sentence.was}`));
  $("evidence").replaceChildren(...parts);
}

function showReport(report, byline) {
  current = report;
  const { summary, sections, sources } = references(report);
  $("report-title").textContent = report.title;
  $("byline").textContent = byline;
  const parts = [];
  if (!sources.length) parts.push(make("p", "No source answered this question, so there is nothing to report."));
  if (report.quotesOnly) parts.push(make("p", QUOTES_ONLY));
  if (summary.length) {
    const lead = make("p", undefined, "summary");
    lead.append(...sentenceNodes(summary));
    parts.push(lead);
  }
  for (const s of sections) {
    const body = make("p");
    body.append(...sentenceNodes(s.sentences));
    parts.push(make("h3", s.heading), body);
  }
  if (report.gaps.length) {
    const list = make("ul");
    list.append(...report.gaps.map((g) => make("li", g)));
    parts.push(make("h3", "Not fully answered"), list);
  }
  if (sources.length) {
    const list = make("ol");
    list.append(...sources.map((s) => {
      const item = make("li", /^https:\/\//.test(s.url) ? undefined : s.title);
      if (!item.textContent) { const link = make("a", s.title); link.href = s.url; item.append(link); }
      return item;
    }));
    parts.push(make("h3", "Sources"), list);
  }
  if (report.dropped.length) {
    const list = make("ul", undefined, "cut");
    list.append(...report.dropped.map((d) => {
      const item = make("li");
      item.append(make("del", d.text), ` (${d.reason})`);
      return item;
    }));
    parts.push(make("h3", "Cut by the check"), list);
  }
  $("report").replaceChildren(...parts);
  $("copy").hidden = !sources.length;
  const first = $("report").querySelector("[role=button]");
  if (first) first.show();
  else $("evidence").replaceChildren(make("p", "Select a sentence to see its source."));
}

// ---- Live runs ----

let classifier;
function loadChecker() {
  classifier ??= (async () => {
    const library = await import(TRANSFORMERS);
    return loadClassifier(library, {
      device: "wasm",
      progress_callback: (p) => {
        if (p.status === "progress" && p.file.endsWith(".onnx")) $("status").textContent = `Downloading the 87 MB checking model, first time only: ${Math.round(p.progress)}%`;
      },
    });
  })();
  classifier.catch(() => { classifier = undefined; });
  return classifier;
}

/** "# Title" starts a new source. */
function ownDocuments(text) {
  const docs = [];
  for (const line of text.split("\n")) {
    const heading = line.match(/^#\s+(.+)/);
    if (heading) docs.push({ title: heading[1].trim(), url: "", text: "" });
    else {
      if (!docs.length) docs.push({ title: "Your text", url: "", text: "" });
      docs.at(-1).text += `${line}\n`;
    }
  }
  return docs.filter((d) => d.text.trim());
}

let explain = (error) => error.message;
async function connect() {
  const { Anthropic, betaJSONSchemaOutputFormat } = await import("./vendor/anthropic.js");
  const { claude, claudeWeb } = await import("../src/claude.js");
  // The visitor's own key stays in this tab, which is why browser use is switched on.
  const client = new Anthropic({ apiKey: $("key").value.trim(), dangerouslyAllowBrowser: true });
  explain = (error) => {
    if (error instanceof Anthropic.AuthenticationError) return "Anthropic did not accept that API key.";
    if (error instanceof Anthropic.RateLimitError) return "Anthropic's rate limit was reached. Wait a minute and try again.";
    if (error instanceof Anthropic.APIConnectionError) return "Could not reach Anthropic. Check your connection.";
    return error.message;
  };
  return { model: claude(client, betaJSONSchemaOutputFormat), web: claudeWeb(client) };
}

const SOURCES = { wikipedia: "Wikipedia", web: "the web", own: "your own text" };
const WRITERS = { quotes: "no AI model, sentences copied from the sources", key: "Claude", viewer: "Claude" };

$("form").onsubmit = async (event) => {
  event.preventDefault();
  const [question, from, by] = [$("question").value.trim(), $("source").value, $("writer").value];
  if (!question) return;
  const needsKey = by === "key" || from === "web";
  if (needsKey && !$("key").value.trim()) { $("status").textContent = "Enter an Anthropic API key first."; $("key").focus(); return; }
  running = new AbortController();
  const { signal } = running;
  $("start").disabled = true;
  $("stop").hidden = false;
  try {
    const connection = needsKey && await connect();
    const docs = from === "own" && ownDocuments($("own").value);
    if (docs && !docs.length) throw new Error("Paste some text to search first.");
    const source = docs ? documents(docs) : from === "web" ? connection.web : wikipedia();
    const writer = by === "quotes" ? new QuoteWriter() : new ModelWriter(by === "key" ? connection.model : viewerClaude(sample, signal));
    let classify;
    let checkedBy = "";
    try { classify = await loadChecker(); } catch { checkedBy = " Checked by wording only, because the checking model can't load here."; }
    signal.throwIfAborted();
    $("route").replaceChildren();
    $("report").replaceChildren();
    $("byline").textContent = "";
    $("copy").hidden = true;
    $("evidence").replaceChildren(make("p", "Sources will show here."));
    $("report-title").textContent = question;
    $("examples").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false"));
    $("status").textContent = "Searching";
    const parts = [];
    const report = await research(question, {
      source, writer, classify, signal,
      onEvent(e) {
        if (e.type === "plan") parts.push(...e.parts.map((p) => p.question));
        const shown = step(e, parts);
        if (shown) { showStep(shown); $("status").textContent = shown.title; }
      },
    });
    showReport(report, `Searched ${SOURCES[from]}. Written by ${WRITERS[by]}.${checkedBy}`);
    $("status").textContent = report.problems.length ? `Finished, with a problem: ${report.problems.join("; ")}` : "Finished";
  } catch (error) {
    if (!signal.aborted) console.error(error);
    $("status").textContent = signal.aborted ? "Stopped" : `Stopped: ${error instanceof TypeError && from === "wikipedia" ? "could not reach Wikipedia." : explain(error)}`;
  } finally {
    $("start").disabled = false;
    $("stop").hidden = true;
  }
};
$("stop").onclick = () => running?.abort();

function showOptions() {
  $("key-row").hidden = !($("writer").value === "key" || $("source").value === "web");
  $("own-row").hidden = $("source").value !== "own";
}
$("source").onchange = $("writer").onchange = showOptions;
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(toMarkdown(current)); $("copy").textContent = "Copied"; } catch { $("copy").textContent = "Copying was blocked"; }
  setTimeout(() => { $("copy").textContent = "Copy as Markdown"; }, 2000);
};

// Inside claude.ai a page can't reach Wikipedia or take a key, but it can use the visitor's own Claude.
if (window.claude?.use) {
  for (const value of ["wikipedia", "web"]) $("source").querySelector(`[value=${value}]`).remove();
  $("writer").querySelector("[value=key]").remove();
  window.claude.use("sample").then((found) => {
    if (!found) return;
    sample = found;
    $("writer").querySelector("[value=viewer]").hidden = false;
    if (!running) $("writer").value = "viewer";
  });
}

// ---- Recorded runs and scores ----

const { byline, runs, ownText, ownQuestion } = await load("web/examples.json");
$("own").value = ownText;
$("question").value = window.claude?.use ? ownQuestion : "Why did the Tacoma Narrows Bridge collapse?";
runs.forEach((run, i) => {
  const button = make("button", run.report.question);
  button.type = "button";
  button.onclick = () => {
    if (running && !$("stop").hidden) return;
    $("examples").querySelectorAll("button").forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
    $("route").replaceChildren();
    run.steps.forEach(showStep);
    showReport(run.report, byline);
  };
  $("examples").append(button);
});
showOptions();
$("examples").querySelector("button")?.click();

const results = await load("eval/results.json").catch(() => null);
if (results) {
  const percent = (x) => `${Math.round(x * 100)}%`;
  $("finding").textContent = results.finding;
  $("method").textContent = results.method;
  $("caveat").textContent = results.caveat;
  for (const { title, key } of results.charts) {
    const chart = make("div");
    chart.append(make("h3", title));
    for (const row of results.rows) {
      const bar = make("div", undefined, row.chosen ? "bar chosen" : "bar");
      const track = make("div");
      const fill = make("i");
      fill.style.width = percent(row[key]);
      track.append(fill);
      bar.append(make("span", row.name), track, make("b", percent(row[key])));
      chart.append(bar);
    }
    $("bars").append(chart);
  }
  $("results").hidden = false;
}

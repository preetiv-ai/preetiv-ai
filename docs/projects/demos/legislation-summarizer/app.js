{
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const { index, idf, results } = window.DATA;
  const SAMPLE = `Community Garden Act (made-up example)
Part 1 Gardens
1 Purpose
The purpose of this Act is to help communities to grow food on council land.
2 Council must keep list of land
(1) A council must keep a public list of land that is suitable for a community garden.
(2) The council must review the list every 2 years.
3 Application for garden
Any 5 or more residents may apply to the council for permission to run a community garden on listed land.
4 Offence to damage garden
A person who intentionally damages a community garden commits an offence and is liable on conviction to a fine not exceeding $500.`;
  let act = null, meta = null, part = null, request = 0;

  const cite = n => {
    const s = part.sections.find(x => x.number === n);
    return s ? `<button class="s" data-s="${esc(n)}">s ${esc(n)} ${esc(s.heading)}</button>` : "";
  };

  function open(n) {
    const s = part.sections.find(x => x.number === n);
    if (!s) return;
    $("dh").textContent = `${s.number} ${s.heading}`;
    $("db").innerHTML = s.lines.map(l => `<p>${esc(l)}</p>`).join("");
    $("dlg").showModal();
    $("dlg").scrollTop = 0;
  }

  function show() {
    const max = +$("len").value, w = part.written;
    const picked = Legsum.summarize(part.title, part.sections, max, idf);
    const used = new Set([...picked.map(x => x.section), ...(w ? w.points.flatMap(p => p.sections) : [])]);
    $("name").textContent = part.number ? `Part ${part.number}: ${part.title}` : part.title;
    const count = part.sections.reduce((n, s) => n + s.lines.join(" ").split(/\s+/).length, 0);
    $("about").innerHTML = `${part.sections.length} ${part.sections.length === 1 ? "section" : "sections"}, ${count.toLocaleString("en-NZ")} words.` +
      (meta ? ` <a href="${esc(meta.url)}">${esc(meta.title)}</a>, version of ${new Date(meta.date + "T12:00").toLocaleDateString("en-NZ", { day: "numeric", month: "long", year: "numeric" })}.` : "");
    const long = part.sections.map(s => s.lines.join(" ").length), top = Math.max(...long, 1);
    $("strip").innerHTML = part.sections.map((s, i) =>
      `<button data-s="${esc(s.number)}" class="${used.has(s.number) ? "on" : ""}" style="height:${(6 + 94 * Math.sqrt(long[i] / top)).toFixed(1)}%" title="${esc(s.number)} ${esc(s.heading)}" aria-label="Section ${esc(s.number)}, ${esc(s.heading)}"></button>`).join("");
    $("lenv").textContent = `about ${max} words`;
    $("quotes").innerHTML = picked.map(x => `<li><p class="law">${esc(x.text)}</p>${cite(x.section)}</li>`).join("") || "<li>No text was found to summarize.</li>";
    $("plain").innerHTML = `<h3>Plain English, written by AI</h3>` + (w
      ? `<p>${esc(w.overview)}</p><ul>${w.points.map(p => `<li><p>${esc(p.text)}</p>${p.sections.map(cite).join("")}${p.problems.map(x => `<p class="warn">Check this point. ${esc(x)}.</p>`).join("")}</li>`).join("")}</ul>
         <p class="soft" style="margin-top:12px">Written ahead of time by Qwen3-1.7B, a small open model. It misses topics and sometimes gets the law wrong, so open the section to check.</p>`
      : `<p>The AI version isn't available for text you paste, because this page has no AI model behind it. Run the Python version on your computer to get one.</p>`);
    $("drafters").innerHTML = part.drafters ? `<h3>What the Act's own drafters say</h3><p class="law">${esc(part.drafters.replace(/[:;]$/, "."))}</p><p class="soft">From section ${esc(part.drafters_section)} of the Act. Neither summary above was given this text.</p>` : "";
  }

  function setAct(a, m) {
    act = a; meta = m;
    $("part").innerHTML = act.parts.map((p, i) => `<option value="${i}">${esc(p.number ? `Part ${p.number}: ${p.title}` : p.title)}</option>`).join("");
    const first = act.parts.findIndex(p => p.drafters && p.number !== "1");
    $("part").value = Math.max(first, 0);
    part = act.parts[$("part").value];
    show();
  }

  function load(id) {
    const own = id === "own", mine = ++request;
    $("paste").hidden = !own;
    if (own) return runOwn();
    const m = index.find(a => a.id === id), ready = () => mine === request && setAct(window.DATA[id], m);
    if (window.DATA[id]) return ready();
    const s = document.createElement("script");
    s.src = `data/${id}.js`;
    s.onload = ready;
    s.onerror = () => { $("about").textContent = "This Act could not be loaded. Reload the page to try again."; };
    document.body.append(s);
  }

  function runOwn() {
    const parsed = Legsum.parseAct($("text").value);
    parsed.parts = parsed.parts.filter(p => p.sections.length);
    if (parsed.parts.length) setAct(parsed, null);
  }

  $("act").innerHTML = index.map(a => `<option value="${esc(a.id)}">${esc(a.title)}</option>`).join("") + `<option value="own">Paste your own text</option>`;
  $("text").value = SAMPLE;
  $("act").onchange = e => load(e.target.value);
  $("part").onchange = e => { part = act.parts[e.target.value]; show(); };
  $("len").oninput = show;
  $("run").onclick = runOwn;
  $("dc").onclick = () => $("dlg").close();
  $("dlg").onclick = e => { if (e.target === $("dlg")) $("dlg").close(); };
  $("out").onclick = e => { const b = e.target.closest("[data-s]"); if (b) open(b.dataset.s); };

  const NAMES = { abstractive: "Plain English (AI)", headings: "List of section headings", extractive: "Key provisions", lead: "First provisions in the Part", textrank: "TextRank", random: "Random provisions" };
  const rows = Object.entries(NAMES).map(([k, name]) => [k, name, results.methods[k].rouge1]).sort((a, b) => b[2] - a[2]);
  $("score").innerHTML = `<h2>How close each method gets to the drafters' own wording</h2>
    <p>${results.parts} Parts from ${results.acts} Acts were summarized with the drafters' overview hidden, then compared with it. The score is ROUGE-1, which measures shared words from 0 to 100. It does not measure whether a summary is legally right.</p>
    <div class="bars">${rows.map(([k, name, v]) => `<div class="${/^(abs|ext)/.test(k) ? "us" : ""}"><span>${name}</span><i style="width:${v * 2}%"></i><b>${v.toFixed(1)}</b></div>`).join("")}</div>
    <h3>Is the AI version right?</h3>
    <p>${results.review.checked} AI points that passed the automatic checks were picked at random and compared with the law by Claude, not by a lawyer. ${results.review.right} were right, ${results.review.loose} left out a condition that matters, and ${results.review.wrong} were wrong. The automatic checks flag ${results.points_flagged} of all ${results.points} points, so they miss most mistakes.</p>`;
  load(index[0].id);
}

{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  $("#year").textContent = new Date().getFullYear();

  /* ---------- theme (dark by default) ---------- */
  const root = document.documentElement;
  try { const t = localStorage.getItem("theme"); if (t) root.dataset.theme = t; } catch (e) {}
  const toggleTheme = () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
  };
  $("#themeToggle").addEventListener("click", toggleTheme);

  /* ---------- neural network canvas ---------- */
  const canvas = $("#net");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, nodes = [], edges = [], pulses = [], mouse = { x: -999, y: -999 };
  const layers = [4, 6, 7, 6, 3];
  const build = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    nodes = []; edges = [];
    const wide = W > 900;
    const x0 = wide ? W * 0.52 : W * 0.08, x1 = wide ? W * 0.97 : W * 0.92;
    const y0 = wide ? H * 0.12 : H * 0.08, y1 = wide ? H * 0.88 : H * 0.5;
    layers.forEach((n, li) => {
      const x = x0 + (x1 - x0) * (li / (layers.length - 1));
      for (let i = 0; i < n; i++) {
        const y = y0 + (y1 - y0) * ((i + 1) / (n + 1));
        nodes.push({ x, y, bx: x, by: y, li, a: 0, ph: Math.random() * 6.28 });
      }
    });
    nodes.forEach((a) => nodes.forEach((b) => { if (b.li === a.li + 1) edges.push({ a, b, w: Math.random() }); }));
  };
  const cssVar = (n) => getComputedStyle(root).getPropertyValue(n).trim();
  let t0 = 0;
  const draw = (t) => {
    const cyan = cssVar("--cyan"), violet = cssVar("--violet"), light = root.dataset.theme === "light";
    ctx.clearRect(0, 0, W, H);
    // spawn signals from the input layer
    if (!reduced && t - t0 > 260) {
      t0 = t;
      const starts = edges.filter((e) => e.a.li === 0);
      const e = starts[(Math.random() * starts.length) | 0];
      if (e) pulses.push({ e, p: 0 });
    }
    nodes.forEach((n) => {
      const dx = mouse.x - n.bx, dy = mouse.y - n.by, d = Math.hypot(dx, dy);
      const pull = d < 140 ? (1 - d / 140) * 10 : 0;
      n.x = n.bx + (d ? (dx / d) * pull : 0) + Math.sin(t / 1400 + n.ph) * 2;
      n.y = n.by + (d ? (dy / d) * pull : 0) + Math.cos(t / 1600 + n.ph) * 2;
      n.a *= 0.94;
    });
    edges.forEach((e) => {
      ctx.strokeStyle = light ? `rgba(15,23,42,${0.05 + e.w * 0.07})` : `rgba(148,163,184,${0.05 + e.w * 0.09})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.lineTo(e.b.x, e.b.y); ctx.stroke();
    });
    pulses = pulses.filter((p) => {
      p.p += 0.022;
      const { a, b } = p.e;
      const x = a.x + (b.x - a.x) * p.p, y = a.y + (b.y - a.y) * p.p;
      ctx.strokeStyle = cyan; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(a.x + (b.x - a.x) * Math.max(0, p.p - 0.18), a.y + (b.y - a.y) * Math.max(0, p.p - 0.18)); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = cyan; ctx.shadowColor = cyan; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.28); ctx.fill(); ctx.shadowBlur = 0;
      if (p.p >= 1) {
        b.a = 1;
        const next = edges.filter((e) => e.a === b);
        if (next.length) {
          const fan = Math.random() < 0.35 ? 2 : 1;
          for (let i = 0; i < fan; i++) pulses.push({ e: next[(Math.random() * next.length) | 0], p: 0 });
        }
        return false;
      }
      return true;
    });
    if (pulses.length > 60) pulses.splice(0, pulses.length - 60);
    nodes.forEach((n) => {
      const out = n.li === layers.length - 1;
      ctx.fillStyle = light ? "#ffffff" : "#0a0e1a";
      ctx.strokeStyle = out ? violet : cyan;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.55 + n.a * 0.45;
      if (n.a > 0.05) { ctx.shadowColor = out ? violet : cyan; ctx.shadowBlur = 18 * n.a; }
      ctx.beginPath(); ctx.arc(n.x, n.y, out ? 6 : 4.5, 0, 6.28); ctx.fill(); ctx.stroke();
      if (n.a > 0.05) { ctx.fillStyle = out ? violet : cyan; ctx.globalAlpha = n.a; ctx.beginPath(); ctx.arc(n.x, n.y, 2.6, 0, 6.28); ctx.fill(); }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    });
    if (!reduced) requestAnimationFrame(draw);
  };
  const netObserver = new ResizeObserver(() => { build(); if (reduced) draw(0); });
  netObserver.observe(canvas);
  canvas.parentElement.addEventListener("pointermove", (e) => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
  canvas.parentElement.addEventListener("pointerleave", () => { mouse.x = mouse.y = -999; });
  if (!reduced) requestAnimationFrame(draw);

  /* ---------- typed line ---------- */
  const words = ["building LLM agents", "embedding AI into workflows", "shipping ML behind APIs", "keeping humans in the loop"];
  const typed = $("#typed");
  if (!reduced) {
    let w = 0, i = words[0].length, del = true;
    const tick = () => {
      typed.textContent = words[w].slice(0, i);
      if (del) { i--; if (i < 0) { del = false; w = (w + 1) % words.length; i = 0; } setTimeout(tick, 30); }
      else { i++; if (i > words[w].length) { del = true; i = words[w].length; setTimeout(tick, 2200); return; } setTimeout(tick, 60); }
    };
    setTimeout(tick, 2400);
  }

  /* ---------- reveal + counters ---------- */
  const countUp = (el) => {
    const target = +el.dataset.count;
    if (reduced) { el.textContent = target; return; }
    const s = performance.now();
    const step = (t) => { const p = Math.min((t - s) / 1100, 1); el.textContent = Math.round(target * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const revealObserver = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    $$("[data-count]", e.target).forEach(countUp);
    revealObserver.unobserve(e.target);
  }), { threshold: 0.1 });
  $$(".reveal, .metrics").forEach((el) => revealObserver.observe(el));

  /* ---------- ask my resume (scripted) ---------- */
  const qa = [
    ["What does Preeti do?", "I'm an AI Engineer. I build AI that works inside the tools teams already use: LLM agents with human review built in, automated workflows, and ML models served behind production APIs."],
    ["What's her best project?", "Professional AI Delivery Team: six specialist AI roles (PM, architect, UX, developer, QA, DevOps) with 66 skills that run inside an AI assistant. Work moves between roles, and a human approves each stage before anything goes further."],
    ["How does she design AI workflows?", "Start from the process people already follow, pick the few steps where AI clearly helps, wire it into existing tools with clear inputs and outputs, and put a human review gate in front of anything that matters."],
    ["What's her tech stack?", "Python first, with 280 completed skills across 14 domains. Highlights: LLMs and generative AI, ML and deep learning, FastAPI and Django services, databases including vector stores, and Docker, Kubernetes, AWS and Azure to run it all in production. The Skills section has the full searchable list."],
    ["Education?", "Master of Artificial Intelligence from the University of Auckland (2026), plus certifications in Azure AI services, GitHub Copilot, Docker and Python."],
    ["Is she open to work?", "Yes. Open to AI engineering roles: LLM agents, AI workflow automation and applied ML. The quickest way to reach her is LinkedIn (link at the bottom of the page)."],
  ];
  const log = $("#chatLog"), chips = $("#chatChips");
  let busy = false;
  const addMsg = (cls, html) => { const d = document.createElement("div"); d.className = "msg " + cls; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; };
  const ask = (q, a) => {
    if (busy) return;
    busy = true; $$("button", chips).forEach((b) => (b.disabled = true));
    addMsg("user", esc(q));
    const bot = addMsg("bot typing", '<span class="who">resume-assistant</span><span class="txt"></span>');
    const txt = $(".txt", bot);
    const tokens = a.split(/(\s+)/);
    let i = 0;
    const done = () => { bot.classList.remove("typing"); busy = false; $$("button", chips).forEach((b) => (b.disabled = false)); };
    if (reduced) { txt.textContent = a; done(); return; }
    setTimeout(function stream() {
      txt.textContent += tokens.slice(i, i + 2).join(""); i += 2;
      log.scrollTop = log.scrollHeight;
      if (i < tokens.length) setTimeout(stream, 28 + Math.random() * 40); else done();
    }, 450);
  };
  chips.innerHTML = qa.map(([q], i) => `<button data-i="${i}">${esc(q)}</button>`).join("");
  chips.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) ask(...qa[+b.dataset.i]); });
  addMsg("bot", '<span class="who">resume-assistant</span>Hi! Ask me anything below about Preeti\'s work, skills or projects.');


  /* ---------- skills dashboard ---------- */
  {
    const D = typeof SKILL_DOMAINS !== "undefined" ? SKILL_DOMAINS : [];
    const total = D.reduce((n, d) => n + d.cats.reduce((m, c) => m + c.items.length, 0), 0);
    const grid = $("#skGrid"), panel = $("#skPanel"), search = $("#skSearch"), count = $("#skCount");
    $("#skTotal").textContent = total;
    $("#skDomains").textContent = D.length;
    const startIdx = Math.max(0, D.findIndex((d) => /AI & Machine/.test(d.name)));
    let current = startIdx, query = "";
    const size = (d) => d.cats.reduce((m, c) => m + c.items.length, 0);
    const hit = (t) => !query || t.toLowerCase().includes(query);
    const hl = (t) => {
      if (!query) return esc(t);
      const i = t.toLowerCase().indexOf(query);
      return i < 0 ? esc(t) : esc(t.slice(0, i)) + "<mark>" + esc(t.slice(i, i + query.length)) + "</mark>" + esc(t.slice(i + query.length));
    };
    const matches = (d) => d.cats.reduce((m, c) => m + (query && c.name.toLowerCase().includes(query) ? c.items.length : c.items.filter(hit).length), 0);
    const renderGrid = () => {
      grid.innerHTML = D.map((d, i) => {
        const n = size(d), m = query ? matches(d) : n;
        return `<button class="dom${i === current ? " active" : ""}${query && !m ? " none" : ""}" role="tab" aria-selected="${i === current}" data-i="${i}">
          <span class="top"><span>${esc(d.id)}</span><b>${query ? m + " match" + (m === 1 ? "" : "es") : n + "/" + n + " ✓"}</b></span>
          <span class="nm">${esc(d.name)}</span><span class="bar"><i style="width:100%"></i></span></button>`;
      }).join("");
    };
    const renderPanel = () => {
      const d = D[current];
      if (!d) { panel.innerHTML = ""; return; }
      const cats = d.cats.map((c) => {
        const catHit = query && c.name.toLowerCase().includes(query);
        const items = c.items.filter((t) => catHit || hit(t));
        return items.length ? `<div class="sk-cat"><h4>${esc(c.name)}</h4><ul>${items.map((t) => `<li><span>${hl(t)}</span></li>`).join("")}</ul></div>` : "";
      }).join("");
      panel.innerHTML = `<div class="fade"><h3>${esc(d.name)} <small>${size(d)}/${size(d)} completed</small></h3>${cats ? `<div class="sk-cats">${cats}</div>` : `<p class="sk-empty">No skills in this domain match "${esc(query)}".</p>`}</div>`;
    };
    grid.addEventListener("click", (e) => { const b = e.target.closest(".dom"); if (!b) return; current = +b.dataset.i; renderGrid(); renderPanel(); });
    search.addEventListener("input", () => {
      query = search.value.trim().toLowerCase();
      if (query) {
        const found = D.reduce((n, d) => n + matches(d), 0);
        count.textContent = found + " found";
        if (!matches(D[current])) { const f = D.findIndex((d) => matches(d) > 0); if (f >= 0) current = f; }
      } else count.textContent = "";
      renderGrid(); renderPanel();
    });
    $("#skPrint").innerHTML = D.map((d) => `<p><b>${esc(d.name)}</b> · ${d.cats.map((c) => esc(c.name)).join(", ")}</p>`).join("");
    renderGrid(); renderPanel();
  }

  /* ---------- pipeline ---------- */
  const stages = [
    ["map", "Map the process", "Start with how people already work: the tools they open, the hand-offs, where work waits and where mistakes creep in.", "<b>input</b>  a team's real workflow\n<b>output</b> roles, hand-offs, pain points"],
    ["select", "Find the AI step", "Pick the steps where an assistant or model clearly adds value, and leave the rest alone. Not everything needs AI.", "<b>keep</b>   human judgement, sign-off\n<b>add AI</b> drafting, reviewing, checking"],
    ["embed", "Wire it in", "Put the AI inside the tools the team already uses, with clear inputs, outputs and hand-offs, so nobody has to change how they work to use it.", "PM → Architect → UX → Dev → QA → DevOps\n<b>each</b> with its own skills and outputs"],
    ["review", "Human in the loop", "Every stage stops for a person to review drafts, approve a version or ask for changes before anything moves downstream.", "draft → <b>review</b> → approve v1.2 → next\nnothing ships without a human yes"],
    ["ship", "Ship & evaluate", "Package, validate and version the workflow so it is repeatable across projects, then measure what actually changes for the team.", "<b>eval</b>     automated validation per skill\n<b>release</b>  versioned, repeatable packaging"],
  ];
  const flow = $("#flow"), detail = $("#flowDetail");
  flow.innerHTML = stages.map(([id, name], i) => (i ? '<span class="wire"><i></i></span>' : "") + `<button class="node" role="tab" data-i="${i}"><small>${String(i).padStart(2, "0")} · ${id}</small><b>${name}</b></button>`).join("");
  const nodesEls = $$(".node", flow);
  const show = (i) => {
    nodesEls.forEach((n, j) => { n.classList.toggle("active", i === j); n.setAttribute("aria-selected", i === j); });
    const [id, name, desc, ex] = stages[i];
    detail.innerHTML = `<div class="fade"><p class="kicker mono">stage_${i} · ${id}</p><h3>${name}</h3><p class="muted">${desc}</p></div><pre class="fade">${ex}</pre>`;
  };
  let auto = reduced ? null : setInterval(() => show((nodesEls.findIndex((n) => n.classList.contains("active")) + 1) % stages.length), 4500);
  flow.addEventListener("click", (e) => { const b = e.target.closest(".node"); if (!b) return; clearInterval(auto); show(+b.dataset.i); });
  show(0);

  /* ---------- project filters ---------- */
  $("#filters").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip"); if (!chip) return;
    $$("#filters .chip").forEach((c) => c.classList.toggle("active", c === chip));
    const f = chip.dataset.filter;
    $$(".model").forEach((m) => m.classList.toggle("dim", f !== "all" && !m.dataset.tags.split(" ").includes(f)));
  });

  /* ---------- print ---------- */
  addEventListener("beforeprint", () => { typed.dataset.prev = typed.textContent; $$(".reveal").forEach((el) => el.classList.add("in")); });
  $("#printBtn").addEventListener("click", () => window.print());

  /* ---------- command palette ---------- */
  const go = (sel) => () => $(sel).scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  const open = (url) => () => window.open(url, "_blank", "noopener");
  const commands = [
    ["Ask my resume", "section", go("#ask")],
    ["How I put AI into a workflow", "section", go("#pipeline")],
    ["Featured projects", "section", go("#models")],
    ["Skills (280 completed)", "section", go("#stack")],
    ["Experience & education", "section", go("#log")],
    ["Contact", "section", go("#contact")],
    ["Open Professional AI Delivery Team", "project", open("https://github.com/preetiv-ai/Software-team-plugins")],
    ["Open Kia Ora Trails", "project", open("https://github.com/preetiv-ai/nz-trails-offline")],
    ["Open GitHub profile", "link", open("https://github.com/preetiv-ai")],
    ["Open LinkedIn", "link", open("https://www.linkedin.com/in/preeti-dev/")],
    ["Download resume as PDF", "action", () => window.print()],
    ["Toggle light / dark theme", "action", toggleTheme],
  ];
  const pal = $("#palette"), input = $("#paletteInput"), list = $("#paletteList");
  let filtered = commands, sel = 0, lastFocus = null;
  const render = () => {
    list.innerHTML = filtered.map(([label, hint], i) => `<li class="${i === sel ? "sel" : ""}" data-i="${i}"><span>${esc(label)}</span><small>${hint}</small></li>`).join("");
    list.children[sel]?.scrollIntoView({ block: "nearest" });
  };
  const openPal = () => { lastFocus = document.activeElement; pal.hidden = false; input.value = ""; filtered = commands; sel = 0; render(); input.focus(); };
  const closePal = () => { pal.hidden = true; lastFocus?.focus?.(); };
  const exec = (c) => { closePal(); c[2](); };
  list.addEventListener("click", (e) => { const li = e.target.closest("li"); if (li) exec(filtered[+li.dataset.i]); });
  input.addEventListener("input", () => { const q = input.value.toLowerCase().trim(); filtered = commands.filter(([l, h]) => (l + " " + h).toLowerCase().includes(q)); sel = 0; render(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(sel + 1, filtered.length - 1); render(); }
    if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(sel - 1, 0); render(); }
    if (e.key === "Enter" && filtered[sel]) exec(filtered[sel]);
  });
  pal.addEventListener("click", (e) => { if (e.target === pal) closePal(); });
  $("#openPalette").addEventListener("click", openPal);
  addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.hidden ? openPal() : closePal(); }
    if (e.key === "Escape" && !pal.hidden) closePal();
  });
}

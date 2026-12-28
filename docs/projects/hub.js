(() => {
  const { categories, picks, projects } = window.HUB;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const byId = new Map(projects.map((p) => [p.id, p]));

  /* theme, shared with the resume page */
  const root = document.documentElement;
  try { const t = localStorage.getItem("theme"); if (t) root.dataset.theme = t; } catch {}
  $("#theme").onclick = () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("theme", root.dataset.theme); } catch {}
  };

  const card = (p, h) => {
    const img = p.shot ? `<img src="shots/${p.id}.jpg" alt="" loading="lazy" width="600" height="375" />` : "";
    const shot = !img ? "" : p.demo ? `<button class="shot" data-open="${p.id}" tabindex="-1" aria-hidden="true">${img}</button>` : `<div class="shot">${img}</div>`;
    return `<article class="p card">${shot}<div class="body">
      <${h}>${esc(p.name)}</${h}><p>${esc(p.what)}</p>${p.result ? `<p class="res">${esc(p.result)}</p>` : ""}
      <div class="acts">${p.demo ? `<button class="btn ghost small" data-open="${p.id}" aria-label="Open the ${esc(p.name)} demo">Open demo</button>` : `<span class="none">Runs on a computer, no online demo yet</span>`}
      ${p.code ? `<a class="btn ghost small" href="${p.code}" target="_blank" rel="noopener" aria-label="Code for ${esc(p.name)}">Code ↗</a>` : ""}</div></div></article>`;
  };

  const demos = projects.filter((p) => p.demo).length;
  $("#lede").textContent = `${projects.length} projects, ${demos} with a demo you can open right here. Where something was measured, the card gives the result, including when it didn't work.`;
  $("#picksGrid").innerHTML = picks.map((id) => card(byId.get(id), "h3")).join("");

  /* filters */
  let cat = "all";
  const drawCats = () => {
    $("#cats").innerHTML = [["all", "All"], ...Object.entries(categories)].map(([k, n]) => `<button class="chip${k === cat ? " active" : ""}" aria-pressed="${k === cat}" data-cat="${k}">${n}</button>`).join("");
  };
  const draw = () => {
    const words = $("#search").value.toLowerCase().split(/\s+/).filter(Boolean), only = $("#only").checked;
    const hits = projects.filter((p) => (cat === "all" || p.cat === cat) && (!only || p.demo) &&
      words.every((w) => `${p.name} ${p.what} ${p.result} ${categories[p.cat]} ${p.id}`.toLowerCase().includes(w)));
    $("#count").textContent = hits.length ? `${hits.length} ${hits.length === 1 ? "project" : "projects"}` : "Nothing matches. Try another word or topic.";
    $("#list").innerHTML = Object.entries(categories).map(([k, n]) => {
      const g = hits.filter((p) => p.cat === k);
      return g.length ? `<div class="group"><h3>${n}</h3><div class="grid">${g.map((p) => card(p, "h4")).join("")}</div></div>` : "";
    }).join("");
  };
  $("#cats").onclick = (e) => { const b = e.target.closest("[data-cat]"); if (!b) return; cat = b.dataset.cat; drawCats(); $(`[data-cat="${cat}"]`).focus(); draw(); };
  $("#search").oninput = $("#only").onchange = draw;
  drawCats(); draw();

  /* demo viewer: the address carries #demo=<id>, so a demo can be linked and Back closes it */
  const viewer = $("#viewer"), frame = $("#frame");
  let pushed = false;
  const sync = () => {
    const p = byId.get(decodeURIComponent((location.hash.match(/^#demo=(.+)/) || [])[1] || ""));
    if (p?.demo) {
      $("#viewerTitle").textContent = p.name;
      $("#full").href = p.demo;
      frame.title = `${p.name} demo`;
      frame.contentWindow.location.replace(new URL(p.demo, location.href));
      if (!viewer.open) viewer.showModal();
      root.style.overflow = "hidden";
    } else if (viewer.open) {
      viewer.close();
      frame.contentWindow.location.replace("about:blank");
      root.style.overflow = "";
    }
  };
  const leave = () => {
    if (pushed) { pushed = false; history.back(); }
    else { history.replaceState(null, "", location.pathname + location.search); sync(); }
  };
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) { pushed = true; location.hash = `demo=${b.dataset.open}`; } });
  $("#close").onclick = leave;
  viewer.addEventListener("cancel", (e) => { e.preventDefault(); leave(); });
  addEventListener("hashchange", () => { if (!location.hash.startsWith("#demo=")) pushed = false; sync(); });
  sync();
})();

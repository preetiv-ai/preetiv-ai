{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const model = unpackLinks(LINKS);
const KEY = "explainable-recommender-v1";
const COLOURS = ["#b3261e", "#1d4e89", "#6b2d73", "#0f6b62", "#a34700", "#3b3f8f", "#8a1c4a", "#4d5a1e", "#5b3a29", "#28536b"];
const title = i => BOOKS[i][0].replace(/\s*\([^)]*#[^)]*\)\s*$/, "").trim();
const authors = i => BOOKS[i][1].split(", ");
const colour = i => COLOURS[[...BOOKS[i][1]].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) % COLOURS.length];
const points = v => (v < 0 ? "−" : "+") + Math.abs(v * 100).toFixed(1);
const pct = v => Math.round(v * 100) + "%";
const list = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);

// Sample shelves are found by the start of the title, so they survive a retrained book list.
const STARTERS = {
  "Fantasy and space": [["The Hobbit", "Dune", "The Name of the Wind", "Ender's Game", "The Hitchhiker's Guide to the Galaxy", "Harry Potter and the Prisoner of Azkaban", "Good Omens", "Ready Player One", "The Martian", "The Princess Bride", "Neverwhere", "The Lion, the Witch"], ["Twilight", "Eragon"]],
  "Crime and suspense": [["The Girl with the Dragon Tattoo", "Gone Girl", "And Then There Were None", "In the Woods", "The Silence of the Lambs", "The Da Vinci Code", "The Shining", "Sharp Objects", "Shutter Island", "The Firm", "Mystic River"], ["The Alchemist"]],
  "Classics": [["Pride and Prejudice", "Jane Eyre", "1984", "To Kill a Mockingbird", "Crime and Punishment", "The Great Gatsby", "The Picture of Dorian Gray", "Frankenstein", "Lord of the Flies", "The Count of Monte Cristo", "Rebecca"], ["The Catcher in the Rye"]],
  "True stories and ideas": [["A Short History of Nearly Everything", "Thinking, Fast and Slow", "The Immortal Life of Henrietta Lacks", "Into the Wild", "Quiet", "Freakonomics", "Outliers", "The Devil in the White City", "Born to Run", "Bossypants", "Unbroken"], ["Eat, Pray, Love"]],
};
const byTitle = t => BOOKS.findIndex(b => b[0].startsWith(t));
const FIRST_PICK = { "Fantasy and space": "American Gods" }; // more than one reason, so a better first example
const starter = name => {
  const [liked, disliked] = STARTERS[name].map(a => a.map(byTitle).filter(i => i >= 0));
  return { liked, disliked, ignored: [], pick: FIRST_PICK[name] ? byTitle(FIRST_PICK[name]) : null, spine: null, newAuthors: false, starter: name };
};

let S, past = [], view;
const read = () => [...S.liked, ...S.disliked];

function compute() {
  const mine = new Set(read().flatMap(authors));
  const allow = S.newAuthors ? j => !authors(j).some(a => mine.has(a)) : undefined;
  const x = profile(model, S.liked, S.disliked, S.ignored);
  const now = ranking(model, x, read(), allow);
  const before = ranking(model, profile(model, S.liked, S.disliked), read(), allow);
  const top = S.liked.length ? now.order.filter(j => now.scores[j] > 0).slice(0, 10) : [];
  if (!S.liked.length) S.pick = null;
  else if (S.pick == null || now.order.indexOf(S.pick) < 0) S.pick = top[0] ?? null;
  view = { x, now, before, top, allow };
}

function change(edit) {
  past.push(JSON.stringify(S));
  if (past.length > 50) past.shift();
  edit(S);
  draw();
}
const without = (a, i) => a.filter(j => j !== i);
function rate(i, where) {
  change(s => {
    s.liked = without(s.liked, i); s.disliked = without(s.disliked, i); s.ignored = without(s.ignored, i);
    if (where) s[where].push(i);
    if (s.spine === i && !where) s.spine = null;
    s.starter = "";
  });
}

function drawShelf() {
  const full = S.pick == null ? [] : reasons(model, view.x, S.pick);
  const pull = new Map(full.map(r => [r.book, r.part])), most = Math.max(1e-9, ...full.map(r => r.part));
  const spine = (i, no) => {
    const rise = Math.max(0, pull.get(i) || 0) / most;
    return `<button class="spine${no ? " no" : ""}${S.ignored.includes(i) ? " off" : ""}" data-spine="${i}" aria-pressed="${S.spine === i}"
      title="${esc(title(i))}" style="background-color:${colour(i)};height:${66 + i * 37 % 14}%;transform:translateY(${-rise * 44}px)">${esc(title(i))}</button>`;
  };
  $("shelf").innerHTML = read().length ? S.liked.map(i => spine(i)).join("") +
    (S.disliked.length ? `<span class="gap">Disliked</span>` + S.disliked.map(i => spine(i, true)).join("") : "")
    : "<p>Your shelf is empty. Search for a book you liked, or choose a sample shelf.</p>";
  const i = S.spine;
  $("spinebar").innerHTML = i == null ? (read().length ? "<span>Select a book on the shelf to change or remove it.</span>" : "") :
    `<b>${esc(title(i))}</b> <button data-rate="${S.liked.includes(i) ? "disliked" : "liked"}" data-book="${i}">${S.liked.includes(i) ? "I didn’t like it" : "I liked it"}</button>
     <button data-ignore="${i}">${S.ignored.includes(i) ? "Count it again" : "Ignore it"}</button><button data-rate="" data-book="${i}">Remove</button>`;
}

function drawCovers() {
  const old = new Set(view.before.order.slice(0, 10));
  $("covers").innerHTML = view.top.map((j, n) => `<button class="cover" data-pick="${j}" aria-pressed="${S.pick === j}" style="background:${colour(j)}">
    <i>${n + 1}${old.has(j) ? "" : ", new to the list"}</i><b>${esc(title(j))}</b><span>${esc(authors(j)[0])}</span></button>`).join("") ||
    "<p>Nothing to recommend yet. Add a book you liked.</p>";
}

function drawPanel() {
  const j = S.pick;
  $("why").hidden = j == null;
  if (j == null) return;
  const all = reasons(model, profile(model, S.liked, S.disliked), j);
  const live = all.filter(r => !S.ignored.includes(r.book));
  const ups = live.filter(r => r.part > 0), downs = live.filter(r => r.part < 0).reverse();
  const pull = ups.reduce((a, r) => a + r.part, 0), score = view.now.scores[j];
  const rank = view.now.order.indexOf(j) + 1, was = view.before.order.indexOf(j) + 1;
  const lead = ups.slice(0, 2), widest = Math.max(1e-9, ...all.map(r => Math.abs(r.part)));
  const how = r => (S.liked.includes(r.book) ? "You liked it" : "You didn’t like it");
  const big = all.filter((r, n) => n < 8 || r.part < -0.005), rest = all.filter(r => !big.includes(r) && !S.ignored.includes(r.book));
  const row = r => {
    const off = S.ignored.includes(r.book);
    return `<div class="reason${off ? " off" : ""}"><span class="t">${esc(title(r.book))}<br><small>${how(r)}</small></span>
      <span class="num">${off ? "0" : points(r.part)}</span><button data-ignore="${r.book}" aria-label="${off ? "Count" : "Ignore"} ${esc(title(r.book))}">${off ? "Count" : "Ignore"}</button>
      <div class="bar"><i class="${r.part > 0 ? "up" : "down"}" style="left:0;width:${off ? 0 : Math.abs(r.part) / widest * 100}%"></i></div></div>`;
  };
  const genres = BOOKS[j][3], linked = new Set(live.filter(r => r.part > 0).map(r => r.book));
  const alike = S.liked.filter(i => !S.ignored.includes(i) && !linked.has(i) && BOOKS[i][3].some(g => genres.includes(g)));
  const drop = rank <= 10 ? fewestToDrop(model, view.x, read(), j, 10, view.allow) : null;
  $("panel").innerHTML = `<div class="top"><div><h2>${esc(title(j))}</h2>
      <p>${esc(BOOKS[j][1])}${BOOKS[j][2] ? ", " + (BOOKS[j][2] < 0 ? -BOOKS[j][2] + " BC" : BOOKS[j][2]) : ""}. ${esc(genres.join(", "))}</p></div>
    <div class="acts"><button data-rate="liked" data-book="${j}">Read it, liked it</button><button data-rate="disliked" data-book="${j}">Not for me</button></div></div>
    <p class="big">${lead.length ? `It is here mostly because you ${list(lead.map(r => (S.liked.includes(r.book) ? "liked " : "didn’t like ") + `<b>${esc(title(r.book))}</b>`))}. ${ups.length > 2 ? `That is ${pct(lead.reduce((a, r) => a + r.part, 0) / pull)} of what pulls it up.` : "Nothing else on your shelf pulls it up."}` : "Nothing on your shelf pulls this book up now."}
      ${downs.length && downs[0].part < -0.005 ? `<b>${esc(title(downs[0].book))}</b> holds it back most.` : ""}</p>
    <div class="two"><div><h3>What each book adds to the score</h3>${big.map(row).join("")}
      ${rest.length ? `<div class="sum" style="font-weight:400"><span>${rest.length} smaller ${rest.length > 1 ? "links" : "link"}</span><span>${points(rest.reduce((a, r) => a + r.part, 0))}</span></div>` : ""}
      <div class="sum"><span>Score</span><span>${points(score)}</span></div></div>
    <div class="side"><div aria-live="polite"><h3>Place in your list</h3><p class="big"><b>${rank}</b> of ${view.now.order.length.toLocaleString("en")}${rank === was ? "" : `, ${rank > was ? "down" : "up"} from ${was} before you ignored ${S.ignored.length === 1 ? "a book" : S.ignored.length + " books"}`}</p>
      ${S.ignored.length ? `<button data-all>Count every book again</button>` : ""}</div>
      <div><h3>What would take it off?</h3>${drop ? `<p>Without ${list(drop.map(i => `<b>${esc(title(i))}</b>`))}, it leaves your first ten.</p><button data-drop="${drop.join()}">Try it</button>` : `<p>${rank > 10 ? "It is already outside your first ten." : "It stays in your first ten even without its ten strongest reasons, or until nothing is left to pull it."}</p>`}</div>
      ${alike.length ? `<div><h3>Sounds related, but isn’t a reason</h3><p>These share a genre with it, but do not pull it up:</p><ul>${alike.slice(0, 4).map(i => `<li>${esc(title(i))}</li>`).join("")}</ul></div>` : ""}</div></div>`;
}

function draw() {
  compute(); drawShelf(); drawCovers(); drawPanel();
  $("undo").disabled = !past.length;
  $("newauthors").checked = S.newAuthors;
  $("starter").value = S.starter;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
}

function search() {
  const words = $("search").value.toLowerCase().split(/\s+/).filter(Boolean), mine = new Set(read());
  if (!words.length) return void ($("found").innerHTML = "");
  const hits = [];
  for (let i = 0; i < BOOKS.length && hits.length < 6; i++) {
    const text = (BOOKS[i][0] + " " + BOOKS[i][1]).toLowerCase();
    if (!mine.has(i) && words.every(w => text.includes(w))) hits.push(i);
  }
  $("found").innerHTML = hits.map(i => `<div><span><b>${esc(title(i))}</b><br>${esc(authors(i)[0])}</span>
    <button data-rate="liked" data-book="${i}">Liked</button><button data-rate="disliked" data-book="${i}">Didn’t</button></div>`).join("") ||
    "<div><span>No match in these 3,000 books, or it is already on your shelf.</span></div>";
}

function results() {
  const r = RESULTS.reasons, m = RESULTS.models, n = v => v.toLocaleString("en");
  const bars = (rows, on, max, text) => rows.map(([name, v]) => `<div class="pick${name === on ? " on" : ""}"><span>${esc(name)}</span><div class="track"><i style="width:${v / max * 100}%"></i></div><b>${text(v)}</b></div>`).join("");
  const names = { "Largest part of the score": "The largest bar, as on this page", "Most similar genres": "The liked book with the closest genres", "Your most popular book": "The most popular book they liked", "A random liked book": "Any liked book, at random" };
  $("nrec").textContent = n(r.recommendations);
  $("pickers").innerHTML = "<p><b>How often the recommendation left the top ten</b></p>" + bars(Object.entries(r.pickers).map(([k, v]) => [names[k], v.leaves_top_10]), names["Largest part of the score"], 0.6, pct);
  const g = r.pickers["Most similar genres"];
  $("pickernote").textContent = `The closest-genre book was the true main reason ${pct(g.is_the_top_reason)} of the time. In ${pct(g.had_no_pull)} of cases it did not pull the recommendation up at all. These readers had liked ${r.median_liked_books} of the books, in the middle case; with a short shelf each book matters more.`;
  $("nread").textContent = n(RESULTS.test_readers);
  $("ntrain").textContent = n(RESULTS.readers.train);
  const page = "This model, as on the page", five = page + ", from 5 liked books";
  $("models").innerHTML = bars(["Same genres", "Most popular books", "Books liked together (cosine)", "Hidden factors (SVD, 128)", page].map(k => [k, m[k].hits_in_10]), page, 3.4, v => v.toFixed(1));
  $("modelnote").textContent = `Only this model also used the books a reader didn’t like. With just 5 liked books to go on, it finds ${m[five].hits_in_10.toFixed(1)} in ten. Over all these readers it showed ${n(m[page].books_ever_shown)} different books; the popular list showed ${m["Most popular books"].books_ever_shown}.`;
}

document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) { if (!e.target.closest(".find")) $("found").innerHTML = ""; return; }
  const d = b.dataset, flip = i => s => s.ignored = s.ignored.includes(i) ? without(s.ignored, i) : [...s.ignored, i];
  const focus = "ignore" in d ? `[data-ignore="${d.ignore}"]` : d.pick ? `[data-pick="${d.pick}"]` : d.spine ? `[data-spine="${d.spine}"]` : null;
  const zone = b.closest("#panel, #spinebar, #covers, #shelf"), left = $("covers").scrollLeft;
  if (d.pick) { S.pick = +d.pick; draw(); }
  else if (d.spine) { S.spine = S.spine === +d.spine ? null : +d.spine; draw(); }
  else if ("rate" in d) { rate(+d.book, d.rate); $("search").value = ""; $("found").innerHTML = ""; }
  else if (d.ignore) change(flip(+d.ignore));
  else if (d.drop) change(s => s.ignored = [...new Set([...s.ignored, ...d.drop.split(",").map(Number)])]);
  else if ("all" in d) change(s => s.ignored = []);
  else if (b.id === "undo") { S = JSON.parse(past.pop()); draw(); }
  else if (b.id === "clear") change(s => Object.assign(s, { liked: [], disliked: [], ignored: [], pick: null, spine: null, starter: "" }));
  else if (b.id === "prev" || b.id === "next") $("covers").scrollBy({ left: (b.id === "next" ? 1 : -1) * $("covers").clientWidth * 0.8, behavior: "smooth" });
  if (d.pick) $("covers").scrollLeft = left;
  if (focus && zone) zone.querySelector(focus)?.focus({ preventScroll: true });
});
$("covers").addEventListener("keydown", e => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step || !e.target.dataset.pick) return;
  e.preventDefault();
  const all = [...$("covers").children], next = all[all.indexOf(e.target) + step];
  if (next) { next.click(); const el = $("covers").querySelector(`[data-pick="${next.dataset.pick}"]`); el.focus(); el.scrollIntoView({ block: "nearest", inline: "nearest" }); }
});
$("search").addEventListener("input", search);
$("search").addEventListener("focus", search);
document.addEventListener("keydown", e => { if (e.key === "Escape") $("found").innerHTML = ""; });
$("starter").innerHTML = `<option value="">My own shelf</option>` + Object.keys(STARTERS).map(k => `<option>${k}</option>`).join("");
$("starter").addEventListener("change", e => { const k = e.target.value; if (k) change(() => S = starter(k)); });
$("newauthors").addEventListener("change", e => change(s => s.newAuthors = e.target.checked));

const usable = s => s && ["liked", "disliked", "ignored"].every(k => Array.isArray(s[k]) && s[k].every(i => Number.isInteger(i) && i >= 0 && i < BOOKS.length));
function start(data) {
  let saved = data?.S;
  if (!usable(saved)) try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  S = usable(saved) ? saved : starter("Fantasy and space");
  results(); draw();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ S }));
hot?.ready ? hot.ready(start) : start(hot?.data);
}

{
  const { Link, BrowserRobot, HOVER, PAD } = window.Robot;
  const $ = id => document.getElementById(id);
  const KEY = "teleop-127";
  const BAND = [4, 8], TOO_HARD = 15, HOLD = { reach: 0.3, press: 1 };
  const VIEWS = { reach: ["camera", "ghost"], press: ["camera", "bar"] };

  // ---- settings and your own results, kept in this browser only ----
  const blank = { task: "reach", delay: 500, jitter: 0, ghost: false, bar: true, limit: false, log: [] };
  let s = { ...blank };
  try { s = { ...blank, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* storage blocked: start fresh */ }
  if (!Array.isArray(s.log)) s.log = [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* carry on without it */ } };

  // ---- the robot: PyBullet when the local server is running, otherwise the browser copy ----
  class PyBulletRobot {
    constructor(socket) { this.socket = socket; this.run = 0; this.tip = [0.5, 0, HOVER]; this.q = null; this.force = 0; this.peak = 0; this.target = [0.5, 0, HOVER]; }
    reset(o) {
      this.run++; this.tip = o.start.slice(); this.target = o.start.slice(); this.force = 0; this.peak = 0; this.q = null;
      this.socket.send(JSON.stringify({ run: this.run, reset: { ...o, limit: !!o.limit } }));
    }
    read(m) { if (m.run === this.run) { this.tip = m.tip; this.q = m.q; this.force = m.force; this.peak = m.peak; } }
    advance() { if (this.socket.readyState === 1) this.socket.send(JSON.stringify({ run: this.run, target: this.target })); }
  }
  let robot = new BrowserRobot();
  if (["localhost", "127.0.0.1"].includes(location.hostname)) {
    const socket = new WebSocket(location.origin.replace("http", "ws") + "/robot");
    socket.onopen = () => {
      robot = new PyBulletRobot(socket);
      socket.onmessage = e => robot.read && robot.read(JSON.parse(e.data));
      socket.onclose = () => { robot = new BrowserRobot(); $("engine").textContent = "Lost PyBullet. Using the browser copy of the robot."; begin(); };
      $("engine").textContent = "Driving the real PyBullet robot.";
      begin();
    };
  }

  const scene = new window.Scene($("stage"));
  const paint = () => scene.colour(getComputedStyle($("deck")).backgroundColor);
  paint();
  const themes = new MutationObserver(paint); themes.observe(document.documentElement, { attributes: true });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paint);

  // ---- one attempt ----
  let hand, up, down, target, plate, begun, inside, tooHard, now = 0, count = 0, waiting = 0, test = null, moved = false;
  const view = () => s.task === "reach" ? (s.ghost ? "ghost" : "camera") : (s.bar ? "bar" : "camera");
  const say = t => { if ($("say").textContent !== t) $("say").textContent = t; };

  function nextTarget() {
    const from = target ? target.at : [0.5, 0];
    let at;
    do at = [0.38 + Math.random() * 0.24, -0.22 + Math.random() * 0.44];
    while (Math.hypot(at[0] - from[0], at[1] - from[1]) < 0.08 || Math.hypot(at[0] - from[0], at[1] - from[1]) > 0.34);
    target = { at, radius: count % 2 ? 0.01 : 0.02 };
    begun = now; inside = 0;
  }

  function begin() {
    const press = s.task === "press";
    plate = press ? 0.04 + (Math.random() - 0.5) * 0.02 : null;
    const start = press ? [...PAD, 0.11] : [0.5, 0, HOVER];
    robot.reset({ start, plate, limit: press && s.limit });
    hand = start.slice(); now = 0; begun = 0; inside = 0; tooHard = false; waiting = 0; moved = false;
    up = new Link(start.slice());
    down = new Link({ tip: start.slice(), q: null, force: 0, target: null });
    target = null;
    if (!press) nextTarget();
    scene.view(s.task);
    say(press ? "Drag down on the picture, or hold the down arrow, to press the plate. Hold 4 to 8 newtons for one second."
      : "Drag on the picture, or use the arrow keys, to move the gripper over the yellow spot. Hold it there.");
  }

  function finish() {
    const seconds = now - begun;
    const row = { task: s.task, delay: s.delay, jitter: s.jitter, view: view(), limit: s.task === "press" && s.limit, time: +seconds.toFixed(2) };
    if (s.task === "press") { row.peak = +robot.peak.toFixed(1); row.tooHard = tooHard; }
    s.log.push(row); count++; save();
    say(s.task === "press" ? `Held it after ${seconds.toFixed(1)} s. Hardest push ${robot.peak.toFixed(1)} newtons${tooHard ? ", which is too hard." : "."}` : `Reached in ${seconds.toFixed(1)} s.`);
    drawYours();
    if (test && ++test.done >= test.each) return nextBlock();
    if (s.task === "press") waiting = now + 1.6; else nextTarget();
  }

  // ---- the timed test: the same four set-ups for everyone, in a random order ----
  function startTest() {
    const helped = VIEWS[s.task][1];
    const blocks = [0, 500].flatMap(delay => ["camera", helped].map(v => ({ delay, v }))).sort(() => Math.random() - 0.5);
    test = { blocks, at: -1, done: 0, each: s.task === "reach" ? 6 : 3 };
    nextBlock();
  }
  function nextBlock() {
    test.at++; test.done = 0;
    if (test.at >= test.blocks.length) { stopTest(); say("Test finished. Your averages are in the chart below."); return; }
    const b = test.blocks[test.at];
    s.delay = b.delay; s.jitter = 0; s.limit = false; s.ghost = b.v === "ghost"; s.bar = b.v === "bar";
    count = 0; save(); sync(); begin();
    $("testing").textContent = `Test part ${test.at + 1} of ${test.blocks.length}: ${b.delay} ms delay, ${b.v === "ghost" ? "with the ghost arm" : b.v === "bar" ? "with the force bar" : "camera only"}.`;
  }
  function stopTest() { test = null; $("testing").textContent = ""; sync(); begin(); }

  // ---- controls ----
  function sync() {
    for (const t of ["reach", "press"]) $("task-" + t).setAttribute("aria-pressed", s.task === t);
    $("delay").value = s.delay; $("delay-out").textContent = s.delay + " ms";
    $("jitter").value = s.jitter; $("jitter-out").textContent = s.jitter ? "up to " + s.jitter + " ms extra" : "steady";
    $("ghost").checked = s.ghost; $("bar").checked = s.bar; $("limit").checked = s.limit;
    for (const e of document.querySelectorAll("[data-for]")) e.hidden = e.dataset.for !== s.task;
    for (const e of document.querySelectorAll("#panel input, #panel .tasks button")) e.disabled = !!test;
    $("test").textContent = test ? "Stop the test" : "Take the timed test";
    $("screen").classList.toggle("press", s.task === "press");
    $("gauge").hidden = !(s.task === "press" && s.bar);
  }
  for (const t of ["reach", "press"]) $("task-" + t).onclick = () => { s.task = t; count = 0; save(); sync(); begin(); drawYours(); };
  $("delay").oninput = e => { s.delay = +e.target.value; save(); sync(); begin(); };
  $("jitter").oninput = e => { s.jitter = +e.target.value; save(); sync(); begin(); };
  for (const k of ["ghost", "bar", "limit"]) $(k).onchange = e => { s[k] = e.target.checked; save(); sync(); begin(); };
  $("again").onclick = () => { if (test) { count = 0; test.done = 0; } begin(); };
  $("test").onclick = () => { if (test) stopTest(); else { startTest(); sync(); } };
  let armed = 0;
  $("clear").onclick = () => {
    if (Date.now() - armed > 4000) { armed = Date.now(); $("clear").textContent = "Press again to clear"; setTimeout(() => { $("clear").textContent = "Clear my results"; }, 4000); return; }
    armed = 0; s.log = []; save(); drawYours(); $("clear").textContent = "Clear my results";
  };
  $("copy").onclick = async () => {
    const text = ["task,delay_ms,extra_delay_ms,view,push_limit,seconds,peak_newtons,too_hard"].concat(s.log.map(r =>
      [r.task, r.delay, r.jitter, r.view, r.limit ? 1 : 0, r.time, r.peak ?? "", r.tooHard === undefined ? "" : +r.tooHard].join())).join("\n");
    try { await navigator.clipboard.writeText(text); $("copy").textContent = "Copied"; } catch { $("copy").textContent = "Copying was blocked"; }
    setTimeout(() => { $("copy").textContent = "Copy my results"; }, 2000);
  };

  // ---- your hand: dragging is relative, like a trackpad, and the pointer hides so it can't act as a ghost ----
  const stage = $("stage"), held = new Set();
  let grip = null;
  stage.addEventListener("pointerdown", e => { grip = [e.clientX, e.clientY]; stage.setPointerCapture(e.pointerId); stage.classList.add("held"); stage.focus({ preventScroll: true }); });
  stage.addEventListener("pointermove", e => {
    if (!grip) return;
    if (s.task === "reach") {
      const a = scene.onTable(...grip, HOVER), b = scene.onTable(e.clientX, e.clientY, HOVER);
      if (a && b) nudge(b.x - a.x, b.y - a.y, 0);
    } else nudge(0, 0, -(e.clientY - grip[1]) * 0.0003);
    grip = [e.clientX, e.clientY];
  });
  for (const t of ["pointerup", "pointercancel"]) stage.addEventListener(t, () => { grip = null; stage.classList.remove("held"); });
  const ARROWS = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 };
  stage.addEventListener("keydown", e => { if (ARROWS[e.key]) { held.add(e.key); e.preventDefault(); } });
  stage.addEventListener("keyup", e => held.delete(e.key));
  stage.addEventListener("blur", () => held.clear());
  function nudge(x, y, z) {
    if (!moved) { moved = true; begun = now; }          // reading the instructions doesn't count
    hand[0] = Math.min(0.66, Math.max(0.34, hand[0] + x));
    hand[1] = Math.min(0.27, Math.max(-0.27, hand[1] + y));
    if (s.task === "press") hand[2] = Math.min(0.14, Math.max(-0.02, hand[2] + z));
  }

  // ---- the loop ----
  let before = performance.now();
  function frame(t) {
    const dt = Math.min(0.1, (t - before) / 1000); before = t;
    const keys = (a, b) => (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
    if (held.size) {
      if (s.task === "reach") nudge(keys("ArrowDown", "ArrowUp") * 0.15 * dt, keys("ArrowRight", "ArrowLeft") * 0.15 * dt, 0);
      else nudge(0, 0, keys("ArrowUp", "ArrowDown") * 0.04 * dt);
    }
    const oneWay = s.delay / 2000, extra = s.jitter / 2000;
    for (let left = dt; left > 1e-6; left -= 0.01) {
      const step = Math.min(left, 0.01); now += step;
      if (!waiting) up.send(now, hand.slice(), oneWay, extra);
      robot.target = up.receive(now).slice();
      robot.advance(step);
      down.send(now, { tip: robot.tip.slice(), q: robot.q, force: robot.force, target }, oneWay, extra);
      if (robot.peak > TOO_HARD && !tooHard) tooHard = true;
      const good = s.task === "reach" ? target && Math.hypot(robot.tip[0] - target.at[0], robot.tip[1] - target.at[1]) <= target.radius
        : robot.force >= BAND[0] && robot.force <= BAND[1];
      inside = good && !waiting ? inside + step : 0;
      if (inside >= HOLD[s.task]) { finish(); break; }
    }
    if (waiting && now > waiting) begin();
    const seen = down.receive(now);
    scene.draw({ tip: seen.tip, q: seen.q, ghost: s.task === "reach" && s.ghost ? hand : null, target: seen.target, plate });
    if (!$("gauge").hidden) {
      const f = Math.min(20, seen.force);
      $("level").style.height = f * 5 + "%"; $("newtons").textContent = seen.force.toFixed(1) + " N";
      $("gauge").classList.toggle("over", seen.force > TOO_HARD);
    }
    requestAnimationFrame(frame);
  }
  window.robotPage = { state: () => ({ now, hand, tip: robot.tip, force: robot.force, target, plate, log: s.log, test }), nudge };

  const drawYours = () => window.Charts.yours(s.log, s.task);
  sync(); begin(); window.Charts.all(); drawYours();
  requestAnimationFrame(frame);
}

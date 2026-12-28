// The delayed link, a light browser copy of the PyBullet robot, and the arm's geometry.
// No drawing in here, so the tests can run it in Node.
(function (root) {
  const STIFFNESS = 600, DAMPING = 110, MASS = 5;        // matches teleop/robot.py; MASS was fitted to PyBullet
  const PAD_STIFFNESS = 1000, FINGER = 0.007, FORCE_CAP = 10, HOVER = 0.03, PAD = [0.5, 0];
  const DT = 0.001;

  // One direction of the connection. Messages arrive late and in order. Times are in seconds.
  class Link {
    constructor(first) { this.queue = []; this.latest = first; this.last = 0; }
    send(now, value, delay, jitter = 0, random = Math.random) {
      this.last = Math.max(this.last, now + delay + jitter * random());
      this.queue.push([this.last, value]);
    }
    receive(now) {
      while (this.queue.length && this.queue[0][0] <= now + 1e-9) this.latest = this.queue.shift()[1];
      return this.latest;
    }
  }

  // The tip pulled towards the command by a spring, with an optional sprung plate below it.
  class BrowserRobot {
    constructor() { this.reset({ start: [0.5, 0, HOVER], plate: null, limit: false }); }
    reset({ start, plate, limit }) {
      this.tip = start.slice(); this.v = [0, 0, 0]; this.target = start.slice();
      this.plate = plate; this.limit = limit; this.force = 0; this.peak = 0; this.left = 0;
    }
    advance(seconds) {
      this.left += seconds;
      while (this.left >= DT) {
        this.left -= DT;
        const sunk = this.plate === null ? 0 : Math.max(0, this.plate - (this.tip[2] - FINGER));
        this.force = PAD_STIFFNESS * sunk;
        this.peak = Math.max(this.peak, this.force);
        for (let i = 0; i < 3; i++) {
          let push = STIFFNESS * (this.target[i] - this.tip[i]);
          if (i === 2 && this.limit) push = Math.max(push, -FORCE_CAP);
          const a = (push - DAMPING * this.v[i] + (i === 2 ? this.force : 0)) / MASS;
          this.v[i] += a * DT;
          this.tip[i] += this.v[i] * DT;
        }
      }
    }
  }

  // ---- geometry: where every link is for a set of joint angles, and angles for a tip position ----
  const mul = (a, b) => {
    const m = new Array(16).fill(0);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) m[r * 4 + c] += a[r * 4 + k] * b[k * 4 + c];
    return m;
  };
  const move = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1];
  const rollX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1]; };
  const turnZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const HAND = mul(move(0, 0, 0.107), turnZ(-Math.PI / 4));

  // Row-major 4x4 matrices: base, seven links, the hand, then the tip point.
  function frames(joints, q) {
    const out = [move(0, 0, 0)];
    joints.forEach((j, i) => out.push(mul(out[i], mul(mul(move(...j.xyz), rollX(j.roll)), turnZ(q[i])))));
    out.push(mul(out[7], HAND));
    out.push(mul(out[8], move(0, 0, 0.105)));
    return out;
  }

  // A few damped least-squares steps from the last pose keep the arm smooth from frame to frame.
  function solve(joints, tip, q, rounds = 6) {
    q = q.slice();
    for (let n = 0; n < rounds; n++) {
      const f = frames(joints, q), t = f[9];
      const at = [t[3], t[7], t[11]];
      // Gripper should point straight down with its fingers' sideways axis along -y.
      const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const tz = cross([t[2], t[6], t[10]], [0, 0, -1]), tx = cross([t[0], t[4], t[8]], [1, 0, 0]);
      const e = [0, 1, 2].map(i => tip[i] - at[i]).concat([0, 1, 2].map(i => (tz[i] + tx[i]) * 0.5));
      const J = Array.from({ length: 6 }, () => new Array(7));
      for (let i = 0; i < 7; i++) {
        const m = f[i + 1], axis = [m[2], m[6], m[10]];
        const lin = cross(axis, [at[0] - m[3], at[1] - m[7], at[2] - m[11]]);
        for (let r = 0; r < 3; r++) { J[r][i] = lin[r]; J[r + 3][i] = axis[r]; }
      }
      const A = J.map((a, r) => J.map((b, c) => a.reduce((s, x, k) => s + x * b[k], 0) + (r === c ? 1e-4 : 0)).concat(e[r]));
      for (let c = 0; c < 6; c++) {
        let p = c;
        for (let r = c + 1; r < 6; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
        [A[c], A[p]] = [A[p], A[c]];
        for (let r = 0; r < 6; r++) if (r !== c) {
          const k = A[r][c] / A[c][c];
          for (let j = c; j < 7; j++) A[r][j] -= k * A[c][j];
        }
      }
      const y = A.map((row, r) => row[6] / row[r]);
      q = q.map((a, i) => Math.min(joints[i].high, Math.max(joints[i].low, a + y.reduce((s, v, r) => s + v * J[r][i], 0))));
    }
    return q;
  }

  const api = { Link, BrowserRobot, frames, solve, HOVER, FINGER, PAD, FORCE_CAP, REST: [0, 0.455, 0, -2.367, 0, 2.822, 0.785] };
  if (typeof module !== "undefined") module.exports = api; else root.Robot = api;
})(typeof window !== "undefined" ? window : globalThis);

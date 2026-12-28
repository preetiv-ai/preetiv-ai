// Draws the workshop: arm, ghost arm, table, targets and the sprung plate.
(function () {
  const { frames, solve, FINGER, PAD, REST } = window.Robot;
  const { links, hand, finger, joints } = window.ARM_DATA;

  function build(parts) {
    const pos = [];
    for (const [m, at, flip] of parts) for (const i of m.f) {
      const s = flip ? -1 : 1;
      pos.push(s * m.v[i * 3] / 1e4 + at[0], s * m.v[i * 3 + 1] / 1e4 + at[1], m.v[i * 3 + 2] / 1e4 + at[2]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    softEdges(g);
    return g;
  }

  // Smooth shading across gentle bends, crisp at real edges.
  function softEdges(g) {
    const p = g.attributes.position, near = new Map(), face = [], key = i => [0, 1, 2].map(k => Math.round(p.array[i * 3 + k] * 1e4)).join();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      const n = b.clone().sub(a).cross(c.clone().sub(a));
      face.push(n);
      for (let k = 0; k < 3; k++) { const s = key(i + k); if (!near.has(s)) near.set(s, []); near.get(s).push(n); }
    }
    const out = [];
    for (let i = 0; i < p.count; i++) {
      const mine = face[Math.floor(i / 3)], sum = new THREE.Vector3(), u = mine.clone().normalize();
      for (const n of near.get(key(i))) if (n.clone().normalize().dot(u) > 0.75) sum.add(n);
      sum.normalize(); out.push(sum.x, sum.y, sum.z);
    }
    g.setAttribute("normal", new THREE.Float32BufferAttribute(out, 3));
  }

  const SHAPES = links.map(m => build([[m, [0, 0, 0]]]));
  SHAPES.push(build([[hand, [0, 0, 0]], [finger, [0, 0, 0.0584]], [finger, [0, 0, 0.0584], true]]));

  class Arm {
    constructor(scene, ghost) {
      this.q = REST.slice();
      const white = new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.55, metalness: 0.05 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x2b2a2c, roughness: 0.6 });
      const see = new THREE.MeshStandardMaterial({ color: 0x0f2fd0, transparent: true, opacity: 0.32, depthWrite: false });
      this.parts = SHAPES.map((g, i) => {
        const m = new THREE.Mesh(g, ghost ? see : i === 7 || i === 8 ? dark : white);
        m.matrixAutoUpdate = false; m.castShadow = !ghost; m.receiveShadow = !ghost;
        scene.add(m);
        return m;
      });
    }
    show(on) { this.parts.forEach(m => { m.visible = on; }); }
    reach(tip) { this.q = solve(joints, tip, this.q); this.pose(this.q); }
    pose(q) {
      this.q = q.slice();
      const f = frames(joints, q);
      this.parts.forEach((m, i) => { m.matrix.set(...f[i]); m.matrixWorldNeedsUpdate = true; });
    }
  }

  class Scene {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = new THREE.WebGLRenderer({ canvas, antialias: true });
      this.gl.setPixelRatio(Math.min(devicePixelRatio, 2));
      this.gl.shadowMap.enabled = true;
      this.gl.shadowMap.type = THREE.PCFSoftShadowMap;
      this.world = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(32, 1, 0.05, 20);
      this.camera.up.set(0, 0, 1);
      this.sky = new THREE.HemisphereLight(0xffffff, 0xff9a6a, 1.7);
      this.world.add(this.sky);
      const sun = this.sun = new THREE.DirectionalLight(0xffffff, 2.4);
      sun.position.set(0.9, -1.1, 1.9); sun.target.position.set(0.35, 0, 0.1);
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012;
      Object.assign(sun.shadow.camera, { left: -0.9, right: 0.9, top: 0.9, bottom: -0.9, near: 0.3, far: 4 });
      this.world.add(sun, sun.target);
      // The ground only takes shadows; the page colour shows through everywhere else.
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.28 }));
      ground.position.z = -0.0005; ground.receiveShadow = true;
      this.world.add(ground);
      const mat = this.mat = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.54), new THREE.MeshStandardMaterial({ color: 0x26232a, roughness: 0.95 }));
      mat.position.set(0.5, 0, 0.0004); mat.receiveShadow = true;
      this.world.add(mat);
      this.arm = new Arm(this.world);
      this.ghost = new Arm(this.world, true);
      this.target = new THREE.Group();
      this.disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0xffe14a }));
      this.ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.6, 48), new THREE.MeshBasicMaterial({ color: 0xffe14a }));
      // Seen through the arm, or the robot would hide the spot it is being sent to.
      for (const m of [this.disc, this.ring]) { m.material.depthTest = false; m.material.transparent = true; m.renderOrder = 5; }
      this.target.add(this.disc, this.ring);
      this.world.add(this.target);
      // A drop line, so you can tell which spot on the table the gripper is above.
      const line = (color) => {
        const g = new THREE.Group();
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 1, 8), new THREE.MeshBasicMaterial({ color }));
        stick.rotation.x = Math.PI / 2;
        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.005, 24), new THREE.MeshBasicMaterial({ color }));
        for (const m of [stick, dot]) { m.material.depthTest = false; m.material.transparent = true; m.renderOrder = 6; }
        g.add(stick, dot); g.stick = stick;
        this.world.add(g);
        return g;
      };
      this.drop = line(0xffffff);
      this.ghostDrop = line(0x7f97ff);
      this.plate = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.01), new THREE.MeshStandardMaterial({ color: 0xffe14a, roughness: 0.5 }));
      top.position.z = -0.005; top.castShadow = top.receiveShadow = true;
      this.plateTop = top;
      this.coils = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 16), new THREE.MeshStandardMaterial({ color: 0xbfc3cc, metalness: 0.4, roughness: 0.4 }));
        m.rotation.x = Math.PI / 2; m.userData = [x * 0.036, y * 0.036]; m.castShadow = true;
        this.world.add(m);
        return m;
      });
      this.plate.add(top); this.world.add(this.plate);
      this.ray = new THREE.Raycaster();
      this.watch = new ResizeObserver(() => this.fit());
      this.watch.observe(canvas);
      this.view("reach");
    }
    colour(css) { this.world.background = new THREE.Color(css); }
    view(task) { this.task = task; this.fit(); }
    fit() {
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      if (!w || !h) return;
      this.gl.setSize(w, h, false);
      const c = this.camera; c.aspect = w / h;
      const narrow = Math.max(1, 1.15 / c.aspect);
      // Looking at the robot from the front, so left and right match the operator's hand.
      if (this.task === "reach") { c.position.set(0.5 + 0.86 * narrow, 0, 0.1 + 1.45 * narrow); c.lookAt(0.4 - 0.05 * narrow, 0, 0.02 + 0.07 * narrow); }
      else { c.position.set(0.5 + 0.95 * narrow, -0.55 * narrow, 0.08 + 0.3 * narrow); c.lookAt(0.38, 0.05, 0.17 + 0.03 * narrow); }
      c.updateProjectionMatrix();
    }
    // Where a screen point falls on the level the gripper moves on.
    onTable(x, y, height) {
      const r = this.canvas.getBoundingClientRect();
      this.ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), this.camera);
      return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -height), new THREE.Vector3());
    }
    draw({ tip, q, ghost, target, plate }) {
      if (q) this.arm.pose(q); else this.arm.reach(tip);
      // Once the arm has caught up the two would only flicker over each other.
      const apart = ghost && Math.hypot(ghost[0] - tip[0], ghost[1] - tip[1]) > 0.004;
      this.ghost.show(!!apart); if (apart) this.ghost.reach(ghost);
      const reach = this.task === "reach";
      const drop = (g, at) => {
        g.visible = reach && !!at;
        if (!g.visible) return;
        g.position.set(at[0], at[1], 0.002);
        const tall = Math.max(0.001, at[2] - FINGER); g.stick.scale.y = tall; g.stick.position.z = tall / 2;
      };
      drop(this.drop, tip); drop(this.ghostDrop, ghost);
      this.mat.visible = reach;
      this.target.visible = reach && !!target;
      if (target) { this.target.position.set(target.at[0], target.at[1], 0.0012); this.disc.scale.setScalar(target.radius); this.ring.scale.setScalar(target.radius); }
      this.plate.visible = !reach && plate !== null; this.coils.forEach(m => { m.visible = this.plate.visible; });
      if (this.plate.visible) {
        const top = Math.max(0.011, Math.min(plate, tip[2] - FINGER));
        this.plate.position.set(PAD[0], PAD[1], top);
        for (const m of this.coils) { m.scale.y = top - 0.01; m.position.set(PAD[0] + m.userData[0], PAD[1] + m.userData[1], (top - 0.01) / 2); }
      }
      this.gl.render(this.world, this.camera);
    }
  }
  window.Scene = Scene;
})();

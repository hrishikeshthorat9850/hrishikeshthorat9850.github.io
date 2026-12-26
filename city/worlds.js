// The seven game worlds. Each shows one real move from its game; everything in "targets" can be tapped or reached by keyboard.
import { T, World, add, arrow, box, clamp, ease, glow, gradient, lerp, mat, picture } from "./kit.js";
const TURN = { right: 0, up: Math.PI / 2, left: Math.PI, down: -Math.PI / 2 };
const STEP = { right: [0, 1], up: [-1, 0], left: [0, -1], down: [1, 0] };
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/* Arrow Well: each arrow slides the way it points; the ones in front must go first */
function arrowWell(hooks) {
  const w = new World({ sky: gradient("#5a2fe0", "#4420b8"), width: 5.8, height: 6, ...hooks }), at = (r, c) => [c - 2, 2 - r];
  const rays = picture(1024, 1024, (c, s) => { c.fillStyle = "#5a2fe0"; c.fillRect(0, 0, s, s); c.fillStyle = "#6d43ea"; for (let i = 0; i < 16; i += 2) { c.beginPath(); c.moveTo(s / 2, s / 2); c.arc(s / 2, s / 2, s, ((i - 0.5) * Math.PI) / 8, ((i + 0.5) * Math.PI) / 8); c.fill(); } });
  const back = add(w.scene, new T.PlaneGeometry(70, 70), new T.MeshBasicMaterial({ map: rays }), 0, 0, -7); back.castShadow = back.receiveShadow = false;
  add(w.root, box(5.7, 5.7, 0.7, 0.5), "#cfc2f7", 0, 0, -0.55);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (r !== 2 || c !== 2) add(w.root, box(0.92, 0.92, 0.16, 0.14), "#f4f0ff", ...at(r, c), -0.18);
  const well = new T.Group(); w.root.add(well);
  add(well, new T.TorusGeometry(0.44, 0.13, 14, 36), "#8f6bf0", 0, 0, 0.02); add(well, new T.CircleGeometry(0.42, 32), new T.MeshBasicMaterial({ color: "#120d33" }), 0, 0, 0.01);
  const swirl = [0, 1, 2].map((i) => add(well, new T.TorusGeometry(0.14 + i * 0.1, 0.012, 6, 24, 2.2), new T.MeshBasicMaterial({ color: "#bfaaff" }), 0, 0, 0.05));
  const turns = [[2, 4, "left"], [4, 2, "up"]];
  for (const [r, c, dir] of turns) { const g = arrow("#ffffff", 0.55); add(w.root, box(0.86, 0.86, 0.12, 0.14), "#ffab3d", ...at(r, c), -0.06); g.position.set(...at(r, c), -0.02); g.rotation.z = TURN[dir]; w.root.add(g); }
  const pieces = [["Red", "#ef4d6a", 2, 1, "right"], ["Yellow", "#ffc233", 2, 0, "right"], ["Green", "#2bb98d", 1, 2, "down"], ["Blue", "#3b86f7", 0, 2, "down"], ["Pink", "#f06bb8", 2, 3, "left"], ["Teal", "#25b3c9", 0, 4, "down"], ["Orange", "#ff8a3d", 3, 2, "up"], ["Purple", "#8a4fe8", 4, 0, "right"]]
    .map(([name, color, r, c, dir]) => ({ name, color, r, c, dir, g: arrow(color, 0.98), on: true }));
  const trace = (p) => {
    let { r, c, dir } = p; const steps = [];
    for (let i = 0; i < 20; i++) {
      r += STEP[dir][0]; c += STEP[dir][1]; if (r === 2 && c === 2) { steps.push({ r, c, dir }); return { steps, free: true }; }
      const block = pieces.find((q) => q.on && q !== p && q.r === r && q.c === c); if (block || r < 0 || c < 0 || r > 4 || c > 4) return { steps, block };
      steps.push({ r, c, dir }); const bend = turns.find((t) => t[0] === r && t[1] === c); if (bend) dir = bend[2];
    }
    return { steps };
  };
  for (const p of pieces) {
    p.g.position.set(...at(p.r, p.c), 0.02); p.g.rotation.z = TURN[p.dir]; w.root.add(p.g);
    p.target = w.target(p.g, p.name + " arrow, pointing " + p.dir, async () => {
      const { steps, block, free } = trace(p); p.target.on = false;
      if (!free) {
        const [dx, dy] = [STEP[p.dir][1], -STEP[p.dir][0]], [x, y] = at(p.r, p.c); w.say((block ? "The " + block.name.toLowerCase() + " arrow is in the way." : "That way is blocked.") + " Think first, then tap.");
        if (block) w.shake(block.g); await w.tween(0.3, (q) => { const k = Math.sin(q * Math.PI) * 0.22; p.g.position.x = x + dx * k; p.g.position.y = y + dy * k; }, { curve: ease.line }); p.target.on = true; return;
      }
      p.on = false; let [x, y] = at(p.r, p.c);
      for (const s of steps) { const [nx, ny] = at(s.r, s.c); p.g.rotation.z = TURN[s.dir]; await w.tween(0.1, (q) => p.g.position.set(lerp(x, nx, q), lerp(y, ny, q), 0.02), { curve: ease.line }); [x, y] = [nx, ny]; }
      w.burst(0, 0, 0.3, p.color, 12); w.tween(0.35, (q) => well.scale.setScalar(1 + Math.sin(q * Math.PI) * 0.25), { curve: ease.line });
      await w.tween(0.25, (q) => { p.g.scale.setScalar(0.98 * (1 - q) + 0.001); p.g.rotation.z += 0.3; }); p.g.visible = false;
      const left = pieces.filter((q) => q.on).length; if (left) w.say(left + (left === 1 ? " arrow left." : " arrows left.")); else if (pieces.every((q) => !q.g.visible)) w.won("Every arrow is in the well!");
    });
  }
  w.live = (dt) => swirl.forEach((s, i) => { s.rotation.z += dt * (2.4 - i * 0.5); });
  return w;
}

/* Rangoli Escape: arrows fly off when their way out is clear, and colour returns beneath */
function rangoli(hooks) {
  const w = new World({ sky: gradient("#5b2f72", "#2a1238"), width: 6.2, height: 6.2, ...hooks }), at = (r, c) => [(c - 1.5) * 1.22, (1.5 - r) * 1.22];
  add(w.root, new T.CylinderGeometry(3.05, 3.1, 0.35, 64), "#4b2360", 0, 0, -0.55).rotation.x = Math.PI / 2;
  const flower = new T.Group(); flower.position.z = -0.3; w.root.add(flower); const grey = new T.Color("#6d4a80"), sectors = Array.from({ length: 8 }, () => []);
  for (const [count, radius, long, wide, color, offset] of [[8, 2.25, 0.62, 0.36, "#ef5d7c", 0.5], [8, 1.75, 0.66, 0.34, "#ffb347", 0], [8, 1.12, 0.48, 0.27, "#2fb594", 0.5], [16, 2.78, 0.13, 0.13, "#fff0c4", 0.25]]) for (let i = 0; i < count; i++) {
    const a = ((i + offset) / count) * Math.PI * 2, m = add(flower, new T.SphereGeometry(1, 20, 12), mat(grey, {}), Math.cos(a) * radius, Math.sin(a) * radius, 0);
    m.scale.set(long, wide, 0.12); m.rotation.z = a; m.userData = { color: new T.Color(color), size: [long, wide, 0.12] }; sectors[Math.floor((i * 8) / count)].push(m);
  }
  const heart = add(flower, new T.SphereGeometry(0.62, 28, 14), mat("#6d4a80", {})); heart.scale.z = 0.25;
  const pieces = [["Pink", "#ff5f86", 0, 1, "right"], ["Gold", "#ffc233", 0, 3, "up"], ["Teal", "#2fc3a2", 1, 0, "up"], ["Blue", "#4a9bff", 1, 2, "left"], ["Orange", "#ff8a3d", 2, 1, "up"], ["Purple", "#a86bf5", 2, 3, "left"], ["Green", "#6fce4a", 3, 0, "right"], ["Red", "#f04848", 3, 2, "down"]].map(([name, color, r, c, dir]) => ({ name, color, r, c, dir, on: true }));
  pieces.forEach((p) => {
    p.g = new T.Group(); add(p.g, box(1, 1, 0.22, 0.2), "#fff7e8", 0, 0, 0); const a = arrow(p.color, 0.85); a.position.z = 0.12; p.g.add(a); a.rotation.z = TURN[p.dir]; const [x, y] = at(p.r, p.c); p.g.position.set(x, y, 0.15); w.root.add(p.g);
    p.target = w.target(p.g, p.name + " arrow, pointing " + p.dir, async () => {
      const [dr, dc] = STEP[p.dir], block = pieces.filter((q) => q.on && q !== p && (dr ? q.c === p.c && (q.r - p.r) * dr > 0 : q.r === p.r && (q.c - p.c) * dc > 0))[0]; p.target.on = false;
      if (block) { w.say("The " + block.name.toLowerCase() + " arrow blocks the way out."); w.shake(block.g); await w.tween(0.3, (q) => { const k = Math.sin(q * Math.PI) * 0.18; p.g.position.x = x + dc * k; p.g.position.y = y - dr * k; }, { curve: ease.line }); p.target.on = true; return; }
      p.on = false; const petals = sectors[7 - pieces.filter((q) => q.on).length], left = pieces.filter((q) => q.on).length;
      w.tween(0.7, (q) => p.g.position.set(x + dc * 11 * q, y - dr * 11 * q, 0.15 + q), { curve: ease.dip }).then(() => { p.g.visible = false; });
      await Promise.all(petals.map((m, i) => w.tween(0.6, (q) => { m.material.color.copy(grey).lerp(m.userData.color, clamp(q)); const k = 1 + Math.sin(clamp(q) * Math.PI) * 0.35; m.scale.set(m.userData.size[0] * k, m.userData.size[1] * k, 0.12 * k); }, { delay: 0.2 + i * 0.07 })));
      if (left) w.say(left + (left === 1 ? " arrow left." : " arrows left.")); else if (!w.solved) { heart.material.color.set("#fff7e8"); w.won("The rangoli is in full colour!"); }
    });
  });
  w.live = (dt) => { if (w.solved) flower.rotation.z += dt * 0.35; };
  return w;
}

/* SparkHome: join each plug to the room with the same colour */
function sparkHome(hooks) {
  const w = new World({ sky: gradient("#8fd0f7", "#d8f1ff"), width: 7.2, height: 5.6, below: 0.4, tilt: -0.12, ...hooks });
  add(w.root, box(9, 0.6, 3, 0.2), "#7cc653", 0, -2.75, -0.3);
  add(w.root, box(3.5, 4, 1.4, 0.12), "#f6d9ab", 1.6, -0.5, -0.5);
  const roof = new T.Shape(); roof.moveTo(-2.1, 0); roof.lineTo(2.1, 0); roof.lineTo(0, 1.4); roof.closePath(); add(w.root, new T.ExtrudeGeometry(roof, { depth: 1.7, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }), "#d9574a", 1.6, 1.5, -1.35);
  add(w.root, box(1.3, 4, 0.7, 0.2), "#33415c", -2.6, -0.5, -0.1);
  const COLORS = { red: "#ef4d5e", yellow: "#ffc21f", blue: "#3b86f7" }; let held = null; const done = [];
  const lift = (p) => plugs.forEach((q) => { q.held = q === p; }); // the chosen plug pulses
  const plugs = ["blue", "red", "yellow"].map((color, i) => {
    const g = new T.Group(); g.position.set(-2.6, 0.75 - i * 1.25, 0.35); w.root.add(g); add(g, new T.CylinderGeometry(0.4, 0.44, 0.3, 28), COLORS[color]).rotation.x = Math.PI / 2; add(g, new T.SphereGeometry(0.17, 16, 12), "#fff3d6", 0, 0, 0.18);
    const p = { color, g }; p.target = w.target(g, color + " plug", () => { held = p; lift(p); w.say("Now tap the room with the " + color + " socket."); }); return p;
  });
  const rooms = [["yellow", 0.85, 0.6, "Attic room"], ["blue", 2.35, 0.6, "Bedroom"], ["red", 1.6, -1.15, "Kitchen"]].map(([color, x, y, name]) => {
    const g = new T.Group(); g.position.set(x, y, 0.24); w.root.add(g); const pane = mat("#33406b", {}); add(g, box(color === "red" ? 2.4 : 1.2, 1.25, 0.12, 0.1), "#8a5a3a"); add(g, box(color === "red" ? 2.2 : 1, 1.05, 0.12, 0.08), pane, 0, 0, 0.04);
    const bulb = add(g, new T.SphereGeometry(0.17, 18, 14), mat("#8791ad", {}), 0, 0.2, 0.2), light = glow(g, "#ffd75a", 2.6, 0, 0.1, 0.5, 0); add(g, new T.CylinderGeometry(0.15, 0.15, 0.12, 20), COLORS[color], 0, -0.36, 0.16).rotation.x = Math.PI / 2;
    const room = { color, on: false }; room.target = w.target(g, name + " with the " + color + " socket", async () => {
      if (!held) { w.say("Tap a coloured plug first."); return; } const p = held; held = null; lift(null);
      const a = p.g.position, end = new T.Vector3(x, y - 0.36, 0.42), curve = new T.QuadraticBezierCurve3(new T.Vector3(a.x, a.y, 0.55), new T.Vector3((a.x + x) / 2, Math.min(a.y, y) - 1.1, 1.3), end);
      const wire = add(w.root, new T.TubeGeometry(curve, 40, 0.06, 8), COLORS[p.color]), total = wire.geometry.index.count; wire.geometry.setDrawRange(0, 0); p.target.on = false;
      await w.tween(0.45, (q) => wire.geometry.setDrawRange(0, Math.floor((total / 48) * q) * 48));
      if (p.color !== color) { w.burst(end.x, end.y, 0.7, "#ffffff", 14); w.say("Fizz! That socket is " + color + ", not " + p.color + "."); await w.tween(0.4, (q) => wire.geometry.setDrawRange(0, Math.floor((total / 48) * (1 - q)) * 48)); w.root.remove(wire); p.target.on = true; return; }
      room.target.on = false; room.on = true; done.push(room); w.burst(end.x, end.y, 0.7, "#ffd75a", 16); pane.emissive.set("#ffb02e"); bulb.material.color.set("#fff2b0"); bulb.material.emissive.set("#ffcf4a");
      await w.tween(0.5, (q) => { const k = q < 0.6 && Math.sin(q * 60) > 0 ? 0.2 : 1; pane.emissiveIntensity = k; light.material.opacity = k * 0.8; }, { curve: ease.line });
      if (done.length === 3) w.won("The whole house is lit!"); else w.say(3 - done.length + (done.length === 2 ? " room" : " rooms") + " still dark.");
    }); return room;
  });
  for (const [x, s] of [[-4.1, 1], [4.2, 1.25]]) { add(w.root, new T.ConeGeometry(0.6 * s, 1.5 * s, 18), "#3f9d4c", x, -2.4 + 1.1 * s, -0.9); add(w.root, new T.CylinderGeometry(0.12, 0.14, 0.5, 10), "#8a5a3a", x, -2.3, -0.9); }
  w.live = (dt, t) => plugs.forEach((p) => p.g.scale.setScalar(p.held ? 1.12 + Math.sin(t * 9) * 0.08 : 1));
  return w;
}

/* Bloomlock: drop each block where it completes the rows, and flowers grow */
function bloomlock(hooks) {
  const w = new World({ sky: gradient("#57bdf2", "#d6f3c0"), width: 6.4, height: 6.4, below: 1.5, tilt: -0.2, ...hooks }), S = 0.92, X = (c) => (c - 2.5) * S, Y = (r) => -1.75 + r * S;
  const COLORS = ["#f4c21c", "#9a4fe0", "#4fc03a", "#38a7f0", "#f053a4"];
  add(w.root, box(8.6, 1.3, 2.6, 0.25), "#6fbf45", 0, -3.05, -0.5); add(w.root, box(6.1, 5.3, 0.4, 0.25), "#a8683a", 0, 0.35, -0.55); add(w.root, box(5.7, 4.9, 0.2, 0.2), "#5f3a22", 0, 0.35, -0.38);
  const LEVELS = [
    { gaps: [[4, 0], [4, 1]], piece: [[0, 0], [0, 1]] }, { gaps: [[2, 0], [3, 0], [2, 1], [3, 1]], piece: [[0, 0], [1, 0], [0, 1], [1, 1]] }, { gaps: [[2, 0], [1, 1], [2, 1], [3, 1]], piece: [[1, 0], [0, 1], [1, 1], [2, 1]] }
  ];
  let level = 0, fixed = [], piece = null, busy = false;
  const cube = (parent, c, r, color) => { const m = add(parent, box(S * 0.94, S * 0.94, 0.7, 0.16), color, X(c), Y(r), 0); return m; };
  const deal = () => {
    const L = LEVELS[level]; fixed = [];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) if (!L.gaps.some(([a, b]) => a === c && b === r)) { const m = cube(w.root, c, r, pick(COLORS)); m.userData.cell = [c, r]; fixed.push(m); m.scale.setScalar(0.01); w.tween(0.35, (q) => m.scale.setScalar(Math.max(0.01, q)), { delay: (c + r) * 0.05, curve: ease.back }); }
    piece = new T.Group(); w.root.add(piece); piece.cells = L.piece; piece.wide = Math.max(...L.piece.map((p) => p[0])); const color = COLORS[(level * 2 + 1) % 5]; L.piece.forEach(([c, r]) => add(piece, box(S * 0.94, S * 0.94, 0.7, 0.16), color, c * S, r * S, 0)); piece.home = [X(1), Y(3.3), 0.25]; piece.position.set(...piece.home); busy = false;
  };
  const grow = (row) => { for (let i = 0; i < 4; i++) {
    const g = new T.Group(), x = (i - 1.5) * 2 + (row - 1) * 0.55, h = 0.75 + Math.random() * 0.6; g.position.set(x, -2.45, 0.75 - row * 0.12); w.root.add(g); add(g, new T.CylinderGeometry(0.04, 0.05, h, 8), "#3d8f2e", 0, h / 2, 0); const head = new T.Group(); head.position.y = h; g.add(head);
    const color = pick(["#f053a4", "#ffffff", "#b06cf0", "#ff8f3a"]); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; const m = add(head, new T.SphereGeometry(0.16, 12, 8), color, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0); m.scale.z = 0.5; } add(head, new T.SphereGeometry(0.13, 12, 8), "#ffd21f", 0, 0, 0.07);
    g.scale.setScalar(0.01); w.tween(0.7, (q) => g.scale.setScalar(Math.max(0.01, q)), { delay: i * 0.1, curve: ease.back });
  } };
  const drop = async (column) => {
    if (busy || w.solved) return; busy = true; const left = clamp(column, 0, 5 - piece.wide), taken = (c, r) => r < 0 || fixed.some((m) => m.userData.cell[0] === c && m.userData.cell[1] === r);
    let r = 3; while (!piece.cells.some(([c, k]) => taken(left + c, r - 1 + k))) r--;
    const [hx, hy, hz] = piece.home, from = piece.position.x; await w.tween(0.18, (q) => { piece.position.x = lerp(from, X(left), q); }); await w.tween(0.32, (q) => piece.position.set(X(left), lerp(hy, Y(r), q), lerp(hz, 0, q)), { curve: ease.in });
    if (r > 0) { w.say("It doesn't fit there. Try another column."); await w.tween(0.45, (q) => piece.position.set(lerp(X(left), hx, q), lerp(Y(r), hy, q), lerp(0, hz, q))); busy = false; return; }
    const blocks = [...fixed, ...piece.children]; w.root.updateMatrixWorld(true); for (const m of blocks) { const p = w.root.worldToLocal(m.getWorldPosition(new T.Vector3())); w.burst(p.x, p.y, 0.6, "#" + m.material.color.getHexString(), 3); }
    await w.tween(0.35, (q) => blocks.forEach((m) => m.scale.setScalar(Math.max(0.01, 1 - q))), { curve: ease.dip }); fixed.forEach((m) => w.root.remove(m)); w.root.remove(piece); grow(level); level++;
    if (level === LEVELS.length) w.won("The garden is in bloom!"); else { w.say("Two rows cleared! Next block."); await w.wait(0.5); deal(); }
  };
  for (let c = 0; c < 6; c++) { const lane = add(w.root, new T.BoxGeometry(S, 5.6, 0.5), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), X(c), 0.4, 0.6); lane.castShadow = lane.receiveShadow = false; w.target(lane, "Drop the block in column " + (c + 1), () => drop(c)); }
  deal(); w.live = (dt, t) => { if (!busy && piece) piece.position.y = piece.home[1] + Math.sin(t * 3) * 0.08; };
  return w;
}

/* Color Mix Jam: pour two pots together to make the colour a box needs */
function colorMix(hooks) {
  const w = new World({ sky: gradient("#1f86d8", "#0f4f97"), width: 6.8, height: 6.4, tilt: -0.25, ...hooks });
  const HUE = { red: "#ee3b3b", yellow: "#ffd21f", blue: "#2f6df6", orange: "#ff8a1f", green: "#36b84a", purple: "#9447d6" }, MIX = { "red+yellow": "orange", "blue+yellow": "green", "blue+red": "purple" };
  add(w.root, box(7.2, 6.6, 0.4, 0.5), "#2b98ea", 0, 0, -0.9); const ball = new T.SphereGeometry(0.27, 20, 14), poured = []; let busy = false;
  const goals = ["orange", "green", "purple"].map((color, i) => {
    const g = new T.Group(); g.position.set((i - 1) * 2.2, 2.1, 0); w.root.add(g); add(g, box(1.75, 1.5, 0.6, 0.2), "#ffffff", 0, 0, -0.35); add(g, box(1.5, 1.25, 0.3, 0.16), mat(HUE[color], { transparent: true, opacity: 0.38 }), 0, 0, 0); return { color, g, full: false };
  });
  const bowl = add(w.root, new T.CylinderGeometry(1.15, 0.8, 0.9, 36, 1, true), mat("#ffffff", { side: T.DoubleSide }), 0, -0.35, 0.3); add(w.root, new T.TorusGeometry(1.15, 0.09, 10, 40), "#ff5a4f", 0, 0.1, 0.3).rotation.x = Math.PI / 2; add(w.root, new T.CylinderGeometry(0.8, 0.8, 0.08, 32), "#ffffff", 0, -0.78, 0.3);
  const fly = (m, to, delay, high = 1.2) => { const a = m.position.clone(); return w.tween(0.5, (q) => m.position.set(lerp(a.x, to[0], q), lerp(a.y, to[1], q) + Math.sin(q * Math.PI) * high, lerp(a.z, to[2], q)), { delay }); };
  ["red", "yellow", "blue"].forEach((color, i) => {
    const g = new T.Group(); g.position.set((i - 1) * 2.2, -2.3, 0.2); w.root.add(g); add(g, new T.CylinderGeometry(0.85, 0.65, 1, 32), "#fff3e0"); add(g, new T.CylinderGeometry(0.87, 0.8, 0.28, 32), HUE[color], 0, 0.12, 0); for (let k = 0; k < 7; k++) add(g, ball, HUE[color], k ? Math.cos(k) * 0.48 : 0, 0.55 + (k ? 0 : 0.2), k ? Math.sin(k) * 0.45 : 0);
    w.target(g, color + " pot", async () => {
      if (busy || w.solved) return; busy = true; const set = []; w.tween(0.4, (q) => { g.rotation.z = Math.sin(q * Math.PI) * (i - 1 || 0.6) * 0.5; });
      for (let k = 0; k < 4; k++) { const m = add(w.root, ball, mat(HUE[color], {}), g.position.x, -1.6, 0.4); set.push(m); } await Promise.all(set.map((m, k) => fly(m, [(k % 2 ? 0.3 : -0.3) + (poured.length ? 0.12 : 0), -0.25 + Math.floor(k / 2) * 0.3 + poured.length * 0.12, 0.35 + (k % 3) * 0.16], k * 0.07))); poured.push({ color, set });
      if (poured.length < 2) { w.say(color[0].toUpperCase() + color.slice(1) + " is in. Now pour a second colour."); busy = false; return; }
      const all = poured.flatMap((p) => p.set), made = MIX[poured.map((p) => p.color).sort().join("+")], goal = goals.find((q) => q.color === made && !q.full); poured.length = 0;
      if (!goal) { w.say(made ? "The " + made + " box is already full. Try another mix." : "Two pots of " + color + " only make " + color + ". Pick two different colours."); await Promise.all(all.map((m, k) => fly(m, [(k - 3.5) * 1.6, -6, 1], k * 0.03, 2))); all.forEach((m) => w.root.remove(m)); busy = false; return; }
      const start = all.map((m) => m.material.color.clone()), end = new T.Color(HUE[made]); await w.tween(0.7, (q) => all.forEach((m, k) => { const a = k * 0.785 + q * 9; m.position.set(Math.cos(a) * 0.55, -0.1 + (k % 2) * 0.25, 0.35 + Math.sin(a) * 0.4); m.material.color.copy(start[k]).lerp(end, q); }));
      w.burst(0, 0.2, 0.9, HUE[made], 14); await Promise.all(all.map((m, k) => fly(m, [goal.g.position.x + ((k % 4) - 1.5) * 0.36, 1.85 + Math.floor(k / 4) * 0.48, 0.35], k * 0.05))); goal.full = true; w.tween(0.4, (q) => goal.g.scale.setScalar(1 + Math.sin(q * Math.PI) * 0.15)); busy = false;
      const left = goals.filter((q) => !q.full).length; if (left) w.say("That made " + made + "! " + left + (left === 1 ? " box" : " boxes") + " to go."); else w.won("Every box is full!");
    });
  });
  return w;
}

/* Last Drop: stretch the vine to a grip within reach and swing up */
function lastDrop(hooks) {
  const w = new World({ sky: gradient("#4a2f9e", "#a03f7a", "#c2506a"), width: 5.6, height: 8.8, tilt: 0, ...hooks }), REACH = 2.75;
  const spots = [["Starting ledge", -1.9, -3.1], ["Mushroom ledge", 0.3, -2.1], ["Cactus ledge", 2.1, -0.7], ["Branch", 0.1, 0.35], ["High ledge", -1.9, 1.3], ["Cloud ledge", 0.2, 2.2], ["Flower at the top", 2, 3.2]].map(([name, x, y], i) => {
    const g = new T.Group(); g.position.set(x, y, 0); w.root.add(g); add(g, box(1.7, 0.5, 1, 0.12), "#3a2363", 0, -0.45, -0.2); add(g, box(1.74, 0.16, 1.04, 0.07), "#ffd257", 0, -0.17, -0.2);
    if (i === 6) { for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; add(g, new T.SphereGeometry(0.24, 14, 10), "#f053a4", 0.5 + Math.cos(a) * 0.32, 0.75 + Math.sin(a) * 0.32, -0.3).scale.z = 0.4; } add(g, new T.SphereGeometry(0.2, 14, 10), "#ffd21f", 0.5, 0.75, -0.2); add(g, new T.CylinderGeometry(0.05, 0.05, 0.7, 8), "#3d8f2e", 0.5, 0.2, -0.3); }
    if (i === 1) { add(g, new T.CylinderGeometry(0.1, 0.13, 0.35, 12), "#fff1dc", 0.5, 0.06, -0.3); add(g, new T.SphereGeometry(0.33, 18, 10, 0, 6.283, 0, 1.57), "#ef5a45", 0.5, 0.2, -0.3); }
    if (i === 2) { add(g, new T.CapsuleGeometry(0.16, 0.5, 5, 14), "#38a86b", 0.5, 0.3, -0.3); add(g, new T.CapsuleGeometry(0.08, 0.2, 4, 10), "#38a86b", 0.76, 0.35, -0.3); }
    return { name, x, y, g, i };
  });
  const drop = new T.Group(), body = mat("#2fa3ff", { roughness: 0.25 }); w.root.add(drop); add(drop, new T.SphereGeometry(0.36, 28, 20), body); const tip = add(drop, new T.ConeGeometry(0.3, 0.52, 24), body, 0, 0.4, 0); tip.scale.x = 1;
  for (const s of [-1, 1]) add(drop, new T.SphereGeometry(0.06, 10, 8), "#1b1540", s * 0.13, 0.04, 0.33); add(drop, new T.TorusGeometry(0.09, 0.022, 6, 14, Math.PI), "#1b1540", 0, -0.08, 0.34).rotation.z = Math.PI;
  const vine = add(w.root, new T.CylinderGeometry(0.07, 0.07, 1, 10), "#7fcf35"); vine.visible = false; let here = spots[0], busy = false; drop.position.set(here.x - 0.35, here.y + 0.28, 0.2);
  const stretch = (tx, ty) => { const a = drop.position, dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 0.01; vine.visible = true; vine.scale.y = d; vine.position.set(a.x + dx / 2, a.y + dy / 2, 0.15); vine.rotation.z = Math.atan2(dy, dx) - Math.PI / 2; };
  for (const s of spots) w.target(s.g, s.name, async () => {
    if (busy || s === here || w.solved) return; busy = true; const a = drop.position.clone(), d = Math.hypot(s.x - here.x, s.y - here.y), gx = s.x - 0.35, gy = s.y + 0.1, far = d > REACH, limit = far ? (REACH / d) * 0.85 : 1;
    await w.tween(0.28, (q) => stretch(lerp(a.x, gx, q * limit), lerp(a.y, gy, q * limit)), { curve: ease.out });
    if (far) { w.say("Too far to stretch. Try a closer ledge."); await w.tween(0.25, (q) => stretch(lerp(a.x, gx, (1 - q) * limit), lerp(a.y, gy, (1 - q) * limit))); vine.visible = false; w.shake(drop); busy = false; return; }
    w.burst(gx, gy, 0.4, "#a6e34f", 6, 2);
    await w.tween(0.6, (q) => { drop.position.set(lerp(a.x, gx, q), lerp(a.y, s.y + 0.28, q) + Math.sin(q * Math.PI) * 0.55, 0.2); drop.rotation.z = Math.sin(q * Math.PI) * (gx > a.x ? -0.7 : 0.7); drop.scale.y = 1 + Math.sin(q * Math.PI) * 0.35; stretch(gx, gy); }); vine.visible = false; here = s; busy = false;
    w.tween(0.25, (q) => { drop.scale.y = 1 - Math.sin(q * Math.PI) * 0.25; }); w.burst(gx, s.y, 0.4, "#7cc8ff", 8, 2); if (s.i === 6) w.won("You made it to the top!"); else w.say(s.name + ". Keep climbing!");
  });
  w.live = (dt, t) => { if (!busy) tip.rotation.z = Math.sin(t * 3) * 0.12; };
  return w;
}

/* Logistics Jam: send crates to the truck of the same colour; three waiting slots */
function logistics(hooks) {
  const w = new World({ sky: gradient("#8ed2f7", "#dff3ff"), width: 7, height: 6.4, tilt: -0.28, ...hooks }), HUE = { red: "#e8443c", blue: "#3b76e0", green: "#2fa35a" };
  add(w.root, new T.PlaneGeometry(80, 60), "#cbb58c", 0, 0, -0.56); add(w.root, box(80, 2.5, 0.4, 0.1), "#4a5168", 0, 2, -0.7); for (let i = -14; i < 15; i++) add(w.root, box(0.9, 0.1, 0.05, 0.02), "#ffcf3f", i * 1.8, 0.95, -0.48);  const crate = (color) => { const g = new T.Group(); add(g, box(0.98, 0.98, 0.8, 0.1), HUE[color]); add(g, box(0.7, 0.7, 0.84, 0.05), new T.Color(HUE[color]).multiplyScalar(0.72).getStyle()); g.color = color; w.root.add(g); return g; };
  const slots = [0, 1, 2].map((i) => { const x = (i - 1) * 1.3; add(w.root, box(1.16, 1.16, 0.12, 0.12), "#f4e6c4", x, 0.05, -0.5); return { x, y: 0.05, crate: null }; });
  const stacks = [["green", "red", "blue"], ["green", "blue", "red"], ["blue", "green", "red"]].map((colors, i) => colors.map((color, k) => { const g = crate(color); g.position.set((i - 1) * 1.7, -2.85 + k * 0.62, k * 0.75 - 0.1); return g; }));
  const order = ["red", "blue", "green"]; let truck = null, busy = true; const queue = []; // taps made while a truck is moving wait their turn
  const arrive = async () => {
    const color = order.shift(); truck = new T.Group(); truck.color = color; truck.load = []; w.root.add(truck); add(truck, box(3.6, 1.35, 0.35, 0.1), new T.Color(HUE[color]).multiplyScalar(0.75).getStyle(), 0, 0, 0); add(truck, box(1.1, 1.3, 1.15, 0.2), HUE[color], 2.4, 0, 0.3); add(truck, box(0.2, 1, 0.5, 0.06), "#d8f1ff", 2.95, 0, 0.55); for (const x of [-1.2, 0.4, 2.4]) for (const y of [-0.72, 0.72]) add(truck, new T.CylinderGeometry(0.3, 0.3, 0.2, 18), "#1d2233", x, y, -0.15);
    await w.tween(0.9, (q) => truck.position.set(lerp(-10, -0.55, q), 2.05, 0), { curve: ease.out }); w.say("The " + color + " truck is here."); for (const s of slots) if (s.crate?.color === color) { const g = s.crate; s.crate = null; await board(g); }
  };
  const go = (g, x, y, z) => { const a = g.position.clone(); return w.tween(0.45, (q) => g.position.set(lerp(a.x, x, q), lerp(a.y, y, q), lerp(a.z, z, q) + Math.sin(q * Math.PI) * 1.6)); };
  const board = async (g) => {
    const k = truck.load.length; truck.load.push(g); await go(g, truck.position.x - 1.15 + k * 1.12, 2.05, 0.6); w.burst(g.position.x, 2.05, 1.1, "#f0e2bf", 5, 2); if (truck.load.length < 3) return;
    const out = truck, load = truck.load.map((m) => [m, m.position.x - out.position.x]); w.say("Full! Off it goes."); await w.tween(0.9, (q) => { out.position.x = lerp(-0.55, 11, q); load.forEach(([m, dx]) => { m.position.x = out.position.x + dx; }); }, { curve: ease.dip }); w.root.remove(out); load.forEach(([m]) => w.root.remove(m)); if (order.length) await arrive(); else w.won("Harbour cleared!");
  };
  stacks.forEach((stack, i) => stack.forEach((g) => { g.target = w.target(g, "", async () => {
    if (w.solved) return; if (busy) { if (queue.length < 3 && !queue.includes(g)) queue.push(g); return; } if (stack.at(-1) !== g) { w.say("Take the crate on top first."); w.shake(stack.at(-1)); return; }
    if (g.color === truck.color) { busy = true; stack.pop(); g.target.on = false; await board(g); } else { const s = slots.find((q) => !q.crate); if (!s) { queue.length = 0; w.say("The waiting slots are full. Tap Start again."); slots.forEach((q) => w.shake(q.crate)); return; } busy = true; stack.pop(); g.target.on = false; s.crate = g; w.say("The " + g.color + " crate waits for its truck."); await go(g, s.x, s.y, 0.1); }
    name(); free();
  }); }));
  const free = () => { busy = false; const next = queue.shift(); if (next?.target.on) next.target.action(); };
  const name = () => stacks.forEach((stack, i) => stack.forEach((g, k) => { g.target.on = k === stack.length - 1; g.target.label = "Stack " + (i + 1) + ", " + g.color + " crate on top"; }));
  name(); arrive().then(free);
  return w;
}

export const makers = { arrow: arrowWell, rangoli, spark: sparkHome, bloom: bloomlock, mix: colorMix, drop: lastDrop, truck: logistics };

// A round played by the page itself, until a visitor takes over: [seconds before the move, start of the target's label]
const steps = (gap, ...labels) => labels.map((l, i) => [typeof gap === "function" ? gap(i) : gap, l]);
export const demos = {
  arrow: steps(0.85, "Red", "Yellow", "Green", "Blue", "Pink", "Teal", "Orange", "Purple"), rangoli: steps(0.95, "Gold", "Pink", "Orange", "Purple", "Teal", "Blue", "Red", "Green"),
  spark: steps(1.1, "blue plug", "Bedroom", "red plug", "Kitchen", "yellow plug", "Attic"), bloom: steps((i) => (i ? 2.7 : 1.2), "Drop the block in column 5", "Drop the block in column 3", "Drop the block in column 2"),
  mix: steps((i) => (i % 2 || !i ? 1.1 : 2.8), "red pot", "yellow pot", "blue pot", "yellow pot", "red pot", "blue pot"), drop: steps(1.3, "Mushroom", "Cactus", "Branch", "High", "Cloud", "Flower"),
  truck: steps((i) => (i ? 2.8 : 1.2), "Stack 2", "Stack 3", "Stack 1", "Stack 1", "Stack 2", "Stack 3", "Stack 3", "Stack 1", "Stack 2")
};

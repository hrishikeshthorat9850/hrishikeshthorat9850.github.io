// The loose 3D pieces in front of every scene: they jump out of windows and games, tumble, bounce, bump and mix.
// Positions are screen pixels (y down); z is the distance towards you. The camera is set so z = 0 matches the page exactly.
import { T, add, box, clamp, ease, hash, lerp, prog } from "./kit.js";
import { movies } from "./movies.js";
const TAU = Math.PI * 2, back = (p) => Math.max(0, ease.back(clamp(p)));
export const rand = (a, b) => a + Math.random() * (b - a), pick = (list) => list[Math.floor(Math.random() * list.length)];
const ARROWS = ["#ef4d6a", "#2fb58f", "#3d8bff", "#ffc933"], BLOCKS = ["#f4c21c", "#9a4fe0", "#4fc03a", "#38a7f0", "#f053a4"], CRATES = ["#f4b51c", "#2fa35a", "#3b76e0", "#e8602c"], PRIMARY = ["#ee3b3b", "#ffd21f", "#2f7df0"], OWN = ["#ffffff"];
const MIXED = { "#ee3b3b#ffd21f": "#ff8a1f", "#2f7df0#ffd21f": "#36b84a", "#2f7df0#ee3b3b": "#9447d6" };
export const loose = { rangoli: ["arrow", ARROWS], arrow: ["arrow", ARROWS], spark: ["bulb", OWN], bloom: ["block", BLOCKS], mix: ["ball", PRIMARY], drop: ["drop", OWN], truck: ["crate", CRATES] };

/* ---------- Shapes: one unit is the piece's radius. White parts take the piece's colour ---------- */
function join(...parts) {
  return T.mergeGeometries(parts.map(([geometry, color, x = 0, y = 0, z = 0]) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone(), c = new T.Color(color), n = g.attributes.position.count, tint = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) tint.set([c.r, c.g, c.b], i * 3); g.setAttribute("color", new T.BufferAttribute(tint, 3)); g.clearGroups(); return g.translate(x, y, z);
  }));
}
function shapes() {
  const head = new T.Shape(); [[1, 0], [0, 0.85], [0, 0.38], [-1, 0.38], [-1, -0.38], [0, -0.38], [0, -0.85]].forEach(([x, y], i) => (i ? head.lineTo(x, y) : head.moveTo(x, y))); head.closePath();
  const arrow = new T.ExtrudeGeometry(head, { depth: 0.36, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 3 }); arrow.translate(0, 0, -0.18);
  const side = Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (i / 12) * 2.1; return { x: Math.max(0, Math.cos(a)), y: Math.sin(a) }; }).concat([{ x: 0.5, y: 0.95 }, { x: 0.2, y: 1.32 }, { x: 0, y: 1.55 }]);
  const ball = (r, w = 20, h = 14) => new T.SphereGeometry(r, w, h), petal = (a) => ball(0.4, 12, 8).scale(0.85, 1.1, 0.4).translate(0, 0.62, 0).rotateZ(a);
  return {
    ball: [join([ball(1, 22, 16), "#fff"]), 220], dot: [join([ball(1, 8, 6), "#fff"]), 300], block: [box(2, 2, 2, 0.32), 90], arrow: [join([arrow, "#fff"]), 110],
    crate: [join([box(2, 2, 2, 0.14), "#fff"], [new T.BoxGeometry(1.45, 1.45, 2.06), "#b9b0a6"], [new T.BoxGeometry(1.45, 2.06, 1.45), "#b9b0a6"], [new T.BoxGeometry(2.06, 1.45, 1.45), "#b9b0a6"]), 90],
    bulb: [join([ball(0.86), "#ffe27a", 0, 0.12], [new T.CylinderGeometry(0.42, 0.34, 0.62, 14), "#33415c", 0, -0.88]), 70],
    drop: [join([new T.LatheGeometry(side, 28), "#2fa3ff"], [ball(0.15, 10, 8), "#241a45", -0.33, 0.1, 0.93], [ball(0.15, 10, 8), "#241a45", 0.33, 0.1, 0.93], [new T.TorusGeometry(0.24, 0.055, 6, 14, Math.PI).rotateZ(Math.PI), "#241a45", 0, -0.12, 0.97]), 60],
    petals: [join(...Array.from({ length: 6 }, (_, i) => [petal((i * TAU) / 6), "#fff"])), 60], petal: [join([ball(1, 16, 10), "#fff"]), 60], ring: [join([new T.TorusGeometry(1, 0.17, 12, 44), "#fff"]), 40], hoop: [join([new T.TorusGeometry(1, 0.075, 10, 56), "#fff"]), 24], rod: [join([new T.CylinderGeometry(1, 1, 1, 8), "#fff"]), 260],
    truck: [join([box(122, 12, 46, 3), "#a82823", -14, 20], [box(51, 62, 46, 8), "#e23b35", 72, 45], [new T.BoxGeometry(26, 20, 47), "#d8f1ff", 77, 57], [new T.BoxGeometry(3, 20, 38), "#d8f1ff", 97, 57], [new T.BoxGeometry(5, 8, 34), "#ffe27a", 97, 27]), 10],
    wheel: [join([new T.CylinderGeometry(15, 15, 10, 22).rotateX(Math.PI / 2), "#1d2233"], [new T.CylinderGeometry(7, 7, 12, 14).rotateX(Math.PI / 2), "#d4d8e6"], [new T.BoxGeometry(4, 22, 11), "#8b90a6"]), 40]
  };
}

/* ---------- Full numbers, one per game. Each returns { length, step(t), draw(t) } ---------- */
const acts = {
  // Arrows escape and a rangoli opens where they meet, then the arrows fly off
  rangoli(w, o) {
    const { at } = o, R = at.R, shots = Array.from({ length: 8 }, (_, i) => ({ a: (i * TAU) / 8, color: ARROWS[i % 4], delay: i * 0.09 }));
    const place = (s, t) => { const p = ease.out(prog(t, s.delay, s.delay + 0.9)), away = prog(t, 3.6 + s.delay, 5) ** 2 * Math.max(w.W, w.H), wide = Math.sin(p * Math.PI) * R; return { x: lerp(o.x, at.x, p) + Math.cos(s.a) * (wide * 1.3 + away), y: lerp(o.y, at.y, p) + Math.sin(s.a) * (wide + away), z: 40 + wide * 0.8 }; };
    return { length: 5.6, step(t) { if (t > 1 && t < 3.6 && Math.random() < 0.4) { const a = rand(0, TAU); w.spark(at.x + Math.cos(a) * R, at.y + Math.sin(a) * R, pick(ARROWS), 60); } },
      draw(t) {
        const close = prog(t, 4.6, 5.5); w.rangoli(at.x, at.y, R * (1 - ease.in(close)), prog(t, 0.8, 2.3), t * 0.35, 0);
        for (const s of shots) if (t > s.delay && (t < s.delay + 0.95 || t > 3.6 + s.delay)) { const p = place(s, t), q = place(s, t + 0.02); w.put("arrow", p.x, p.y, p.z, w.r * 1.2, s.color, Math.atan2(q.y - p.y, q.x - p.x), t * 7 + s.a); }
      } };
  },
  // A well opens and arrows spiral down into it
  arrow(w, o) {
    const { at } = o, R = at.R * 1.9, list = Array.from({ length: 26 }, (_, i) => ({ a: rand(0, TAU), delay: i * 0.15, color: ARROWS[i % 4], done: false }));
    const place = (s, t) => { const p = prog(t, s.delay, s.delay + 2.4), r = R * (1 - p ** 1.6), a = s.a + p * 7.5; return { p, x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * 0.8, z: 30 + 190 * w.u * (1 - p) ** 0.7 }; };
    return { length: 7, step(t) { for (const s of list) if (!s.done && t > s.delay + 2.4) { s.done = true; for (let i = 0; i < 4; i++) w.spark(at.x, at.y, s.color, 190); } },
      draw(t) {
        const size = at.R * 0.42 * back(prog(t, 0, 0.6)) * (1 - prog(t, 6.5, 7)) * (1 + 0.05 * Math.sin(t * 9));
        if (size > 1) { w.put("petal", at.x, at.y, 2, size, "#140f38", 0, 0, 0, 1, 1, 0.05); w.put("ring", at.x, at.y, size * 0.2, size * 1.12, "#7d55f0", t * 2); w.put("ring", at.x, at.y, size * 0.1, size * 1.42, "#bea5ff", 0, 0, 0, 1, 1, 0.5); }
        for (const s of list) { const p = place(s, t), q = place(s, t + 0.02); if (p.p > 0 && p.p < 1) w.put("arrow", p.x, p.y, p.z, w.r * 1.3 * (1 - p.p * 0.6), s.color, Math.atan2(q.y - p.y, q.x - p.x), t * 6 + s.a); }
      } };
  },
  // Wires run out, a spark travels along each one and its lamp switches on
  spark(w, o) {
    const n = w.W < 760 ? 4 : 6, h = 130 * w.u, from = w.W < 760 ? { x: 0, y: w.ground - 190 * w.u } : o, lamps = Array.from({ length: n }, (_, i) => ({ x: w.W * ((i + 0.5) / n) })).sort((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x));
    lamps.forEach((l, i) => { l.on = 1.1 + i * 0.45; l.lit = false; });
    const wire = (l, p) => { const top = w.ground - h, my = Math.max(from.y, top) + 50 * w.u, q = 1 - p; return { x: q * q * from.x + 2 * q * p * lerp(from.x, l.x, 0.5) + p * p * l.x, y: q * q * from.y + 2 * q * p * my + p * p * top }; };
    return { length: 7.4, step(t) { for (const l of lamps) if (!l.lit && t > l.on) { l.lit = true; for (let i = 0; i < 10; i++) w.spark(l.x, w.ground - h, "#ffe06a", 220); } },
      draw(t) {
        const gone = 1 - ease.in(prog(t, 6.7, 7.4));
        lamps.forEach((l, i) => {
          const up = back(prog(t, i * 0.08, 0.5 + i * 0.08)) * gone, run = prog(t, 0.2, 0.9 + i * 0.1) * gone, top = w.ground - h * up, go = prog(t, l.on - 0.5, l.on);
          w.rod(l.x, w.ground, l.x, top, 26, 4 * w.u, "#4a5a7c"); let a = wire(l, 0); for (let k = 1; k <= 10 && run > 0; k++) { const b = wire(l, (k / 10) * run); w.rod(a.x, a.y, b.x, b.y, 26, 2.4 * w.u, "#ffb84a"); a = b; }
          if (go > 0 && go < 1) { const p = wire(l, go); w.put("dot", p.x, p.y, 34, 8 * w.u, "#ffffff"); w.glow(p.x, p.y, 40, 40 * w.u, 0.9); }
          if (t > l.on) { w.put("bulb", l.x, top - 14 * w.u, 26, 19 * w.u * gone, "#ffffff", 0, 0, t); w.glow(l.x, top - 14 * w.u, 50, 105 * w.u * gone, t - l.on < 0.35 && Math.sin(t * 70) > 0 ? 0.25 : 0.75); } else w.put("ball", l.x, top - 12 * w.u, 26, 14 * w.u * up, "#7d86a8");
        });
      } };
  },
  // Blocks drop into two rows, the rows clear, and flowers grow there
  bloom(w, o) {
    const r = 19 * w.u, cols = 9, left = clamp(o.x - r * cols, 8, Math.max(8, w.W - r * 2 * cols - 8)); let cleared = false;
    const cells = Array.from({ length: cols * 2 }, (_, i) => ({ x: left + r + (i % cols) * r * 2, row: i < cols ? 0 : 1, delay: i * 0.11, color: BLOCKS[Math.floor(i / 2) % 5], spin: rand(-6, 6) }));
    const flowers = Array.from({ length: 11 }, (_, i) => ({ x: left + r * 0.5 + i * ((r * 2 * cols - r) / 10), h: rand(55, 120) * w.u, z: rand(20, 70), color: pick(["#f053a4", "#ffffff", "#b06cf0", "#ff8f3a"]), delay: 3.1 + i * 0.06 }));
    return { length: 8, step(t) { if (!cleared && t > 2.9) { cleared = true; for (const c of cells) for (let i = 0; i < 4; i++) w.spark(c.x, w.ground - r - c.row * r * 2, c.color, 260); } },
      draw(t) {
        if (t < 2.9) for (const c of cells) { const p = prog(t, c.delay, c.delay + 0.7), ty = w.ground - r - c.row * r * 2; if (p > 0) w.put("block", lerp(o.x, c.x, p), lerp(o.y, ty, p) - Math.sin(p * Math.PI) * 110 * w.u, 24 + Math.sin(p * Math.PI) * 130, r * (1 - 0.9 * prog(t, 2.72, 2.9)), c.color, (1 - p) * c.spin, (1 - p) * 5, (1 - p) * c.spin); }
        const fade = 1 - ease.in(prog(t, 7.2, 8));
        for (const f of flowers) if (t > f.delay) { const g = back(prog(t, f.delay, f.delay + 0.8)) * fade, sway = Math.sin(t * 2.2 + f.x) * 8 * w.u, y = w.ground - f.h * g; w.rod(f.x, w.ground + 4, f.x + sway, y, f.z, 3 * w.u, "#3d9a30"); w.put("petals", f.x + sway, y, f.z + 4, 21 * w.u * g, f.color, t * 0.4 + f.x, 0.35); w.put("ball", f.x + sway, y, f.z + 9 * w.u, 7 * w.u * g, "#ffd21f"); }
      } };
  },
  // Balls pour out, bounce, and two different primaries mix into a new colour
  mix(w, o) { let sent = 0; return { length: 4.5, step(t) { while (sent < 26 && t > sent * 0.09) { sent++; w.body("ball", o.x, o.y, rand(-380, 380), rand(-620, -260), pick(PRIMARY)); } }, draw() {} }; },
  // The drop swings from grip to grip on its vine
  drop(w, o) {
    const dir = o.x > w.W / 2 ? -1 : 1, gap = clamp(w.W * 0.13, 84, 140), L = gap * 0.85, lean = Math.asin(0.5 / 0.85), hop = 0.95, y0 = w.ground - L - 45 * w.u, count = Math.ceil((dir > 0 ? w.W - o.x : o.x) / gap) + 1;
    const place = (t) => { const s = (t - 0.7) / hop; if (s < 0) return { x: o.x, y: lerp(o.y, y0 + L * Math.cos(lean), ease.out(prog(t, 0, 0.7))), i: -1, z: 40 }; const i = Math.floor(s), a = -Math.cos((s - i) * Math.PI) * lean * dir; return { i, a, x: o.x + dir * gap * (i + 0.5) + Math.sin(a) * L, y: y0 + Math.cos(a) * L, z: 40 + 60 * Math.cos(a) }; };
    return { length: 1 + count * hop, step(t) { const p = place(t); if (Math.random() < 0.3) w.spark(p.x, p.y + w.r, "#7cc8ff", 40); },
      draw(t) {
        const p = place(t), end = 1 - prog(t, 0.4 + count * hop, 0.7 + count * hop);
        for (let i = 0; i < count; i++) { const g = back(prog(t, i * 0.07, 0.4 + i * 0.07)) * end, x = o.x + dir * gap * (i + 0.5); if (g > 0) { w.put("ball", x, y0, 40, 11 * w.u * g, "#e8553a"); w.put("ball", x, y0, 48, 6 * w.u * g, "#ffd36b"); } }
        if (p.i >= 0) { const ax = o.x + dir * gap * (p.i + 0.5); w.rod(ax, y0, p.x, p.y - w.r, 40, 3.4 * w.u, "#7fcf35"); for (const k of [0.35, 0.65]) w.put("petal", lerp(ax, p.x, k) + 9 * w.u, lerp(y0, p.y, k), 44, 10 * w.u, "#a6e34f", k * 3, 0, 0, 1, 0.45, 0.3); }
        w.put("drop", p.x, p.y, p.z, w.r * 1.45 * end, "#ffffff", p.i >= 0 ? -p.a * 0.8 : 0, 0, p.i >= 0 ? p.a : 0);
      } };
  },
  // A truck pulls up, crates jump on, and it drives away
  truck(w, o) {
    const u = w.u * 1.25, stop = clamp(o.x, 90 * u, w.W - 110 * u), crates = Array.from({ length: 7 }, (_, i) => ({ dx: (-54 + (i % 4) * 27 + (i > 3 ? 13 : 0)) * u, dy: (-39 - (i > 3 ? 25 : 0)) * u, delay: 1.3 + i * 0.26, color: CRATES[i % 4], landed: false }));
    const truckX = (t) => (t < 4 ? lerp(-130 * u, stop, ease.out(prog(t, 0, 1.3))) : lerp(stop, w.W + 160 * u, prog(t, 4, 5.8) ** 2));
    return { length: 6, step(t) { for (const k of crates) if (!k.landed && t > k.delay + 0.6) { k.landed = true; w.bump?.(300); for (let i = 0; i < 4; i++) w.spark(stop + k.dx, w.ground + k.dy + 12 * u, "#e9dcc0", 110); } if ((t < 1.3 || t > 4) && Math.random() < 0.4) w.puff(truckX(t) - 82 * u, w.ground - 14 * u); },
      draw(t) {
        const x = truckX(t), z = 40 * u; w.truck(x, w.ground, z, u, x / (15 * u), false);
        for (const k of crates) { const p = prog(t, k.delay, k.delay + 0.6); if (p > 0) w.put("crate", p < 1 ? lerp(o.x, stop + k.dx, p) : x + k.dx, lerp(o.y, w.ground + k.dy, p) - Math.sin(p * Math.PI) * 90 * u, z + Math.sin(p * Math.PI) * 90, 12.5 * u, k.color, (1 - p) * 5, (1 - p) * 4); }
      } };
  }
};

/* ---------- The stage ---------- */
export function makePieces() {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 1, 10), o = new T.Object3D(), pools = {}, colors = {}; o.rotation.order = "ZYX";
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 }), plain = new T.MeshStandardMaterial({ roughness: 0.38 }), lit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: "#ffc23a", emissiveIntensity: 0.6 });
  for (const [kind, [geometry, most]] of Object.entries(shapes())) { const m = new T.InstancedMesh(geometry, kind === "bulb" ? lit : geometry.attributes.color ? paint : plain, most); m.castShadow = kind !== "dot"; pools[kind] = m; }
  const light = document.createElement("canvas"); light.width = light.height = 64; { const c = light.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,226,120,.85)"); g.addColorStop(0.4, "rgba(255,190,70,.3)"); g.addColorStop(1, "rgba(255,180,60,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
  pools.glow = new T.InstancedMesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(light), transparent: true, depthWrite: false }), 60);
  pools.puff = new T.InstancedMesh(new T.SphereGeometry(1, 12, 9), new T.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0.55, depthWrite: false }), 60);
  for (const m of Object.values(pools)) { m.frustumCulled = false; m.count = 0; m.setColorAt(0, new T.Color("#fff")); scene.add(m); }
  scene.add(new T.HemisphereLight("#ffffff", "#7a6cc0", 1.5)); const sun = new T.DirectionalLight("#fff3e0", 2.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 4; sun.shadow.bias = -0.002; scene.add(sun, sun.target);
  const wall = add(scene, new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ opacity: 0.26, depthWrite: false }), 0, 0, 0.6); wall.castShadow = false; wall.receiveShadow = true; // shadows of the pieces, over whatever is behind
  // The old scene during a movie: a sheet in front of the new one, with holes cut by a small black-and-white picture
  const holes = document.createElement("canvas"), pen = holes.getContext("2d"), mask = new T.CanvasTexture(holes), sheet = add(scene, new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ alphaMap: mask, alphaTest: 0.5, toneMapped: false })); sheet.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <colorspace_fragment>", ""); }; // the picture already has its final colours
  sheet.castShadow = sheet.receiveShadow = sheet.visible = false;
  const COLS = 44, ROWS = 9, water = add(scene, new T.PlaneGeometry(1, 1, COLS, ROWS), new T.MeshStandardMaterial({ color: "#2a93ff", roughness: 0.12, side: T.DoubleSide })); water.frustumCulled = false; water.visible = false;
  let D = 1;
  const next = (kind, color) => { const m = pools[kind]; if (m.count >= m.instanceMatrix.count) return; o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count++, (colors[color] ??= new T.Color(color))); };
  const at = (x, y, z) => { const k = 1 - z / D; o.position.set((x - w.W / 2) * k, (w.H / 2 - y) * k, z); }; // keeps a piece on its pixel however near it is
  const w = {
    scene, camera, W: 1, H: 1, u: 1, r: 17, ground: 1, pointer: null, bodies: [], bits: [], acts: [], movie: null, bump: null,
    resize(W, H) {
      w.W = W; w.H = H; w.u = W < 760 ? 0.68 : 1; w.r = 17 * w.u; w.ground = H; D = H / 2 / Math.tan(Math.PI / 12); camera.aspect = W / H; camera.position.z = D; camera.near = D * 0.12; camera.far = D * 1.5; camera.updateProjectionMatrix();
      wall.scale.set(W * 1.2, H * 1.2, 1); sheet.scale.set(W, H, 1); sun.position.set(-D * 0.25, D * 0.45, D * 0.9); const s = Math.max(W, H) * 0.62; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: D * 0.1, far: D * 1.8 }); sun.shadow.camera.updateProjectionMatrix();
      const k = 640 / Math.max(W, H); holes.width = Math.round(W * k); holes.height = Math.round(H * k); mask.dispose();
    },
    shadows(on) { sun.castShadow = wall.visible = on; },
    // a = turn on the page (clockwise), rx = roll, ry = spin
    put(kind, x, y, z, r, color, a = 0, rx = 0, ry = 0, sx = 1, sy = 1, sz = 1) { if (r < 0.4) return; at(x, y, z); o.rotation.set(rx, ry, -a); o.scale.set(r * sx, r * sy, r * sz); next(kind, color); },
    rod(x1, y1, x2, y2, z, r, color) { const l = Math.hypot(x2 - x1, y2 - y1); if (l < 0.5) return; at((x1 + x2) / 2, (y1 + y2) / 2, z); o.rotation.set(0, 0, Math.atan2(y1 - y2, x2 - x1) - Math.PI / 2); o.scale.set(r, l + r * 0.8, r); next("rod", color); },
    glow(x, y, z, r, strength = 1) { r *= 0.6 + 0.4 * strength; if (r < 1) return; at(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(r, r, 1); next("glow", "#ffffff"); },
    cloud(x, y, z, r) { at(x, y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(r); next("puff", "#e4e7f5"); },
    // hole > 0 pushes every petal outside a circle, so you can pass through the middle
    rangoli(x, y, R, open, spin, hole) {
      const ring = (n, offset, length, width, color, p, z) => { const s = back(p); if (p <= 0) return; for (let i = 0; i < n; i++) { const a = offset + (i * TAU) / n + spin, d = hole ? Math.max(length * 0.55 * s, hole + length * 0.36) : length * 0.55 * s; w.put("petal", x + Math.sin(a) * d, y - Math.cos(a) * d, z * R + 6, R, color, a, (1 - s) * 1.3 - 0.18, 0, (width / R) * s, ((length * 0.45) / R) * s, (width / R) * 0.55); } };
      ring(16, 0, R * 1.08, R * 0.06, "#fff0c4", open * 3 - 2, 0.02); ring(8, TAU / 16, R * 0.92, R * 0.16, "#ef5d7c", open * 3 - 1.2, 0.04); ring(8, 0, R * 0.8, R * 0.15, "#ffb347", open * 3 - 0.6, 0.09); ring(8, TAU / 16, R * 0.5, R * 0.12, "#2fb594", open * 3, 0.14);
      w.put("ball", x, y, R * 0.16, R * 0.17 * back(open * 3) * (hole ? 0 : 1), "#fff7e8", 0, 0, 0, 1, 1, 0.6);
    },
    truck(x, y, z, u, roll, flip) { const s = flip ? -1 : 1; w.put("truck", x, y, z, u, "#ffffff", 0, 0, flip ? Math.PI : 0); for (const wx of [-48, 66]) for (const side of [-1, 1]) w.put("wheel", x + wx * u * s, y - 14 * u, z + side * 21 * u, u, "#ffffff", roll * s); },
    wave(top, deep, height) { // a roll of water across the whole page
      const p = water.geometry.attributes.position; water.visible = true;
      for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) { const v = r / ROWS, x = (c / COLS) * w.W * 1.3 - w.W * 0.15, z = Math.sin(v * Math.PI) * deep * 0.5 + 3, k = 1 - z / D, y = top(x) + deep * (0.5 - 0.5 * Math.cos(v * Math.PI)) + Math.sin(c * 0.9 + v * 7 + height) * 3; p.setXYZ(r * (COLS + 1) + c, (x - w.W / 2) * k, (w.H / 2 - y) * k, z); }
      p.needsUpdate = true; water.geometry.computeVertexNormals();
    },
    body(kind, x, y, vx, vy, color) { if (w.bodies.length > 46) w.bodies.shift(); w.bodies.push({ kind, x, y, z: rand(30, 60), vx, vy, vz: rand(-60, 200), color, r: w.r * rand(0.85, 1.1), a: rand(0, TAU), rx: rand(0, TAU), ry: rand(-0.6, 0.6), spin: vx / 60, roll: rand(-5, 5), life: rand(9, 12), age: 0 }); },
    spark(x, y, color, speed) { const a = rand(0, TAU), v = rand(0.2, 1) * speed; if (w.bits.length < 240) w.bits.push({ x, y, z: 50, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rand(0, speed), g: 320, life: rand(0.4, 0.9), max: 0.9, r: rand(2.5, 5), color }); },
    puff(x, y) { if (w.bits.length < 240) w.bits.push({ x, y, z: 40, vx: rand(-20, 6), vy: rand(-34, -16), vz: 0, g: -6, life: rand(1, 1.7), max: 1.7, r: rand(5, 9), smoke: true }); },
    play(name, options) { if (w.acts.length < 7) w.acts.push({ t: 0, ...acts[name](w, options) }); },
    kick(p, power) { for (const b of w.bodies) { const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < 150) { b.vx += (dx / d) * power; b.vy -= power * 1.2; b.vz += rand(-100, 200); b.roll = rand(-9, 9); } } for (let i = 0; i < 14; i++) w.spark(p.x, p.y, pick(ARROWS), 260); },
    clear() { w.bodies = []; w.bits = []; w.acts = []; },
    step(dt) {
      for (const a of w.acts) { a.t += dt; a.step(a.t); } w.acts = w.acts.filter((a) => a.t < a.length); const list = w.bodies;
      for (const b of list) {
        b.age += dt; b.vy += 1300 * dt; if (w.pointer) { const dx = b.x - w.pointer.x, dy = b.y - w.pointer.y, d = Math.hypot(dx, dy) || 1; if (d < 85) { b.vx += (dx / d) * 2600 * dt; b.vy += (dy / d) * 3400 * dt; } }
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.spin * dt; b.rx += b.roll * dt;
        if (b.y > w.ground - b.r) { b.y = w.ground - b.r; if (b.vy > 160) w.bump?.(b.vy, b.kind); b.vy = b.vy > 90 ? -b.vy * 0.58 : 0; b.vx *= 0.985; b.vz *= 0.97; b.spin = b.vx / b.r; b.roll *= 0.9; if (b.kind !== "ball" && !b.vy) b.rx = lerp(b.rx, Math.round(b.rx / Math.PI) * Math.PI, 0.12); }
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.7; } else if (b.x > w.W - b.r) { b.x = w.W - b.r; b.vx = -Math.abs(b.vx) * 0.7; } if (b.z < b.r) { b.z = b.r; b.vz = Math.abs(b.vz) * 0.6; } else if (b.z > 210) { b.z = 210; b.vz = -Math.abs(b.vz) * 0.6; }
      }
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, min = a.r + b.r, d = Math.hypot(dx, dy, dz) || 1; if (d >= min || a.gone || b.gone) continue;
        const nx = dx / d, ny = dy / d, nz = dz / d, push = (min - d) / 2; a.x -= nx * push; a.y -= ny * push; a.z -= nz * push; b.x += nx * push; b.y += ny * push; b.z += nz * push;
        const hit = ((a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.vz - b.vz) * nz) * 0.85; if (hit > 0) { a.vx -= hit * nx; a.vy -= hit * ny; a.vz -= hit * nz; b.vx += hit * nx; b.vy += hit * ny; b.vz += hit * nz; }
        const blend = a.kind === "ball" && b.kind === "ball" && a.age > 0.5 && b.age > 0.5 && MIXED[[a.color, b.color].sort().join("")];
        if (blend) { a.color = blend; a.r = Math.min(a.r * 1.25, 30 * w.u); a.vy = -320; a.life = a.age + 5; b.gone = true; for (let k = 0; k < 10; k++) w.spark(b.x, b.y, blend, 200); }
      }
      w.bodies = list.filter((b) => !b.gone && b.age < b.life); for (const p of w.bits) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.smoke) p.r += 9 * dt; } w.bits = w.bits.filter((p) => p.life > 0);
    },
    hold(texture) { sheet.material.map = texture; sheet.material.needsUpdate = true; }, // the picture of the scene we are leaving
    // Draws everything over the finished frame
    render(renderer) {
      if (!w.movie && !w.bodies.length && !w.bits.length && !w.acts.length) return;
      for (const m of Object.values(pools)) m.count = 0; water.visible = false; sheet.visible = Boolean(w.movie);
      for (const a of w.acts) a.draw(a.t);
      for (const b of w.bodies) { const s = clamp((b.life - b.age) * 3) * back(prog(b.age, 0, 0.25)); w.put(b.kind, b.x, b.y, b.z, b.r * s, b.color, b.a, b.rx, b.ry); if (b.kind === "bulb") w.glow(b.x, b.y, b.z + 4, b.r * 2.6 * s, 0.6); }
      for (const p of w.bits) if (p.smoke) w.cloud(p.x, p.y, p.z, p.r * clamp(p.life * 2)); else w.put("dot", p.x, p.y, p.z, p.r * clamp(p.life * 2.5), p.color);
      if (w.movie) {
        const { name, t, back: reverse } = w.movie, k = holes.width / w.W; pen.setTransform(1, 0, 0, 1, 0, 0); pen.fillStyle = "#fff"; pen.fillRect(0, 0, holes.width, holes.height); pen.setTransform(k, 0, 0, k, 0, 0); pen.fillStyle = "#000";
        movies[name](w, w.W, w.H, clamp(t), (path) => { pen.beginPath(); path(pen); pen.fill(); }, reverse); mask.needsUpdate = true;
      }
      for (const m of Object.values(pools)) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
      renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, camera); renderer.autoClear = true;
    }
  };
  return w;
}

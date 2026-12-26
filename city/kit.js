// Shared pieces for the 3D city: materials, shapes, easing, and the base every game world is built on.
import * as T from "./lib/three.min.js";
export { T };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, p) => a + (b - a) * p;
export const prog = (u, a, b) => clamp((u - a) / (b - a));
export const ease = {
  line: (p) => p, in: (p) => p * p, out: (p) => 1 - (1 - p) ** 3, both: (p) => p * p * (3 - 2 * p),
  back: (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2, dip: (p) => 2.7 * p ** 3 - 1.7 * p * p
};
export const hash = (i, seed = 1) => { const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
const materials = new Map();
export function mat(color, options) {
  if (options) return new T.MeshStandardMaterial({ color, roughness: 0.55, ...options });
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.55 }));
  return materials.get(color);
}
export function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, typeof material === "string" ? mat(material) : material);
  mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
const boxes = new Map();
export function box(w, h, d, r = 0.12) {
  const key = [w, h, d, r].join();
  if (!boxes.has(key)) boxes.set(key, new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
  return boxes.get(key);
}
export function picture(w, h, paint) {
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h; paint(canvas.getContext("2d"), w, h);
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace; return texture;
}
export const gradient = (...stops) => picture(8, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); c.fillStyle = g; c.fillRect(0, 0, w, h); });
let glowMap;
export function glow(parent, color, size, x, y, z, opacity = 0.7) {
  glowMap ??= picture(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "#fff"); g.addColorStop(0.3, "rgba(255,255,255,.4)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color, blending: T.AdditiveBlending, transparent: true, opacity, depthWrite: false, fog: false }));
  sprite.position.set(x, y, z); sprite.scale.setScalar(size); parent.add(sprite); return sprite;
}
let arrowShape;
export function arrow(color, size = 1) { // points along +x, faces +z
  if (!arrowShape) {
    const s = new T.Shape(); [[0.36, 0], [0.02, 0.34], [0.02, 0.15], [-0.34, 0.15], [-0.34, -0.15], [0.02, -0.15], [0.02, -0.34]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
    arrowShape = new T.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 });
  }
  const group = new T.Group(); add(group, arrowShape, color); group.scale.setScalar(size); return group;
}

// A game world: its own scene, things you can tap, tweens, and sparks. "Again" simply builds a new one.
export class World {
  constructor({ sky, width, height, below = 0, tilt = -0.32, say, win, cue = () => {} }) {
    this.scene = new T.Scene(); this.scene.background = sky; this.width = width; this.height = height; this.below = below; this.say = say; this.finish = win; this.cue = cue;
    this.root = new T.Group(); this.tilt = tilt; this.root.rotation.x = tilt; this.scene.add(this.root);
    this.targets = []; this.tweens = []; this.solved = false; this.time = 0;
    this.scene.add(new T.HemisphereLight("#ffffff", "#8b7cc0", 1.35));
    this.sun = new T.DirectionalLight("#fff3e0", 2.1); this.sun.position.set(-4, 7, 9); this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 26 }); this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.001; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun);
    this.bits = Array.from({ length: 48 }, () => { const m = new T.Mesh(SPARK, new T.MeshBasicMaterial()); m.visible = false; m.life = 0; m.v = new T.Vector3(); this.root.add(m); return m; });
  }
  target(object, label, action) { const t = { object, label, action, on: true }; object.traverse((o) => { o.target = t; }); this.targets.push(t); return t; }
  // resolves when the movement ends; run(p) gets 0..1 already eased
  tween(seconds, run, { delay = 0, curve = ease.both } = {}) { return new Promise((done) => { this.tweens.push({ t: -delay, seconds, run, curve, done }); }); }
  wait(seconds) { return this.tween(seconds, () => {}); }
  shake(object) { this.cue("no"); const x = object.position.x; return this.tween(0.35, (p) => { object.position.x = x + Math.sin(p * Math.PI * 5) * 0.09 * (1 - p); }, { curve: ease.line }); }
  burst(x, y, z, color, count = 14, power = 3) {
    if (!this.solved) this.cue("land");
    for (const b of this.bits.filter((m) => m.life <= 0).slice(0, count)) { b.life = 0.5 + Math.random() * 0.5; b.visible = true; b.material.color.set(color); b.position.set(x, y, z); const a = Math.random() * 6.283; b.v.set(Math.cos(a) * power * Math.random(), Math.sin(a) * power * Math.random() + 1, Math.random() * power); }
  }
  won(message) { if (this.solved) return; this.solved = true; this.cue("win"); this.say(message); for (let i = 0; i < 6; i++) this.burst((i - 2.5) * 1.1, 1, 1.4, ["#ffb52e", "#f053a4", "#3fc78f", "#3d8bff"][i % 4], 8, 4); this.finish(); }
  update(dt) {
    this.time += this.quiet ? 0 : dt;
    for (const w of this.tweens) { w.t += dt; if (w.t >= 0) w.run(w.curve(clamp(w.t / w.seconds))); }
    const ended = this.tweens.filter((w) => w.t >= w.seconds); this.tweens = this.tweens.filter((w) => w.t < w.seconds); ended.forEach((w) => w.done());
    for (const b of this.bits) if (b.life > 0) { b.life -= dt; b.v.y -= 7 * dt; b.position.addScaledVector(b.v, dt); b.scale.setScalar(Math.max(0.01, b.life)); if (b.life <= 0) b.visible = false; }
    this.live?.(dt, this.time);
  }
}
const SPARK = new T.SphereGeometry(0.11, 8, 6);

const DIGITS = {"0":[["M",28.6,-2.2],["L",28.6,-2.2],["Q",21.6,-2.2,16.8,0.3],["Q",11.9,2.7,8.9,6.7],["Q",5.9,10.7,4.3,15.5],["Q",2.6,20.3,2,25.2],["Q",1.4,30,1.4,34],["L",1.4,34],["Q",1.4,37.6,2,42.3],["Q",2.6,47,4.2,51.9],["Q",5.7,56.7,8.7,60.9],["Q",11.7,65,16.6,67.6],["Q",21.4,70.1,28.4,70.1],["L",28.4,70.1],["Q",35.2,70.1,40,67.6],["Q",44.7,65.1,47.7,61.1],["Q",50.6,57,52.3,52.2],["Q",53.9,47.3,54.5,42.5],["Q",55.1,37.7,55.1,33.9],["L",55.1,33.9],["Q",55.1,29.9,54.5,25.1],["Q",53.8,20.2,52.2,15.4],["Q",50.5,10.6,47.6,6.6],["Q",44.6,2.6,40,0.2],["Q",35.3,-2.2,28.6,-2.2],["Z"],["M",28.2,16.2],["L",28.2,16.2],["Q",30.8,16.2,32.4,17.5],["Q",34,18.7,34.9,20.7],["Q",35.8,22.7,36.2,25.1],["Q",36.6,27.4,36.7,29.7],["Q",36.8,31.9,36.8,33.5],["L",36.8,33.5],["L",36.8,34],["Q",36.8,39.8,35.9,43.8],["Q",34.9,47.7,33.1,49.8],["Q",31.2,51.8,28.3,51.8],["L",28.3,51.8],["Q",25.3,51.8,23.4,49.8],["Q",21.5,47.8,20.6,43.8],["Q",19.7,39.8,19.7,33.9],["L",19.7,33.9],["Q",19.7,28.2,20.7,24.3],["Q",21.6,20.3,23.5,18.3],["Q",25.4,16.2,28.2,16.2],["Z"]],"2":[["M",46.6,-1.1],["L",10.5,-1.1],["Q",6.8,-1.1,4.1,1.7],["Q",1.4,4.5,1.4,8.2],["L",1.4,8.2],["Q",1.4,10.1,1.9,11.8],["Q",2.3,13.5,3.1,15.1],["Q",3.9,16.6,5,17.9],["L",5,17.9],["Q",7.6,21.2,11.4,23.9],["Q",15.2,26.6,19.3,29],["Q",23.4,31.4,27,33.8],["Q",30.6,36.2,32.9,39],["Q",35.1,41.8,35.1,45.2],["L",35.1,45.2],["Q",35.1,46.2,34.7,47.8],["Q",34.2,49.3,32.6,50.6],["Q",31,51.8,27.5,51.8],["L",27.5,51.8],["Q",25.4,51.8,23.9,51.3],["Q",22.4,50.7,21.5,49.7],["Q",20.6,48.6,20.2,47.1],["Q",19.7,45.5,19.7,43.5],["L",19.7,43.5],["Q",19.7,41.4,19.3,39.5],["Q",18.9,37.5,17,36.3],["Q",15.1,35,10.5,35],["L",10.5,35],["Q",6,35,4.1,36.4],["Q",2.2,37.7,1.8,39.9],["Q",1.4,42,1.4,44.2],["L",1.4,44.2],["Q",1.4,48.8,3.2,53.4],["Q",4.9,58,8.3,61.8],["Q",11.7,65.5,16.5,67.8],["Q",21.3,70.1,27.4,70.1],["L",27.4,70.1],["Q",34.7,70.1,40.6,66.6],["Q",46.5,63,50,57.1],["Q",53.5,51.1,53.5,43.7],["L",53.5,43.7],["Q",53.5,38.8,51.9,34.8],["Q",50.3,30.8,47.8,27.7],["Q",45.2,24.5,42.3,22.3],["Q",39.4,20,36.7,18.6],["Q",34,17.1,32.2,16.4],["Q",30.4,15.7,30,15.7],["L",30,15.7],["L",31,17.3],["L",46.8,17.3],["Q",49.1,17.3,51.2,16.9],["Q",53.3,16.5,54.6,14.6],["Q",55.9,12.6,55.9,8],["L",55.9,8],["Q",55.9,3.6,54.6,1.7],["Q",53.2,-0.3,51.1,-0.7],["Q",48.9,-1.1,46.6,-1.1],["L",46.6,-1.1],["Z"]],"3":[["M",28.1,-2.1],["L",28.1,-2.1],["Q",22.7,-2.1,17.9,-0.3],["Q",13.1,1.5,9.4,4.7],["Q",5.6,7.8,3.5,11.9],["Q",1.4,15.9,1.4,20.3],["L",1.4,20.3],["Q",1.4,26.6,11.4,26.6],["L",11.4,26.6],["Q",14.2,26.6,15.7,26.1],["Q",17.1,25.6,18,24.4],["Q",18.9,23.1,19.8,20.8],["L",19.8,20.8],["Q",19.8,20.8,20.5,19.6],["Q",21.1,18.3,22.9,17.1],["Q",24.7,15.8,28.2,15.8],["L",28.2,15.8],["Q",30.9,15.8,32.8,16.5],["Q",34.7,17.2,35.8,18.5],["Q",36.8,19.8,36.8,21.5],["L",36.8,21.5],["Q",36.8,23.5,35.8,24.8],["Q",34.8,26.1,33.1,26.7],["Q",31.4,27.3,29.1,27.3],["L",29.1,27.3],["Q",26.9,27.3,24.8,27.6],["Q",22.7,27.9,21.4,29.7],["Q",20,31.5,20,36],["L",20,36],["Q",20,40.6,21.4,42.4],["Q",22.7,44.1,24.9,44.4],["Q",27,44.6,29.2,44.6],["L",29.2,44.6],["Q",31.2,44.6,32.6,44.9],["Q",33.9,45.1,34.6,45.8],["Q",35.3,46.5,35.3,47.8],["L",35.3,47.8],["Q",35.3,49.3,34.6,50.4],["Q",33.8,51.4,32.4,52],["Q",31,52.5,29.1,52.5],["L",29.1,52.5],["Q",26.7,52.5,25.3,51.9],["Q",23.9,51.3,23.2,50.4],["Q",22.4,49.4,21.9,48.5],["L",21.9,48.5],["Q",20,44.3,16.9,43.5],["Q",13.7,42.6,9.3,45],["L",9.3,45],["Q",5,47.6,4.4,50.5],["Q",3.8,53.4,5.8,57.4],["L",5.8,57.4],["Q",5.8,57.3,6.4,58.6],["Q",6.9,59.8,8.4,61.7],["Q",9.9,63.6,12.4,65.6],["Q",14.9,67.5,18.8,68.8],["Q",22.7,70.1,28.1,70.1],["L",28.1,70.1],["Q",34.4,70.1,39.2,68.1],["Q",43.9,66.1,47.2,62.9],["Q",50.4,59.7,52.1,55.9],["Q",53.7,52,53.7,48.2],["L",53.7,48.2],["Q",53.7,44.5,52.5,42],["Q",51.2,39.4,49.6,38],["Q",47.9,36.5,46.8,35.9],["L",46.8,35.9],["Q",47.7,35.3,49.1,34.2],["Q",50.5,33,51.9,31.2],["Q",53.2,29.4,54.2,27.1],["Q",55.1,24.7,55.1,21.7],["L",55.1,21.7],["Q",55.1,14.8,51.6,9.5],["Q",48.1,4.1,42,1],["Q",35.9,-2.1,28.1,-2.1],["Z"]],"5":[["M",23.6,-2.2],["L",23.6,-2.2],["Q",18.9,-2.2,15.3,-1.2],["Q",11.7,-0.1,9.3,1.3],["Q",6.8,2.7,5.6,3.8],["Q",4.3,4.8,4.3,4.8],["L",4.3,4.8],["Q",2.8,6.1,1.7,7.6],["Q",0.5,9,0.5,10.9],["L",0.5,10.9],["Q",0.5,12.5,1.4,14.2],["Q",2.3,15.8,4.2,17.7],["L",4.2,17.7],["Q",5.7,19.4,7.3,20.3],["Q",8.8,21.1,10.4,21.1],["L",10.4,21.1],["Q",11.9,21.1,13.5,20.4],["Q",15,19.6,17.2,17.8],["L",17.2,17.8],["Q",17.2,17.8,17.8,17.4],["Q",18.3,17,19.6,16.6],["Q",20.8,16.2,23,16.2],["L",23,16.2],["Q",25.1,16.2,26.6,16.9],["Q",28,17.6,28.8,18.9],["Q",29.5,20.1,29.5,21.9],["L",29.5,21.9],["Q",29.5,23.6,28.7,24.9],["Q",27.9,26.2,26.5,27],["Q",25.1,27.7,23.3,27.7],["L",23.3,27.7],["Q",22.1,27.7,21.3,27.4],["Q",20.4,27.1,20,26.8],["Q",19.5,26.4,19.4,26.3],["L",19.4,26.3],["Q",18.4,25.4,17.1,24.7],["Q",15.8,23.9,13.8,23.9],["L",13.8,23.9],["Q",12.3,23.9,10.7,24.4],["Q",9.1,24.9,7.3,25.9],["L",7.3,25.9],["Q",4.1,27.6,2.9,28.9],["Q",1.6,30.2,1.6,31.8],["L",1.6,31.8],["L",5.3,60.2],["Q",5.5,61.7,6.1,63.9],["Q",6.7,66,8.6,67.7],["Q",10.5,69.3,14.5,69.3],["L",14.5,69.3],["L",37.4,69.2],["Q",39.7,69.2,41.8,68.8],["Q",43.8,68.4,45.2,66.5],["Q",46.5,64.5,46.5,59.8],["L",46.5,59.8],["Q",46.5,55.5,45.3,53.7],["Q",44,51.8,42,51.5],["Q",40,51.1,37.9,51.1],["L",37.9,51.1],["L",22.5,51.1],["L",21.8,45.8],["Q",22.1,45.9,22.4,45.9],["Q",22.7,45.9,23,46],["Q",23.2,46,23.5,46],["L",23.5,46],["L",24,46],["Q",28.7,46,33,44.2],["Q",37.3,42.3,40.7,39],["Q",44,35.7,46,31.5],["Q",47.9,27.3,47.9,22.6],["L",47.9,22.6],["Q",47.9,15.6,44.7,10],["Q",41.5,4.4,36,1.1],["Q",30.5,-2.2,23.6,-2.2],["Z"]],"9":[["M",11.7,-1],["L",11.7,-1],["Q",9.6,-1,7.7,-0.5],["Q",5.7,-0.1,4.5,1.8],["Q",3.2,3.7,3.2,8.2],["L",3.2,8.2],["Q",3.2,12.8,4.6,14.7],["Q",5.9,16.5,8.1,16.9],["Q",10.2,17.3,12.5,17.3],["L",12.5,17.3],["Q",17,17.3,20.2,18.5],["Q",23.3,19.7,25.4,21.5],["Q",27.4,23.3,28.6,25.1],["Q",29.7,26.9,30.2,28.1],["Q",30.6,29.3,30.6,29.3],["L",30.6,29.3],["L",31.9,28.2],["Q",31.9,28.2,30.9,27.8],["Q",29.8,27.4,28.1,27],["Q",26.4,26.5,24.6,26.5],["L",24.6,26.5],["Q",18.4,26.5,13.1,29.4],["Q",7.8,32.3,4.6,37],["Q",1.4,41.7,1.4,47.2],["L",1.4,47.2],["Q",1.4,53.7,4.6,58.9],["Q",7.8,64.1,13.2,67.2],["Q",18.6,70.2,25.3,70.2],["L",25.3,70.2],["Q",33.2,70.2,38.9,66.8],["Q",44.6,63.3,47.7,56.9],["Q",50.7,50.5,50.7,41.5],["L",50.7,41.5],["Q",50.7,33.9,48.9,27.4],["Q",47.1,20.8,43.8,15.6],["Q",40.4,10.3,35.6,6.6],["Q",30.8,2.9,24.8,1],["Q",18.8,-1,11.7,-1],["Z"],["M",25.2,42.9],["L",25.2,42.9],["Q",27.3,42.9,28.8,43.5],["Q",30.3,44,31.1,45.1],["Q",31.9,46.2,31.9,47.6],["L",31.9,47.6],["Q",31.9,49.6,31.3,50.8],["Q",30.6,52,29.3,52.6],["Q",27.9,53.1,25.7,53.1],["L",25.7,53.1],["Q",23.5,53.1,22.1,52.6],["Q",20.7,52,20.1,50.9],["Q",19.4,49.7,19.4,47.8],["L",19.4,47.8],["Q",19.4,46.4,20.2,45.3],["Q",20.9,44.1,22.2,43.5],["Q",23.5,42.9,25.2,42.9],["Z"]]};
export function digit(ch) { // your display font's number, as a chunky 3D shape 2.9 units tall
  const loops = []; let now;
  for (const [type, ...n] of DIGITS[ch]) {
    if (type === "M") { now = new T.Path(); loops.push(now); now.moveTo(n[0], n[1]); } else if (type === "L") now.lineTo(n[0], n[1]);
    else if (type === "Q") now.quadraticCurveTo(...n); else if (type === "C") now.bezierCurveTo(...n);
  }
  const area = (path) => { const p = path.getPoints(8); return Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y; }, 0)); };
  loops.sort((a, b) => area(b) - area(a));
  const shape = new T.Shape(); shape.curves = loops[0].curves; shape.currentPoint = loops[0].currentPoint; shape.holes = loops.slice(1);
  const geometry = new T.ExtrudeGeometry(shape, { depth: 20, curveSegments: 10, bevelEnabled: true, bevelThickness: 4, bevelSize: 3, bevelSegments: 4 });
  geometry.center(); geometry.scale(0.036, 0.036, 0.036); return geometry;
}

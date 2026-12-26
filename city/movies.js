// The cuts between games, in 3D. Each one uses the pieces of the game you are leaving.
// g = the stage from pieces.js, p = 0..1, cut(path) opens a hole in the old scene; the next game is already live behind it.
import { ease, hash, lerp, prog } from "./kit.js";
const ARROWS = ["#ef4d6a", "#2fb58f", "#3d8bff", "#ffc933", "#9a4fe0", "#ff8a3d"], BLOCKS = ["#f4c21c", "#9a4fe0", "#4fc03a", "#38a7f0", "#f053a4"], PAINT = ["#ee3b3b", "#ffd21f", "#2f7df0", "#ff8a1f", "#36b84a", "#9447d6"], CRATES = ["#f4b51c", "#2fa35a", "#3b76e0", "#e8602c"];
export const LENGTH = 1.3; // seconds

export const movies = {
  // Convoys of big rolling arrows race across and pull the old scene away behind them
  arrow(g, W, H, p, cut, back) {
    const n = W < H ? 8 : 5, h = H / n;
    for (let i = 0; i < n; i++) {
      const s = hash(i, 61) * 0.34, q = prog(p, s, 0.66 + s), x = lerp(-h * 1.2, W + h * 4.6, q * (0.5 + 0.5 * q)), left = Boolean(i % 2) !== Boolean(back), X = (v) => (left ? W - v : v), y = (i + 0.5) * h, turn = left ? Math.PI : 0;
      cut((c) => c.rect(left ? W - x : -1, i * h - 0.5, x + 1, h + 1));
      g.put("arrow", X(x), y, h * 0.75, h * 0.66, ARROWS[i % 6], turn, p * 9 + i);
      for (let k = 1; k < 4; k++) g.put("arrow", X(x - h * (0.35 + k * 1.05)), y + Math.sin(p * 12 + k * 2 + i) * h * 0.16, h * (0.5 + 0.3 * Math.cos(p * 10 + k)), h * (0.4 - k * 0.06), ARROWS[(i + k) % 6], turn, p * 14 + k);
    }
  },
  // A rangoli blooms in the middle, then opens until you have passed through it
  rangoli(g, W, H, p, cut) {
    const far = Math.hypot(W, H) / 2, open = prog(p, 0.36, 1), hole = far * 1.12 * open ** 2.2, R = lerp(Math.min(W, H) * 0.34, far * 0.95, open ** 1.6);
    g.rangoli(W / 2, H / 2, R, prog(p, 0, 0.4), p * 2.2, hole); if (hole > 0) cut((c) => c.arc(W / 2, H / 2, hole, 0, 7));
    for (let k = 0; k < 24; k++) { const a = k * 0.2618 - p * 3, d = hole + R * (0.5 + 0.5 * hash(k, 71)) * prog(p, 0.1, 0.5); g.put("dot", W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d, 60 + 120 * hash(k, 72), 7 * g.u, ARROWS[k % 6]); }
  },
  // A spark runs along the wire, then the wire splits the scene open
  spark(g, W, H, p, cut) {
    const n = W < H ? 6 : 12, run = prog(p, 0, 0.34) * n, open = ease.in(prog(p, 0.32, 1)) * H * 0.68, big = Math.min(W, H) * 0.045, X = (k) => (k / n) * W, Y = (k) => H / 2 + (k % 2 ? 1 : -1) * H * (0.03 + 0.05 * hash(k, 62));
    if (open > 0) cut((c) => { for (let k = 0; k <= n; k++) c.lineTo(X(k), Y(k) - open); for (let k = n; k >= 0; k--) c.lineTo(X(k), Y(k) + open); });
    const z = 30 + open * 0.35;
    for (const s of open > 0 ? [-1, 1] : [1]) for (let k = 0; k < Math.min(n, run); k++) {
      const f = Math.min(1, run - k), y = Y(k) + s * open; g.rod(X(k), y, lerp(X(k), X(k + 1), f), lerp(y, Y(k + 1) + s * open, f), z, big * 0.17, "#ffb52e");
      if (k % 2 || W < H) { const r = big * ease.back(prog(run, k, k + 1.4)); g.put("bulb", X(k), y - s * r, z + 6, r, "#ffffff", s > 0 ? 0 : Math.PI, 0, p * 6); g.glow(X(k), y - s * r, z + 20, r * 4.2, 0.8); }
    }
    if (run < n) { const k = Math.floor(run), x = lerp(X(k), X(k + 1), run - k), y = lerp(Y(k), Y(k + 1), run - k); g.put("ball", x, y, z + 20, big * 0.6, "#ffffff"); g.glow(x, y, z + 40, big * 6, 1); if (Math.random() < 0.7) g.spark(x, y, "#ffe06a", 260); }
  },
  // Blocks tumble in and stack up, then clear and leave flowers for a moment
  bloom(g, W, H, p, cut) {
    const cols = W < H ? 5 : 9, s = W / cols, rows = Math.ceil(H / s);
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const i = r * cols + k, land = (r / rows) * 0.24 + hash(i, 63) * 0.07, fall = prog(p, land, land + 0.17), out = 0.47 + (r / rows) * 0.2 + hash(i, 64) * 0.09, pop = prog(p, out, out + 0.2), q = ease.in(fall); if (!fall) continue;
      const x = (k + 0.5) * s, home = H - (r + 0.5) * s, color = BLOCKS[Math.floor(hash(i, 65) * 5)], tip = (1 - q) * (hash(i, 73) - 0.5) * 5;
      if (pop > 0) cut((c) => c.rect(k * s - 0.5, home - s / 2 - 0.5, s + 1, s + 1));
      g.put("block", x, lerp(-s, home, q) - pop * s * 0.4, s * 0.5 + pop * s * 1.1, s * 0.5 * (1 - ease.in(pop)), color, tip + pop * 2, tip, tip + pop * 3);
      if (i % 3 === 0 && pop > 0) { const f = s * 0.46 * Math.sin(pop * Math.PI); g.put("petals", x, home, s * 0.3, f, BLOCKS[(i + 2) % 5], pop * 2, 0.3); g.put("ball", x, home, s * 0.3 + f * 0.35, f * 0.34, "#ffd21f"); }
    }
  },
  // Paint balls fly in from behind you and the next game opens up inside every splash
  mix(g, W, H, p, cut) {
    const cols = W < H ? 3 : 5, rows = W < H ? 6 : 3, w = W / cols, h = H / rows, reach = Math.hypot(w, h) * 0.98;
    for (let i = 0; i < cols * rows; i++) {
      const x = ((i % cols) + 0.5 + (hash(i, 66) - 0.5) * 0.3) * w, y = (Math.floor(i / cols) + 0.5 + (hash(i, 67) - 0.5) * 0.3) * h, at = 0.2 + hash(i, 68) * 0.34, color = PAINT[i % 6], fly = prog(p, at - 0.2, at), splash = prog(p, at, at + 0.46), r = Math.min(w, h);
      if (fly > 0 && fly < 1) g.put("ball", lerp(W / 2 + (x - W / 2) * 1.5, x, fly), lerp(H * 1.15, y, ease.out(fly)), lerp(H * 0.9, r * 0.2, fly), r * 0.2, color);
      if (splash <= 0 || splash >= 1) { if (splash >= 1) cut((c) => c.arc(x, y, reach, 0, 7)); continue; }
      const hole = reach * ease.in(splash) * 0.98, edge = reach * (0.35 * ease.out(prog(splash, 0, 0.35)) + 0.66 * splash ** 1.8); cut((c) => c.arc(x, y, hole, 0, 7));
      if (splash < 0.45) g.put("petal", x, y, 8, edge * 0.95 * (1 - prog(splash, 0.3, 0.45)), color, 0, 0, 0, 1, 1, 0.12); if (splash < 0.8) g.put("hoop", x, y, 10 + i * 0.5, Math.max(hole, edge * 0.9), color, 0, 0, 0, 1, 1, 2.4 * (1 - splash));
      for (let k = 0; k < 9; k++) { const a = k * 0.698 + at * 9, wild = hash(i * 9 + k, 76), d = edge * (1 + 0.4 * splash * wild); g.put("ball", x + Math.cos(a) * d, y + Math.sin(a) * d, 12 + Math.sin(splash * Math.PI) * r * 0.9 * wild, r * (0.05 + 0.08 * wild) * (1 - splash), color); }
    }
  },
  // A roll of water rises and the drop surfs over the top of the old scene
  drop(g, W, H, p, cut) {
    const deep = H * 0.34, top = lerp(H * 1.1, -H * 0.5, p * (0.62 + 0.38 * p)), wave = (x) => top + Math.sin((x / W) * 8 + p * 13) * H * 0.028 + Math.sin((x / W) * 3.6 - p * 8) * H * 0.034;
    cut((c) => { c.moveTo(-9, H + 9); for (let k = 0; k <= 32; k++) c.lineTo((k / 32) * (W + 18) - 9, wave((k / 32) * W) + deep * 0.5); c.lineTo(W + 9, H + 9); }); g.wave(wave, deep, p * 20);
    for (let k = 0; k < 40; k++) { const x = ((k + 0.5) / 40) * W; g.put("ball", x, wave(x) + 4, 10 + 14 * hash(k, 74), H * (0.011 + 0.012 * hash(k, 75)), "#eaf7ff"); }
    for (let k = 0; k < 20; k++) { const q = (p * 2.6 + hash(k, 69)) % 1, x = hash(k, 70) * W; g.put("ball", x, wave(x) - Math.sin(q * Math.PI) * H * 0.14, 30 + q * 160, H * 0.011 * (1.1 - q), "#7cc8ff"); }
    const x = lerp(W * 0.1, W * 0.88, p), r = Math.min(W, H) * 0.085; g.put("drop", x, wave(x) - r * 0.75, deep * 0.3, r, "#ffffff", Math.sin(p * 13) * 0.28, 0, Math.sin(p * 9) * 0.5);
  },
  // Loaded trucks haul the next game in
  truck(g, W, H, p, cut, back) {
    const n = W < H ? 5 : 3, h = H / n, u = h / 84;
    for (let i = 0; i < n; i++) {
      const at = [0, 0.24, 0.1, 0.32, 0.18][i], q = prog(p, at, at + 0.68), x = lerp(-110 * u, W + 100 * u, q * (0.5 + 0.5 * q)), s = back ? -1 : 1, X = (v) => (back ? W - v : v), floor = (i + 1) * h - 2, z = 34 * u;
      cut((c) => c.rect(back ? W - x + 40 * u : -1, i * h - 0.5, x - 40 * u + 1, h + 1)); if (q <= 0 || q >= 1) continue;
      g.truck(X(x), floor, z, u, x / (15 * u), Boolean(back));
      for (let k = 0; k < 7; k++) g.put("crate", X(x + (-58 + (k % 4) * 27 + (k > 3 ? 13 : 0)) * u), floor - (39.5 + (k > 3 ? 26 : 0)) * u - Math.abs(Math.sin(p * 30 + k)) * u * 1.6, z, 12.8 * u, CRATES[(k + i) % 4], 0, 0, s * 0.05);
      for (let k = 0; k < 4; k++) { const f = (p * 3 + k / 4) % 1; g.cloud(X(x - (84 + f * 55) * u), floor - (14 + f * 22) * u, z, (5 + f * 9) * u * (1 - f * 0.6)); }
    }
  }
};

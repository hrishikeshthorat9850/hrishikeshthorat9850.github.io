// Moves the 3AM street: each game's pieces leave its window (or its banner) and play outside.
// Plain canvas 2D. One World per scene; only scenes on screen are stepped.
(() => {
  const root = document.documentElement;
  const hero = document.getElementById("street");
  const bar = hero.querySelector(".pavement");
  const windows = Array.from(hero.querySelectorAll(".window"));
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const part = (t, from, to) => clamp((t - from) / (to - from), 0, 1);
  const lerp = (a, b, p) => a + (b - a) * p;
  const out = (p) => 1 - (1 - p) ** 3;
  const back = (p) => Math.max(0, 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2); // never below 0: canvas rejects negative radii
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const still = () => root.classList.contains("still");

  const ARROWS = ["#ef4d6a", "#2fb58f", "#3d8bff", "#ffc933"];
  const BLOCKS = ["#f4c21c", "#9a4fe0", "#4fc03a", "#38a7f0", "#f053a4"];
  const CRATES = ["#f4b51c", "#2fa35a", "#3b76e0", "#e8602c"];
  const PRIMARY = ["#ee3b3b", "#ffd21f", "#2f7df0"];
  const MIXED = { "#ee3b3b#ffd21f": "#ff8a1f", "#2f7df0#ffd21f": "#36b84a", "#2f7df0#ee3b3b": "#9447d6" };

  /* ---------- Drawing: every piece is centred on 0,0 with "radius" r ---------- */
  function rounded(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
  const draw = {
    ball(c, r, color) {
      c.fillStyle = color; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.ellipse(-r * 0.35, -r * 0.4, r * 0.28, r * 0.18, -0.7, 0, TAU); c.fill();
    },
    block(c, r, color) {
      c.fillStyle = color; rounded(c, -r, -r, r * 2, r * 2, r * 0.35);
      c.fillStyle = "rgba(255,255,255,.35)"; rounded(c, -r * 0.7, -r * 0.75, r * 1.4, r * 0.4, r * 0.2);
      c.fillStyle = "rgba(0,0,0,.16)"; rounded(c, -r, r * 0.6, r * 2, r * 0.4, r * 0.3);
    },
    crate(c, r, color) {
      c.fillStyle = color; rounded(c, -r, -r, r * 2, r * 2, r * 0.15);
      c.strokeStyle = "rgba(0,0,0,.28)"; c.lineWidth = r * 0.16;
      c.strokeRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
      c.beginPath(); c.moveTo(-r * 0.7, r * 0.7); c.lineTo(r * 0.7, -r * 0.7); c.stroke();
    },
    arrow(c, r, color) {
      c.fillStyle = color; c.strokeStyle = "rgba(20,12,45,.55)"; c.lineWidth = r * 0.14; c.lineJoin = "round";
      c.beginPath(); c.moveTo(r, 0); c.lineTo(0, -r * 0.85); c.lineTo(0, -r * 0.38); c.lineTo(-r, -r * 0.38);
      c.lineTo(-r, r * 0.38); c.lineTo(0, r * 0.38); c.lineTo(0, r * 0.85); c.closePath(); c.fill(); c.stroke();
    },
    bulb(c, r) {
      c.fillStyle = "rgba(255,216,80,.3)"; c.beginPath(); c.arc(0, 0, r * 1.7, 0, TAU); c.fill();
      c.fillStyle = "#33415c"; rounded(c, -r * 0.4, r * 0.55, r * 0.8, r * 0.6, r * 0.12);
      c.fillStyle = "#ffe98f"; c.beginPath(); c.arc(0, -r * 0.1, r * 0.85, 0, TAU); c.fill();
      c.strokeStyle = "#e07b00"; c.lineWidth = r * 0.13; c.beginPath();
      c.moveTo(-r * 0.3, r * 0.5); c.lineTo(-r * 0.15, 0); c.lineTo(0, r * 0.2); c.lineTo(r * 0.15, 0); c.lineTo(r * 0.3, r * 0.5); c.stroke();
    },
    drop(c, r) {
      c.fillStyle = "#2fa3ff"; c.strokeStyle = "#241a45"; c.lineWidth = r * 0.16;
      c.beginPath(); c.moveTo(0, -r * 1.5); c.bezierCurveTo(r * 0.3, -r * 0.8, r, -r * 0.4, r, r * 0.2);
      c.arc(0, r * 0.2, r, 0, Math.PI); c.bezierCurveTo(-r, -r * 0.4, -r * 0.3, -r * 0.8, 0, -r * 1.5); c.fill(); c.stroke();
      c.fillStyle = "#241a45"; c.beginPath(); c.arc(-r * 0.33, r * 0.12, r * 0.15, 0, TAU); c.arc(r * 0.33, r * 0.12, r * 0.15, 0, TAU); c.fill();
      c.beginPath(); c.arc(0, r * 0.35, r * 0.3, 0.2, Math.PI - 0.2); c.stroke();
    },
    flower(c, r, color) {
      c.fillStyle = color;
      for (let i = 0; i < 5; i++) { c.rotate(TAU / 5); c.beginPath(); c.ellipse(0, -r * 0.62, r * 0.36, r * 0.46, 0, 0, TAU); c.fill(); }
      c.fillStyle = "#ffd21f"; c.beginPath(); c.arc(0, 0, r * 0.32, 0, TAU); c.fill();
    },
    rangoli(c, R, open, spin) {
      const ring = (n, offset, length, width, color, p) => {
        const s = back(clamp(p, 0, 1)); if (p <= 0) return;
        for (let i = 0; i < n; i++) {
          c.save(); c.rotate(offset + (i * TAU) / n + spin); c.fillStyle = color;
          c.beginPath(); c.ellipse(0, -length * 0.55 * s, width * s, length * 0.45 * s, 0, 0, TAU); c.fill(); c.restore();
        }
      };
      ring(16, 0, R * 1.08, R * 0.06, "#fff0c4", open * 3 - 2);
      ring(8, TAU / 16, R * 0.92, R * 0.16, "#ef5d7c", open * 3 - 1.2);
      ring(8, 0, R * 0.8, R * 0.15, "#ffb347", open * 3 - 0.6);
      ring(8, TAU / 16, R * 0.5, R * 0.12, "#2fb594", open * 3);
      c.fillStyle = "#fff7e8"; c.beginPath(); c.arc(0, 0, R * 0.17 * back(clamp(open * 3, 0, 1)), 0, TAU); c.fill();
    },
    truck(c, u, wheel) { // origin: middle of the bed, on the road
      c.fillStyle = "#a82823"; c.fillRect(-75 * u, -26 * u, 122 * u, 12 * u);
      c.fillStyle = "#e23b35"; c.beginPath(); c.moveTo(47 * u, -14 * u); c.lineTo(47 * u, -76 * u); c.lineTo(78 * u, -76 * u); c.lineTo(98 * u, -46 * u); c.lineTo(98 * u, -14 * u); c.closePath(); c.fill();
      c.fillStyle = "#d8f1ff"; c.beginPath(); c.moveTo(56 * u, -68 * u); c.lineTo(74 * u, -68 * u); c.lineTo(87 * u, -46 * u); c.lineTo(56 * u, -46 * u); c.closePath(); c.fill();
      c.fillStyle = "#ffe27a"; c.fillRect(92 * u, -30 * u, 7 * u, 9 * u);
      for (const x of [-48, 66]) {
        c.save(); c.translate(x * u, -14 * u); c.rotate(wheel);
        c.fillStyle = "#1d2233"; c.beginPath(); c.arc(0, 0, 15 * u, 0, TAU); c.fill();
        c.fillStyle = "#d4d8e6"; c.beginPath(); c.arc(0, 0, 6 * u, 0, TAU); c.fill(); c.fillRect(-1.5 * u, -12 * u, 3 * u, 24 * u); c.restore();
      }
    }
  };
  function put(c, kind, x, y, angle, r, color, alpha = 1) {
    if (r <= 0 || alpha <= 0) return;
    c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(angle); draw[kind](c, r, color); c.restore();
  }

  /* ---------- The seven games. Each returns { length, step(t, dt), draw(c, t) } ---------- */
  const acts = {
    // Arrows escape and a rangoli opens where they meet, then the arrows fly off.
    rangoli(w, o) {
      const at = w.sky(o), R = at.R, shots = Array.from({ length: 8 }, (_, i) => ({ a: (i * TAU) / 8, color: ARROWS[i % 4], delay: i * 0.09 }));
      const place = (s, t) => {
        const p = out(part(t, s.delay, s.delay + 0.9)), away = part(t, 3.6 + s.delay, 5) ** 2 * Math.max(w.W, w.H);
        const x = lerp(o.x, at.x, p) + Math.sin(p * Math.PI) * Math.cos(s.a) * R * 1.3, y = lerp(o.y, at.y, p) + Math.sin(p * Math.PI) * Math.sin(s.a) * R;
        return { x: x + Math.cos(s.a) * away, y: y + Math.sin(s.a) * away, away };
      };
      return { length: 5.6,
        step(t) {
          for (const s of shots) if (t > s.delay && (t < 1.1 || t > 3.6)) { const p = place(s, t); w.spark(p.x, p.y, s.color, 25); }
          if (t > 1 && t < 3.6 && Math.random() < 0.5) { const a = rand(0, TAU); w.spark(at.x + Math.cos(a) * R, at.y + Math.sin(a) * R, pick(ARROWS), 60); }
        },
        draw(c, t) {
          const open = part(t, 0.8, 2.3), close = part(t, 4.6, 5.5);
          c.save(); c.translate(at.x, at.y); c.globalAlpha = 1 - close; c.scale(1 + close * 0.5, 1 + close * 0.5); draw.rangoli(c, R, open, t * 0.35); c.restore();
          for (const s of shots) if (t > s.delay && (t < s.delay + 0.95 || t > 3.6 + s.delay)) {
            const p = place(s, t), q = place(s, t + 0.02); put(c, "arrow", p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), w.r * 1.15, s.color);
          }
        } };
    },
    // A well opens and arrows spiral into it.
    arrow(w, o) {
      const at = w.sky(o), R = o.fixed ? Math.max(at.R * 2.4, w.W * 0.3) : at.R * 1.5;
      const list = Array.from({ length: 28 }, (_, i) => ({ a: rand(0, TAU), delay: i * 0.15, color: ARROWS[i % 4], done: false }));
      const place = (s, t) => {
        const p = part(t, s.delay, s.delay + 2.4), r = R * (1 - p ** 1.6), a = s.a + p * 7.5, arrive = o.fixed ? 1 : out(part(p, 0, 0.35));
        return { p, x: lerp(o.x, at.x + Math.cos(a) * r, arrive), y: lerp(o.y, at.y + Math.sin(a) * r * 0.8, arrive) };
      };
      return { length: 7,
        step(t) { for (const s of list) if (!s.done && t > s.delay + 2.4) { s.done = true; for (let i = 0; i < 5; i++) w.spark(at.x, at.y, s.color, 190); } },
        draw(c, t) {
          const size = at.R * 0.42 * back(part(t, 0, 0.6)) * (1 - part(t, 6.5, 7)) * (1 + 0.05 * Math.sin(t * 9));
          if (size > 0) {
            for (let i = 3; i >= 0; i--) { c.fillStyle = ["#140f38", "#5a35d6", "rgba(143,107,240,.75)", "rgba(190,165,255,.3)"][i]; c.beginPath(); c.arc(at.x, at.y, size * (1 + i * 0.25), 0, TAU); c.fill(); }
            c.strokeStyle = "#cdb9ff"; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(at.x, at.y, size * (0.35 + i * 0.22), t * 5 + i * 2, t * 5 + i * 2 + 2.2); c.stroke(); }
          }
          for (const s of list) { const p = place(s, t), q = place(s, t + 0.02); if (p.p > 0 && p.p < 1) put(c, "arrow", p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), w.r * 1.25 * (1 - p.p * 0.6), s.color); }
        } };
    },
    // Wires run out, a spark travels along each one and its lamp switches on.
    spark(w, o) {
      if (o.fixed && w.W < 760) o = { ...o, x: 0, y: w.ground - 190 * w.u }; // on phones the wires come from the side, below the text
      const n = w.W < 760 ? 4 : 6, h = 130 * w.u;
      const lamps = Array.from({ length: n }, (_, i) => ({ x: w.W * ((i + 0.5) / n) })).sort((a, b) => Math.abs(a.x - o.x) - Math.abs(b.x - o.x));
      lamps.forEach((l, i) => { l.on = 1.1 + i * 0.45; l.lit = false; });
      const wire = (l, p) => { const top = w.ground - h, my = Math.max(o.y, top) + 50 * w.u, q = 1 - p; return { x: q * q * o.x + 2 * q * p * lerp(o.x, l.x, 0.5) + p * p * l.x, y: q * q * o.y + 2 * q * p * my + p * p * top }; };
      return { length: 7.4,
        step(t) { for (const l of lamps) if (!l.lit && t > l.on) { l.lit = true; for (let i = 0; i < 12; i++) w.spark(l.x, w.ground - h, "#ffe06a", 220); } },
        draw(c, t) {
          c.save(); c.globalAlpha = 1 - part(t, 6.6, 7.4);
          lamps.forEach((l, i) => {
            const up = back(part(t, i * 0.08, 0.5 + i * 0.08)), run = part(t, 0.2, 0.9 + i * 0.1), top = w.ground - h * up;
            c.fillStyle = "#33415c"; c.fillRect(l.x - 3 * w.u, top, 6 * w.u, h * up);
            c.strokeStyle = "#e8a33a"; c.lineWidth = 3; c.beginPath(); c.moveTo(o.x, o.y);
            for (let k = 1; k <= 20; k++) { const p = wire(l, (k / 20) * run); c.lineTo(p.x, p.y); } c.stroke();
            const go = part(t, l.on - 0.5, l.on);
            if (go > 0 && go < 1) { const p = wire(l, go); c.fillStyle = "#fff"; c.beginPath(); c.arc(p.x, p.y, 7 * w.u, 0, TAU); c.fill(); w.spark(p.x, p.y, "#ffe06a", 90); }
            if (t > l.on) {
              const on = t - l.on < 0.35 && Math.sin(t * 70) > 0 ? 0.3 : 1, glow = c.createRadialGradient(l.x, top, 0, l.x, top, 95 * w.u);
              glow.addColorStop(0, "rgba(255,214,90," + 0.75 * on + ")"); glow.addColorStop(1, "rgba(255,214,90,0)"); c.fillStyle = glow; c.beginPath(); c.arc(l.x, top, 95 * w.u, 0, TAU); c.fill();
              put(c, "bulb", l.x, top - 6 * w.u, 0, 17 * w.u);
            } else { c.fillStyle = "#7d86a8"; c.beginPath(); c.arc(l.x, top - 6 * w.u, 13 * w.u * up, 0, TAU); c.fill(); }
          });
          c.restore();
        } };
    },
    // Blocks drop into two rows, the rows clear, and flowers grow there.
    bloom(w, o) {
      const r = 19 * w.u, cols = 9, left = clamp(o.x - r * cols, 8, Math.max(8, w.W - r * 2 * cols - 8));
      const cells = Array.from({ length: cols * 2 }, (_, i) => ({ x: left + r + (i % cols) * r * 2, row: i < cols ? 0 : 1, delay: i * 0.11, color: BLOCKS[Math.floor(i / 2) % 5], spin: rand(-6, 6) }));
      const flowers = Array.from({ length: 11 }, (_, i) => ({ x: left + r * 0.5 + i * ((r * 2 * cols - r) / 10), h: rand(55, 120) * w.u, color: pick(["#f053a4", "#ffffff", "#b06cf0", "#ff8f3a"]), delay: 3.1 + i * 0.06 }));
      let cleared = false;
      return { length: 8,
        step(t) {
          if (!cleared && t > 2.9) { cleared = true; for (const cell of cells) for (let i = 0; i < 4; i++) w.spark(cell.x, w.ground - r - cell.row * r * 2, cell.color, 260); }
          if (t > 4 && t < 7 && Math.random() < 0.12) { const f = pick(flowers); w.spark(f.x, w.ground - f.h, f.color, 50); }
        },
        draw(c, t) {
          if (t < 2.9) for (const cell of cells) {
            const p = part(t, cell.delay, cell.delay + 0.7), ty = w.ground - r - cell.row * r * 2; if (p <= 0) continue;
            put(c, "block", lerp(o.x, cell.x, p), lerp(o.y, ty, p) - Math.sin(p * Math.PI) * 110 * w.u, (1 - p) * cell.spin, r * lerp(0.6, 1, p), cell.color);
          }
          const flash = part(t, 2.6, 2.75) - part(t, 2.9, 3.15);
          if (flash > 0) { c.fillStyle = "rgba(255,255,255," + flash + ")"; c.fillRect(left, w.ground - r * 4, r * 2 * cols, r * 4); }
          const fade = 1 - part(t, 7.2, 8);
          for (const f of flowers) {
            const g = back(part(t, f.delay, f.delay + 0.8)); if (t < f.delay) continue;
            const sway = Math.sin(t * 2.2 + f.x) * 8 * w.u, y = w.ground - f.h * g;
            c.save(); c.globalAlpha = fade; c.strokeStyle = "#3d9a30"; c.lineWidth = 5 * w.u; c.beginPath(); c.moveTo(f.x, w.ground); c.quadraticCurveTo(f.x, w.ground - f.h * 0.5 * g, f.x + sway, y); c.stroke();
            put(c, "flower", f.x + sway, y, sway * 0.03, 20 * w.u * Math.max(0, g), f.color); c.restore();
          }
        } };
    },
    // Balls pour out, bounce, and two different primaries mix into a new colour.
    mix(w, o) {
      let sent = 0;
      return { length: 4.5, step(t) { while (sent < 26 && t > sent * 0.09) { sent++; w.body("ball", o.x, o.y, rand(-380, 380), rand(-620, -260), pick(PRIMARY)); } }, draw() {} };
    },
    // The drop swings from grip to grip on its vine.
    drop(w, o) {
      const dir = o.x > w.W / 2 ? -1 : 1, gap = o.fixed ? clamp(w.W * 0.13, 84, 140) : clamp(w.W * 0.17, 90, 210), L = gap * 0.85, lean = Math.asin(0.5 / 0.85), hop = 0.95;
      const y0 = o.fixed ? w.ground - L - 45 * w.u : w.ground * 0.4; // below the text
      const count = Math.ceil((dir > 0 ? w.W - o.x : o.x) / gap) + 1;
      const place = (t) => {
        const s = (t - 0.7) / hop; if (s < 0) { const p = out(part(t, 0, 0.7)); return { x: lerp(o.x, o.x, p), y: lerp(o.y, y0 + L * Math.cos(lean), p), i: -1 }; }
        const i = Math.floor(s), a = -Math.cos((s - i) * Math.PI) * lean * dir; return { i, a, x: o.x + dir * gap * (i + 0.5) + Math.sin(a) * L, y: y0 + Math.cos(a) * L };
      };
      return { length: 0.7 + count * hop + 0.3,
        step(t) { const p = place(t); if (Math.random() < 0.35) w.spark(p.x, p.y + w.r, "#7cc8ff", 40); },
        draw(c, t) {
          const p = place(t), end = 1 - part(t, 0.4 + count * hop, 0.7 + count * hop);
          for (let i = 0; i < count; i++) { const g = back(part(t, i * 0.07, 0.4 + i * 0.07)) * end; if (g > 0) { c.fillStyle = "#e8553a"; c.beginPath(); c.arc(o.x + dir * gap * (i + 0.5), y0, 10 * w.u * g, 0, TAU); c.fill(); c.fillStyle = "#ffd36b"; c.beginPath(); c.arc(o.x + dir * gap * (i + 0.5), y0, 5 * w.u * g, 0, TAU); c.fill(); } }
          if (p.i >= 0) {
            const ax = o.x + dir * gap * (p.i + 0.5); c.strokeStyle = "#7fcf35"; c.lineWidth = 6 * w.u; c.lineCap = "round"; c.beginPath(); c.moveTo(ax, y0); c.lineTo(p.x, p.y - w.r); c.stroke();
            for (const k of [0.35, 0.65]) { c.save(); c.translate(lerp(ax, p.x, k), lerp(y0, p.y, k)); c.rotate(k * 3); c.fillStyle = "#a6e34f"; c.beginPath(); c.ellipse(9 * w.u, 0, 10 * w.u, 4.5 * w.u, 0, 0, TAU); c.fill(); c.restore(); }
          }
          put(c, "drop", p.x, p.y, p.i >= 0 ? -p.a * 0.8 : 0, w.r * 1.45);
        } };
    },
    // A truck pulls up, crates jump on, and it drives away.
    truck(w, o) {
      const u = w.u * 1.25, stop = clamp(o.x, 90 * u, w.W - 110 * u);
      const crates = Array.from({ length: 7 }, (_, i) => ({ dx: (-54 + (i % 4) * 27 + (i > 3 ? 13 : 0)) * u, dy: (-38 - (i > 3 ? 25 : 0)) * u, delay: 1.3 + i * 0.26, color: CRATES[i % 4], landed: false }));
      const truckX = (t) => t < 4 ? lerp(-130 * u, stop, out(part(t, 0, 1.3))) : lerp(stop, w.W + 160 * u, part(t, 4, 5.8) ** 2);
      return { length: 6,
        step(t) {
          for (const k of crates) if (!k.landed && t > k.delay + 0.6) { k.landed = true; for (let i = 0; i < 4; i++) w.spark(stop + k.dx, w.ground + k.dy + 12 * u, "#e9dcc0", 110); }
          if ((t < 1.3 || t > 4) && Math.random() < 0.5) w.puff(truckX(t) - 82 * u, w.ground - 14 * u, "#cfd3e4");
        },
        draw(c, t) {
          const x = truckX(t), shake = t > 1.3 ? Math.sin(t * 40) * 0.8 : 0;
          for (const k of crates) { const p = part(t, k.delay, k.delay + 0.6); if (p > 0) put(c, "crate", p < 1 ? lerp(o.x, stop + k.dx, p) : x + k.dx, lerp(o.y, w.ground + k.dy, p) - Math.sin(p * Math.PI) * 90 * u + shake, (1 - p) * 5, 12.5 * u, k.color); }
          c.save(); c.translate(x, w.ground + shake); draw.truck(c, u, x / (15 * u)); c.restore();
        } };
    }
  };
  // The loose piece each window throws into the street.
  const loose = { rangoli: ["arrow", ARROWS], arrow: ["arrow", ARROWS], spark: ["bulb", [""]], bloom: ["block", BLOCKS], mix: ["ball", PRIMARY], drop: ["drop", [""]], truck: ["crate", CRATES] };

  /* ---------- A world: one canvas with loose bodies, particles and running games ---------- */
  class World {
    constructor(host, foot) {
      this.host = host; this.foot = foot; this.canvas = host.querySelector("canvas"); this.c = this.canvas.getContext("2d");
      this.bodies = []; this.bits = []; this.acts = []; this.visible = false; this.pointer = null;
      this.size();
      new ResizeObserver(() => this.size()).observe(this.canvas);
      host.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") this.pointer = this.local(e); });
      host.addEventListener("pointerleave", () => { this.pointer = null; });
    }
    size() {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      this.W = this.canvas.clientWidth; this.H = this.canvas.clientHeight;
      this.canvas.width = Math.round(this.W * scale); this.canvas.height = Math.round(this.H * scale); this.c.setTransform(scale, 0, 0, scale, 0, 0);
      this.u = this.W < 760 ? 0.68 : 1; this.r = 17 * this.u; this.ground = this.H - this.foot;
    }
    local(e) { const b = this.canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
    centre(el) { const b = this.canvas.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, w: r.width, h: r.height }; }
    sky(o) {
      if (o.fixed) return { x: o.x, y: o.y, R: Math.min(o.w * 0.44, o.h / 2 + (this.W < 760 ? 30 : 95)) }; // stays clear of the text
      return this.W < 760 ? { x: this.W * 0.5, y: this.ground * 0.47, R: this.W * 0.2 } : { x: this.W * 0.76, y: this.ground * 0.3, R: Math.min(140, this.ground * 0.21) };
    }
    play(name, o) { if (this.acts.length < 8) this.acts.push({ t: 0, ...acts[name](this, o) }); }
    body(kind, x, y, vx, vy, color) {
      if (this.bodies.length > 48) this.bodies.shift();
      this.bodies.push({ kind, x, y, vx, vy, color, r: this.r * rand(0.85, 1.1), a: rand(0, TAU), spin: vx / 60, life: rand(9, 12), age: 0 });
    }
    spark(x, y, color, speed) { const a = rand(0, TAU), v = rand(0.2, 1) * speed; this.bit(x, y, Math.cos(a) * v, Math.sin(a) * v, 220, rand(0.4, 0.9), rand(2, 4.5), color, 0); }
    puff(x, y, color) { this.bit(x, y, rand(-20, 6), rand(-34, -16), -6, rand(1.2, 2.2), rand(4, 8), color, 9); }
    bit(x, y, vx, vy, g, life, r, color, grow) { if (this.bits.length < 420) this.bits.push({ x, y, vx, vy, g, life, max: life, r, color, grow }); }
    kick(p, power) {
      for (const b of this.bodies) { const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < 150) { b.vx += (dx / d) * power; b.vy -= power * 1.2; } }
      for (let i = 0; i < 14; i++) this.spark(p.x, p.y, pick(ARROWS), 260);
    }
    step(dt) {
      for (const a of this.acts) { a.t += dt; a.step(a.t, dt); }
      this.acts = this.acts.filter((a) => a.t < a.length);
      const list = this.bodies;
      for (const b of list) {
        b.age += dt; b.vy += 1300 * dt;
        if (this.pointer) { const dx = b.x - this.pointer.x, dy = b.y - this.pointer.y, d = Math.hypot(dx, dy) || 1; if (d < 85) { b.vx += (dx / d) * 2600 * dt; b.vy += (dy / d) * 3400 * dt; } }
        b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt;
        if (b.y > this.ground - b.r) { b.y = this.ground - b.r; b.vy = b.vy > 90 ? -b.vy * 0.58 : 0; b.vx *= 0.985; b.spin = b.vx / b.r; }
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.7; } else if (b.x > this.W - b.r) { b.x = this.W - b.r; b.vx = -Math.abs(b.vx) * 0.7; }
      }
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d = Math.hypot(dx, dy) || 1; if (d >= min || a.gone || b.gone) continue;
        const nx = dx / d, ny = dy / d, push = (min - d) / 2; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        const hit = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (hit > 0) { a.vx -= hit * nx * 0.85; a.vy -= hit * ny * 0.85; b.vx += hit * nx * 0.85; b.vy += hit * ny * 0.85; }
        const blend = a.kind === "ball" && b.kind === "ball" && a.age > 0.5 && b.age > 0.5 && MIXED[[a.color, b.color].sort().join("")];
        if (blend) { a.color = blend; a.r = Math.min(a.r * 1.25, 30 * this.u); a.vy = -320; a.life = a.age + 5; b.gone = true; for (let k = 0; k < 10; k++) this.spark(b.x, b.y, blend, 200); }
      }
      this.bodies = list.filter((b) => !b.gone && b.age < b.life);
      for (const p of this.bits) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.grow * dt; }
      this.bits = this.bits.filter((p) => p.life > 0);
    }
    paint() {
      const c = this.c; c.clearRect(0, 0, this.W, this.H);
      if (this.scenery) this.scenery(c);
      for (const a of this.acts) a.draw(c, a.t);
      for (const b of this.bodies) put(c, b.kind, b.x, b.y, b.a, b.r, b.color, Math.min(1, (b.life - b.age) * 2));
      for (const p of this.bits) { c.globalAlpha = (p.life / p.max) * (p.grow ? 0.4 : 1); c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); }
      c.globalAlpha = 1;
    }
    clear() { this.bodies = []; this.bits = []; this.acts = []; this.c.clearRect(0, 0, this.W, this.H); }
  }

  /* ---------- The street itself: cat, smoke, clouds, shooting stars ---------- */
  const street = new World(hero, 0);
  const houses = Array.from(hero.querySelectorAll(".house"));
  const roofShape = [(p) => 1 - Math.abs(p - 0.5) * 2, () => 0.4, () => 0.5, (p) => 1 - Math.abs(p - 0.5) * 2, (p) => 0.45 + p * 0.55, () => 0.4, (p) => 1 - Math.abs(p - 0.5) * 2];
  const cat = { x: -40, y: 0, vy: 0, rest: 0 };
  let clockTime = 0, throwIn = 1.6, starIn = 2.5, smokeIn = 0, star = null, roofs = [];
  function measure() {
    const b = street.canvas.getBoundingClientRect(), rise = street.W < 760 ? 22 : 34, count = street.W < 760 ? 4 : 7;
    street.ground = Math.min(street.H, bar.getBoundingClientRect().top - b.top);
    roofs = houses.slice(0, count).map((h, i) => { const r = h.getBoundingClientRect(); return { l: r.left - b.left, w: r.width, top: r.top - b.top, rise, shape: roofShape[i] }; });
  }
  function drawCat(c) {
    const s = (street.W < 760 ? 0.62 : 0.9), t = clockTime, walk = cat.rest > 0 ? 0 : 1;
    c.save(); c.translate(cat.x, cat.y); c.scale(s, s); c.fillStyle = "#0a0c22"; c.strokeStyle = "#0a0c22"; c.lineCap = "round"; c.lineWidth = 5;
    for (const [x, k] of [[-14, 0], [-8, 2], [10, 1], [16, 3]]) { c.beginPath(); c.moveTo(x, -14); c.lineTo(x + Math.sin(t * 11 + k * 1.6) * 7 * walk, 0); c.stroke(); }
    c.beginPath(); c.ellipse(0, -20, 23, 10, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-20, -22); c.quadraticCurveTo(-38, -26, -34 + Math.sin(t * 3) * 6, -50); c.stroke();
    c.beginPath(); c.arc(24, -32, 10, 0, TAU); c.fill(); c.beginPath(); c.moveTo(15, -36); c.lineTo(17, -50); c.lineTo(24, -41); c.lineTo(31, -50); c.lineTo(33, -36); c.fill();
    c.fillStyle = "#ffd36b"; if (Math.sin(t * 1.3) > -0.95) { c.beginPath(); c.arc(27, -33, 2.2, 0, TAU); c.arc(20, -33, 2.2, 0, TAU); c.fill(); } c.restore();
  }
  street.scenery = (c) => {
    c.fillStyle = "rgba(190,196,240,.10)";
    for (let i = 0; i < 3; i++) { const x = ((clockTime * (9 + i * 5) + i * street.W * 0.45) % (street.W + 320)) - 160, y = street.ground * (0.1 + i * 0.09); c.beginPath(); for (const [dx, dy, r] of [[-60, 6, 26], [-20, -8, 38], [28, -2, 32], [66, 8, 22]]) { c.moveTo(x + dx + r * street.u, y + dy); c.arc(x + dx, y + dy, r * street.u, 0, TAU); } c.fill(); }
    if (star) { const g = c.createLinearGradient(star.x, star.y, star.x - 130, star.y - 52); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.strokeStyle = g; c.lineWidth = 3; c.beginPath(); c.moveTo(star.x, star.y); c.lineTo(star.x - 130, star.y - 52); c.stroke(); }
    if (roofs.length) drawCat(c);
  };
  function throwPiece(win, wild) {
    const [kind, colors] = loose[win.dataset.game], o = street.centre(win.querySelector(".glass"));
    street.body(kind, o.x, o.y, rand(-260, 260) * (wild ? 1.6 : 1), rand(-560, -340), pick(colors));
  }
  function liveStreet(dt) {
    clockTime += dt; measure();
    const under = roofs.find((r) => cat.x >= r.l && cat.x < r.l + r.w), edge = roofs[0];
    const y = under ? under.top - under.rise * under.shape((cat.x - under.l) / under.w) : edge.top;
    if (cat.x < 0) cat.y = y; else cat.y += (y - cat.y) * Math.min(1, dt * 10);
    if (cat.rest > 0) cat.rest -= dt; else { cat.x += 62 * street.u * dt; if (Math.random() < dt * 0.18) cat.rest = rand(1, 2.2); }
    if (cat.x > street.W + 60) cat.x = -60;
    smokeIn -= dt;
    if (smokeIn < 0) { smokeIn = 0.16; for (const [i, p] of [[2, 0.21], [5, 0.73]]) if (roofs[i]) street.puff(roofs[i].l + roofs[i].w * p, roofs[i].top - roofs[i].rise, "#aab0dc"); }
    starIn -= dt; if (starIn < 0 && !hero.classList.contains("dawn")) { starIn = rand(3, 6); star = { x: rand(0.2, 0.8) * street.W, y: 10 }; }
    if (star) { star.x += 760 * dt; star.y += 300 * dt; if (star.y > street.ground * 0.34) star = null; }
    throwIn -= dt;
    if (throwIn < 0) { // a window rattles and something hops out
      throwIn = rand(0.8, 1.5); const win = pick(windows); win.classList.remove("knock"); void win.offsetWidth; win.classList.add("knock"); throwPiece(win, false);
    }
  }

  /* ---------- Game sections: the same games, coming out from behind the banner ---------- */
  const feet = { spark: 44, drop: 40, truck: 18 };
  const scenes = Array.from(document.querySelectorAll(".game")).map((el) => { const w = new World(el, feet[el.id] || 0); w.name = el.id; w.img = el.querySelector("img"); w.wait = 0.35; return w; });
  const worlds = [street, ...scenes];
  const watcher = new IntersectionObserver((entries) => { for (const e of entries) { const w = worlds.find((x) => x.host === e.target); w.visible = e.isIntersecting; if (!w.visible) w.pointer = null; } }, { threshold: 0.12 });
  worlds.forEach((w) => watcher.observe(w.host));
  function liveScene(w, dt) {
    const overlap = w.name === "arrow" ? 2.6 : 0; // its last arrows are hidden behind the icon, so the next round starts early
    if (w.acts.some((a) => a.length - a.t > overlap)) return; w.wait -= dt; if (w.wait < 0) { w.wait = 0.4; w.play(w.name, { ...w.centre(w.img), fixed: true }); } }
  scenes.forEach((w) => w.host.addEventListener("pointerdown", (e) => {
    if (still() || e.target.closest("a, button")) return;
    const p = w.local(e), [kind, colors] = loose[w.name]; w.kick(p, 380);
    for (let i = 0; i < 5; i++) w.body(kind, p.x, p.y, rand(-320, 320), rand(-620, -260), pick(colors));
  }));
  hero.addEventListener("pointerdown", (e) => { if (!still() && !e.target.closest("a, button")) street.kick(street.local(e), 420); });
  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || still()) return;
    hero.style.setProperty("--mx", (e.clientX / innerWidth - 0.5) * 2); hero.style.setProperty("--my", (e.clientY / innerHeight - 0.5) * 2);
  });

  let last = 0, frame = 0;
  function tick(now) {
    frame = requestAnimationFrame(tick); // asked for first, so an error in one frame cannot stop the street
    const dt = clamp((now - last) / 1000, 0, 0.04); last = now;
    for (const w of worlds) if (w.visible) { if (w === street) liveStreet(dt); else liveScene(w, dt); w.step(dt); w.paint(); }
  }
  const motion = document.getElementById("motion");
  function setMotion(on) {
    root.classList.toggle("still", !on); motion.textContent = on ? "Pause motion" : "Play motion";
    cancelAnimationFrame(frame);
    if (on) { last = performance.now(); frame = requestAnimationFrame(tick); } else worlds.forEach((w) => w.clear());
  }
  motion.hidden = false;
  motion.addEventListener("click", () => setMotion(still()));
  setMotion(!still());

  /* ---------- Lighting the windows ---------- */
  const message = document.getElementById("message"), count = document.getElementById("count"), clock = document.getElementById("clock");
  const visit = document.getElementById("visit"), again = document.getElementById("again"), start = message.textContent;
  function update() {
    const lit = hero.querySelectorAll(".window.lit").length, minutes = 180 + lit * 30; // 3:00, plus half an hour for every window
    clock.textContent = Math.floor(minutes / 60) + ":" + String(minutes % 60).padStart(2, "0") + " AM";
    count.textContent = lit + " of " + windows.length + " windows lit";
    hero.style.setProperty("--lit", lit); hero.classList.toggle("dawn", lit === windows.length); again.hidden = lit !== windows.length;
    return lit;
  }
  function release(win) { if (!still()) { measure(); street.play(win.dataset.game, street.centre(win.querySelector(".glass"))); for (let i = 0; i < 4; i++) throwPiece(win, true); } }
  windows.forEach((win) => win.addEventListener("click", () => {
    const before = hero.classList.contains("dawn");
    win.classList.remove("lit", "knock"); void win.offsetWidth; win.classList.add("lit"); // restarts the window's own animation
    const done = update() === windows.length;
    message.textContent = done && !before ? "Good morning! The whole street is awake." : win.dataset.name + ": " + win.dataset.tag;
    visit.href = "#" + win.dataset.game; visit.textContent = "See " + win.dataset.name; visit.hidden = false;
    release(win);
    if (done && !before) windows.forEach((other, i) => { if (other !== win) setTimeout(() => { if (hero.classList.contains("dawn")) release(other); }, 900 + i * 450); });
  }));
  again.addEventListener("click", () => {
    windows.forEach((win) => win.classList.remove("lit")); street.clear(); update(); message.textContent = start; visit.hidden = true; windows[0].focus();
  });
})();

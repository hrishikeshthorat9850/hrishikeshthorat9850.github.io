// Every sound is made here with Web Audio, so there is nothing to download. Silent until the visitor turns it on.
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
export function makeSounds() {
  let ac, out, noise, on = false; const last = {};
  function tone(from, { at = 0, len = 0.2, to = from, type = "sine", vol = 0.2 } = {}) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * level, t + Math.min(0.02, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  function air(from, to, { at = 0, len = 0.5, vol = 0.2, q = 1, type = "bandpass" } = {}) { // filtered noise: wind, water, paint
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * level, t + len * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + 0.02);
  }
  let level = 1;
  const pluck = { arrow: 0, rangoli: 2, spark: 4, bloom: 1, mix: 3, drop: 5, truck: 0 };
  const cues = {
    tick: () => tone(1900, { len: 0.035, to: 1300, type: "triangle", vol: 0.05 }), tock: () => tone(1400, { len: 0.035, to: 950, type: "triangle", vol: 0.05 }),
    cricket: () => { for (let i = 0; i < 4; i++) tone(4300, { at: i * 0.055, len: 0.035, vol: 0.016 }); },
    three: () => { [392, 523, 659].forEach((f, i) => { tone(f, { at: 0.35 + i * 0.32, len: 1.5, vol: 0.2 }); tone(f * 2.01, { at: 0.35 + i * 0.32, len: 0.8, vol: 0.05 }); }); air(300, 1400, { len: 0.7, vol: 0.1 }); },
    fly: () => air(200, 900, { len: 1.6, vol: 0.12 }),
    tap: (id) => { const f = SCALE[pluck[id] ?? 0] / 2; if (id === "mix" || id === "drop") tone(f * 0.8, { len: 0.16, to: f * 2, vol: 0.2 }); else if (id === "spark") { tone(f, { len: 0.08, type: "square", vol: 0.05 }); tone(f * 2, { at: 0.05, len: 0.2, vol: 0.1 }); } else if (id === "truck" || id === "bloom") { tone(190, { len: 0.12, to: 90, type: "triangle", vol: 0.35 }); tone(f, { len: 0.12, vol: 0.08 }); } else { tone(f, { len: 0.22, type: "triangle", vol: 0.2 }); air(900, 2600, { len: 0.2, vol: 0.07 }); } },
    land: (id) => tone(SCALE[Math.floor(Math.random() * 5)] * (id === "truck" ? 0.5 : 1), { len: 0.28, vol: 0.11 }),
    no: () => { tone(170, { len: 0.1, to: 130, type: "triangle", vol: 0.3 }); tone(140, { at: 0.11, len: 0.14, to: 100, type: "triangle", vol: 0.3 }); },
    win: () => [0, 2, 3, 5, 7].forEach((n, i) => { tone(SCALE[n], { at: i * 0.09, len: 0.7, vol: 0.17, type: "triangle" }); tone(SCALE[n] * 2, { at: i * 0.09 + 0.02, len: 0.4, vol: 0.05 }); }),
    bump: (kind) => (kind === "ball" || kind === "drop" ? tone(300, { len: 0.07, to: 520, vol: 0.07 }) : kind === "bulb" ? tone(2100, { len: 0.09, vol: 0.03 }) : tone(230, { len: 0.06, to: 130, type: "triangle", vol: 0.09 }))
  };
  const cuts = {
    arrow: () => { for (let i = 0; i < 5; i++) air(500 + i * 90, 3000 + i * 200, { at: i * 0.11, len: 0.55, vol: 0.2, q: 2 }); },
    rangoli: () => { SCALE.forEach((f, i) => tone(f, { at: i * 0.07, len: 0.9, vol: 0.1 })); air(400, 4000, { at: 0.45, len: 0.9, vol: 0.12 }); },
    spark: () => { for (let i = 0; i < 9; i++) { tone(90 + Math.random() * 70, { at: i * 0.045, len: 0.04, type: "sawtooth", vol: 0.12 }); air(5000, 2500, { at: i * 0.045, len: 0.03, vol: 0.14, q: 3 }); } tone(660, { at: 0.45, len: 0.8, to: 1320, vol: 0.13 }); air(500, 2500, { at: 0.4, len: 0.8, vol: 0.12 }); },
    bloom: () => { for (let i = 0; i < 9; i++) tone(210 - i * 6, { at: 0.08 + i * 0.05, len: 0.09, to: 90, type: "triangle", vol: 0.24 }); SCALE.slice(0, 7).forEach((f, i) => tone(f, { at: 0.62 + i * 0.055, len: 0.22, to: f * 1.4, vol: 0.09 })); },
    mix: () => { for (let i = 0; i < 9; i++) { const at = 0.2 + i * 0.075, f = 180 + Math.random() * 260; tone(f, { at, len: 0.14, to: f * 2.4, vol: 0.18 }); air(900, 300, { at, len: 0.12, vol: 0.14 }); } },
    drop: () => { air(250, 1100, { len: 1.4, vol: 0.42, type: "lowpass" }); for (let i = 0; i < 6; i++) tone(420 + Math.random() * 300, { at: 0.15 + i * 0.17, len: 0.12, to: 1100, vol: 0.08 }); },
    truck: () => { tone(58, { len: 1.35, to: 96, type: "sawtooth", vol: 0.16 }); tone(87, { len: 1.35, to: 140, type: "square", vol: 0.05 }); for (const at of [0.25, 0.47]) { tone(440, { at, len: 0.16, type: "square", vol: 0.06 }); tone(554, { at, len: 0.16, type: "square", vol: 0.05 }); } }
  };
  const run = (name, make, loud, gap) => { if (!on || ac.state !== "running" || ac.currentTime - (last[name] ?? -9) < gap) return; last[name] = ac.currentTime; level = loud; make(); };
  return {
    get on() { return on; },
    async toggle() {
      on = !on;
      if (on && !ac) {
        ac = new AudioContext(); const master = ac.createGain(), limit = ac.createDynamicsCompressor(); master.gain.value = 0.7; out = master; master.connect(limit).connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        document.addEventListener("visibilitychange", () => { if (document.hidden) ac.suspend(); else if (on) ac.resume(); });
      }
      if (on) { await ac.resume(); run("land", () => cues.land(""), 1, 0); } else await ac.suspend();
      return on;
    },
    cue(name, id, loud = 1) { run(name, () => cues[name](id), loud, name === "bump" ? 0.07 : name === "land" ? 0.09 : 0.02); },
    movie(name) { run("movie", cuts[name], 1, 0.2); }
  };
}

// Runs the page: scroll moves the camera, a short movie carries you between worlds, taps reach the 3D pieces.
import { T, clamp, ease, lerp, prog } from "./kit.js";
import { makeCity } from "./city.js";
import { demos, makers } from "./worlds.js";
import { LENGTH } from "./movies.js";
import { loose, makePieces, pick, rand } from "./pieces.js";
import { makeSounds } from "./sounds.js";
const $ = (id) => document.getElementById(id);
const canvas = $("view"), street = $("street"), morning = $("morning"), calm = matchMedia("(prefers-reduced-motion: reduce)");
const sections = Array.from(document.querySelectorAll(".world")), names = sections.map((s) => s.id);
let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); } catch { document.documentElement.classList.add("flat"); }
if (renderer) start();

function start() {
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const FOV = 32, screen = new T.WebGLRenderTarget(1280, 720, { type: T.HalfFloatType, samples: 2 });
  const city = makeCity(screen.texture), camera = new T.PerspectiveCamera(FOV, 1, 0.1, 100), monitor = new T.PerspectiveCamera(FOV, 16 / 9, 0.1, 100);
  const worlds = {}, solved = new Set(), sway = { x: 0, y: 0 }, aim = { x: 0, y: 0 }, ray = new T.Raycaster(), point = new T.Vector2();
  let W = 1, H = 1, quality = Math.min(devicePixelRatio || 1, 2), smooth = 0, last = 0, clock = 0, frames = 0, slow = 0, current = "", odd = false;

  // Loose 3D pieces in front of the scene, and the picture of the old scene that a movie cuts open
  const fx = makePieces(), sounds = makeSounds(), later = []; let old = null;
  fx.bump = (speed, kind) => sounds.cue("bump", kind, Math.min(1, speed / 700));
  let paused = calm.matches, view = "", movie = null, rest = 0, nextPiece = 1.2, beat = 0;
  const toss = (kind, p, power = 1) => { const [shape, colors] = loose[kind]; fx.body(shape, p.x, p.y, rand(-280, 280) * power, rand(-600, -340) * power, pick(colors)); };
  const pixel = (v) => ({ x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H }), small = () => W / H <= 1.05;
  // On a phone the board lives between the buttons and the title. Notes change length, so remember the highest title.
  const HEAD = 66, tops = {}, room = (id) => { const at = $(id).querySelector("h2").offsetTop; tops[id] = Math.min(tops[id] ?? at, at); return { top: HEAD, bottom: Math.max(HEAD + 90, tops[id] - 14) }; };
  const board = () => { if (!small()) return { x: W * 0.71, y: H / 2 }; const r = worlds[view] ? room(view) : { top: 0, bottom: H * 0.67 }; return { x: W / 2, y: (r.top + r.bottom) / 2 }; };
  const floor = () => { // where loose pieces land: on top of the words
    if (!small()) return H;
    const words = [...document.querySelectorAll(worlds[view] ? "#" + view + " h2" : ".stick > :first-child")].map((e) => e.getBoundingClientRect().top - 8);
    return Math.min(H, ...words.filter((y) => y > H * 0.3));
  };
  function act(id, corner) { // a game's full number; in the corner it stays clear of the puzzle
    const p = board(), at = corner ? { x: W * 0.17, y: H * 0.99, R: H * 0.24 } : { ...p, R: Math.min(W, H) * 0.26 }; fx.play(id, { ...p, at });
  }
  function celebrate(id) { if (paused) return; act(id, false); for (let i = 0; i < 9; i++) later.push([i * 0.08, () => toss(id, board(), 1.3)]); }
  function arrive(id) { // called when a new scene is on screen
    fx.clear(); later.length = 0; nextPiece = 0.8; if (paused) return;
    if (id === "end") [...solved].forEach((name, i) => later.push([0.4 + i * 0.7, () => { const p = pixel(city.exit()); fx.play(name, { ...p, at: { x: W * (0.15 + 0.7 * Math.random()), y: H * 0.25, R: Math.min(W, H) * 0.15 } }); }]));
    else if (id !== "city" && !small() && H > 500) later.push([0.5, () => act(id, true)]);
  }
  function play(dt) { // one frame of the loose pieces
    if (paused) return;
    later.forEach((l) => { l[0] -= dt; }); later.filter((l) => l[0] <= 0).forEach((l) => { later.splice(later.indexOf(l), 1); l[1](); });
    fx.ground = floor();
    nextPiece -= dt;
    if (nextPiece < 0 && !movie) {
      if (view === "city" || view === "end") { nextPiece = rand(0.5, 1.1); if (smooth < 10 || view === "end") toss(pick(names), pixel(city.exit())); }
      else { nextPiece = worlds[view].demo ? rand(2.4, 4) : rand(1.6, 2.8); const open = worlds[view].targets.filter((t) => t.on); toss(view, open.length ? pixel(pick(open).object.getWorldPosition(new T.Vector3()).project(camera)) : board()); }
    }
    fx.step(dt);
    if (view === "city" && Math.floor(clock) !== beat) { beat = Math.floor(clock); if (!city.turned) sounds.cue(beat % 2 ? "tick" : "tock"); else if (beat % 3 === 0 && smooth < 10) sounds.cue("cricket"); }
  }

  const trash = []; // worlds that were replaced; freed after the next frame, so their shaders are reused
  function build(id, demo = false) { // also used by "Start again"
    const section = $(id), note = section.querySelector(".note"), moves = section.querySelector(".moves"); note.textContent = note.dataset.start ??= note.textContent;
    const world = makers[id]({ say: (text) => { if (worlds[id] === world && !demo) note.textContent = text; }, win: () => { if (demo) return; solved.add(id); section.classList.add("done"); $("lit").textContent = solved.size; celebrate(id); }, cue: (name) => { if (worlds[id] === world && (view === id || !demo)) sounds.cue(name, id, demo ? 0.3 : 1); } });
    world.sun.castShadow = quality > 0.9; if (worlds[id]) trash.push(worlds[id]); worlds[id] = world; world.demo = demo ? { step: 0, wait: demos[id][0][0] } : null; section.classList.toggle("demo", demo); moves.replaceChildren();
    const buttons = world.targets.map((t) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t.label; b.addEventListener("click", () => use(id, t)); moves.append(b); return [b, t]; });
    world.sync = () => buttons.forEach(([b, t]) => { if (b.textContent !== t.label) b.textContent = t.label; const off = !t.on && document.activeElement !== b; if (b.hidden !== off) b.hidden = off; });
    return world;
  }
  const get = (id) => worlds[id] ?? build(id, !calm.matches);
  // A visitor's move. During the demo it starts a fresh puzzle first, then makes the same move there.
  function use(id, target) {
    const world = worlds[id]; if (!world.demo) { if (target?.on) { sounds.cue("tap", id); target.action(); } return; }
    const index = world.targets.indexOf(target), fresh = build(id); if (fresh.targets[index]?.on) { sounds.cue("tap", id); fresh.targets[index].action(); }
  }
  function advance(id, dt) { // moves a world on, including the page's own demo round
    const world = get(id), demo = world.demo; world.quiet = paused; world.update(dt); if (!demo || paused) return world;
    demo.wait -= dt; if (demo.wait > 0) return world;
    if (demo.step >= demos[id].length) return build(id, true);
    const label = demos[id][demo.step++][1]; world.targets.find((t) => t.on && t.label.startsWith(label))?.action(); demo.wait = demos[id][demo.step]?.[0] ?? 3.6; return world;
  }
  function empty() { for (const w of trash.splice(0)) { w.scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose(); } }); w.sun.dispose(); w.scene.background?.dispose?.(); } }

  function resize() {
    W = innerWidth; H = canvas.clientHeight; renderer.setPixelRatio(quality); renderer.setSize(W, H, false); fx.resize(W, H); fx.shadows(quality > 0.9); for (const id in tops) delete tops[id];
  }
  new ResizeObserver(resize).observe(canvas); resize(); document.fonts.ready.then(resize);

  function frame3D(world, cam, aspect, shift, free) { // fit the board into the free part of the page; shift 0 = dead centre, as on the monitor
    const wide = aspect > 1.05, roomW = wide ? lerp(0.9, 0.54, shift) : 0.94, lying = wide && H < 500, roomH = wide ? lerp(0.82, lying ? 0.74 : 0.82, shift) : lerp(0.86, free ? (free.bottom - free.top) / H : 0.45, shift), half = Math.tan((FOV * Math.PI) / 360), low = free ? world.below * shift : 0; // ground under the board that must stay off the title
    const far = Math.max((world.height + low) / 2 / half / roomH, world.width / 2 / half / aspect / roomW) + 1; cam.position.set(sway.x * 0.7 * shift, -sway.y * 0.4 * shift, far); cam.lookAt(0, 0, 0);
    return wide ? { x: -0.21 * shift, y: lying ? -0.08 * shift : 0 } : { x: 0, y: free ? (0.5 - (free.top + free.bottom) / 2 / H) * shift + low / 4 / half / far : 0 };
  }
  function drawWorld(id, shift) {
    const world = get(id), aspect = W / H, offset = frame3D(world, camera, aspect, shift, small() && room(id)); camera.aspect = aspect; camera.fov = FOV; camera.setViewOffset(W, H, offset.x * W, offset.y * H, W, H); renderer.render(world.scene, camera);
  }

  // Where are we? Everything follows from the scroll position.
  function where() {
    const y = scrollY, top = (el) => el.getBoundingClientRect().top + y, games = top(sections[0]), first = games - (small() ? H * 0.3 : 0); // on a phone the board has made room before the words arrive
    const stops = [[0, 0.4], [top($("asleep")), 6.4], [top($("almost")), 9.1], [first, 12]];
    if (y < first) { let i = 0; while (i < 2 && y > stops[i + 1][0]) i++; const [a, b] = [stops[i], stops[i + 1]]; return { city: lerp(a[1], b[1], prog(y, a[0], b[0])) }; }
    const edges = [...sections.slice(1), morning].map(top); let i = 0; while (i < edges.length && y + H / 2 > edges[i]) i++;
    return { id: names[i], end: i >= names.length, shift: i === 0 ? clamp((y - first) / (H * 0.3)) : 1 };
  }

  function tick(now) {
    requestAnimationFrame(tick); if (document.hidden) return;
    const raw = (now - last) / 1000, dt = clamp(raw, 0, 0.05); last = now; if (!paused) clock += dt;
    if (raw < 0.25 && ++frames > 20) { slow = lerp(slow, raw, 0.05); if (frames > 90 && slow > 0.026 && quality > 0.75) { quality = Math.max(0.75, quality * 0.75); frames = 0; slow = 0; if (quality <= 0.9) { city.moonlight.castShadow = false; Object.values(worlds).forEach((w) => { w.sun.castShadow = false; }); } resize(); } }
    sway.x = lerp(sway.x, paused ? 0 : aim.x, 0.06); sway.y = lerp(sway.y, paused ? 0 : aim.y, 0.06);
    odd = !odd; const at = where(), key = at.city !== undefined ? "city" : at.end ? "end" : at.id;
    const joined = (a, b) => (a === "city" && b === "arrow") || (a === "arrow" && b === "city"); // the monitor already links these two
    if (movie) { // plays by itself; it never waits for more scrolling
      movie.t += (clamp(raw, 0, 0.1) / LENGTH) * (view === key ? 1 : 1.8); if (movie.t >= 1) { movie = fx.movie = null; old.dispose(); old = null; document.body.classList.remove("cut"); }
    } else if (view !== key) {
      if (view && !paused && !calm.matches && !joined(view, key)) {
        const order = ["city", ...names, "end"]; paint(at, 0); old = new T.FramebufferTexture(canvas.width, canvas.height); renderer.copyFramebufferToTexture(old); fx.hold(old); // an exact copy of the last frame
        movie = fx.movie = { t: 0, name: makers[view] ? view : makers[key] ? key : "arrow", back: order.indexOf(key) < order.indexOf(view) }; document.body.classList.add("cut"); sounds.movie(movie.name);
      }
      view = key; rest = 0; arrive(view);
    }
    current = view === "city" || view === "end" || movie ? "" : view; play(dt); paint(at, dt); fx.render(renderer); if (trash.length) empty();
    rest += dt; const next = names[names.indexOf(view) + 1]; if (rest > 1.2 && next && !worlds[next] && !movie) renderer.compile(get(next).scene, camera); // ready before the visitor gets there
  }

  let held = 0;
  function paint(at, dt) {
    if (view === "city") {
      const spot = at.city ?? 12;
      $("almost").firstElementChild.style.opacity = 1 - prog(spot, 9.5, 10.2); sections[0].firstElementChild.style.opacity = small() ? 0 : prog(spot, 11.1, 11.9);
      smooth = calm.matches ? (spot < 4 ? 0.4 : spot < 8 ? 6.4 : 9) : lerp(smooth, spot, 1 - Math.exp(-dt * 7));
      if (smooth > 2.4 && !city.turned) turn();
      if (smooth > 11.93) { advance("arrow", dt); drawWorld("arrow", 0); return; }
      held += dt; if (smooth > 7.5 && (smooth > 11 || odd)) { const w = advance("arrow", held), k = Math.max(1, W / H / (16 / 9)); held = 0; frame3D(w, monitor, W / H, 0); monitor.fov = (2 * Math.atan(Math.tan((FOV * Math.PI) / 360) * k) * 180) / Math.PI; monitor.updateProjectionMatrix(); renderer.setRenderTarget(screen); renderer.render(w.scene, monitor); renderer.setRenderTarget(null); }
      city.setMorning(null); city.update(dt, clock, smooth, W / H, sway); renderer.render(city.scene, city.camera);
    } else if (view === "end") { city.setMorning(solved.size / names.length); city.update(dt, clock, 6.6, W / H, sway); renderer.render(city.scene, city.camera); }
    else { smooth = 12; sections[0].firstElementChild.style.opacity = small() && view === at.id ? clamp(at.shift * 2 - 1) : 1; advance(view, dt).sync(); drawWorld(view, view === at.id ? at.shift : 1); }
  }

  function turn() { if (!city.turned) sounds.cue("three"); if (!paused && !city.turned) for (let i = 0; i < 16; i++) later.push([i * 0.09, () => toss(pick(names), pixel(city.exit()), 1.25)]);
    city.turn(calm.matches); $("time").textContent = "3:00 AM"; $("turn").hidden = true; $("scroll").hidden = false; }
  $("turn").addEventListener("click", turn);
  sections.forEach((s) => s.querySelector(".moves").addEventListener("focusin", () => { if (worlds[s.id]?.demo) { build(s.id); s.querySelector(".moves button:not([hidden])")?.focus(); } }));
  sections.forEach((s) => s.querySelector(".again").addEventListener("click", () => { s.classList.remove("done"); build(s.id); }));
  function hit(e) {
    const b = canvas.getBoundingClientRect(); point.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    if (current && worlds[current]) { ray.setFromCamera(point, camera); return ray.intersectObjects(worlds[current].targets.filter((t) => t.on).map((t) => t.object), true)[0]?.object.target; }
    if (!current && scrollY < H * 0.5 && !city.turned) { ray.setFromCamera(point, city.camera); if (ray.intersectObject(city.clock, true).length) return { action: turn }; }
    return undefined;
  }
  canvas.addEventListener("click", (e) => {
    if (movie) return; const target = hit(e), p = { x: e.clientX, y: e.clientY }; if (current) use(current, target); else target?.action(); if (paused) return;
    fx.kick(p, 380); for (let i = 0; i < (target ? 1 : 5); i++) toss(worlds[view] ? view : pick(names), p); // a tap beside the puzzle throws a handful
  });
  const sound = $("sound"); sound.hidden = false;
  sound.addEventListener("click", async () => { const on = await sounds.toggle(); sound.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on"); sound.classList.toggle("off", !on); });
  const motion = $("motion"), label = () => { motion.setAttribute("aria-label", paused ? "Play effects" : "Pause effects"); motion.classList.toggle("off", paused); };
  motion.hidden = false; label(); motion.addEventListener("click", () => { paused = !paused; later.length = 0; fx.clear(); label(); });
  addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; fx.pointer = { x: e.clientX, y: e.clientY }; aim.x = (e.clientX / W - 0.5) * 2; aim.y = (e.clientY / H - 0.5) * 2; canvas.style.cursor = e.target === canvas && hit(e) ? "pointer" : ""; });
  if (new Date().getHours() === 3) $("hello").textContent = "It really is 3 AM where you are. We're up too.";
  smooth = where().city ?? 12; requestAnimationFrame(tick);
}

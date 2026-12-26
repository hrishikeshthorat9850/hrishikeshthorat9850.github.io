// The toy city from the 3AM film, live: turn the clock to 3:00, watch the lights go out, fly in through the lit window.
import { T, add, box, clamp, digit, ease, glow, gradient, hash, lerp, mat, prog } from "./kit.js";
const HX = 0, HY = 6.4, HW = 2.5, HH = 1.7, FZ = 1.8;      // the lit window
const SCREEN = [0.42, 6.42, 0.18], SW = 1.16, SH = (SW * 9) / 16; // the monitor
const PATH = [[0, [-4.4, 2.1, 20.5], [0.2, 1.1, 9]], [4, [-1.2, 2.4, 20.5], [0.2, 3.2, 8]], [7.2, [0, 9.6, 22], [0, 5.7, 0]], [9, [0, 7.6, 14.5], [0, 6.3, 0]]];

export function makeCity(screenTexture) {
  const still = []; // everything that never moves is merged into one mesh, so the whole city is a single draw
  const keep = (geometry, color, x = 0, y = 0, z = 0) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone(), c = new T.Color(color), n = g.attributes.position.count, tint = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) tint.set([c.r, c.g, c.b], i * 3); g.setAttribute("color", new T.BufferAttribute(tint, 3)); g.clearGroups(); still.push(g.translate(x, y, z));
  };
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(34, 1, 0.02, 200);
  const night = gradient("#1a1450", "#3f2f96", "#8a55c8"), day = gradient("#5b45c9", "#e0709a", "#ffc46b");
  scene.background = night; scene.fog = new T.Fog("#33246f", 22, 62);
  const moonlight = new T.DirectionalLight("#c9ccff", 2.3); moonlight.position.set(-12, 20, 16); moonlight.castShadow = true;
  Object.assign(moonlight.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 70 }); moonlight.shadow.mapSize.set(1024, 1024); moonlight.shadow.bias = -0.0008; moonlight.shadow.normalBias = 0.05; moonlight.shadow.autoUpdate = false; moonlight.shadow.needsUpdate = true; scene.add(moonlight);
  const rim = new T.DirectionalLight("#ff8ad0", 0.8); rim.position.set(14, 8, -10); scene.add(rim);
  const air = new T.HemisphereLight("#c3b8ff", "#4a3590", 1.5); scene.add(air);
  keep(new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), "#2b2160");

  // Buildings, and one shared mesh for every window
  const colors = ["#4a3aa8", "#3c3096", "#5b43b8", "#6b4bb5", "#352a80"], panes = [], vents = []; let n = 0;
  for (let row = 0; row < 5; row++) for (let k = -5; k <= 5; k++) {
    if (row === 0 && k === 0) continue;
    const s = n++, x = k * 4.3 + (row % 2) * 1.6 + (hash(s, 4) - 0.5) * 0.6, z = 1.2 - row * 4.6, w = 2.8 + hash(s, 5) * 0.8, h = 3.4 + hash(s, 6) * 4.4 + row * 1.35;
    keep(box(w, h, 3, 0.22), colors[s % 5], x, h / 2 - 0.1, z);
    if (s % 3 === 0) { keep(new T.CylinderGeometry(0.42, 0.42, 0.75, 16), "#7d5bd0", x - w * 0.2, h + 0.4, z); keep(new T.ConeGeometry(0.52, 0.42, 16), "#8f6be0", x - w * 0.2, h + 0.95, z); }
    else if (s % 3 === 1) keep(box(0.9, 0.55, 0.9, 0.1), "#7d5bd0", x + w * 0.18, h + 0.12, z), row < 3 && Math.abs(k) < 4 && vents.push([x + w * 0.18, h + 0.4, z]);
    const across = Math.max(2, Math.floor(w / 0.95)), up = Math.floor((h - 1.1) / 1.15);
    for (let r = 0; r < up; r++) for (let c = 0; c < across; c++) panes.push({ x: x + (c - (across - 1) / 2) * ((w * 0.84) / across), y: 1.2 + r * 1.15, z: z + 1.515, house: s });
  }
  // The hero building is a slab with a real hole, so the camera can fly in
  const slab = new T.Shape(), hole = new T.Path();
  slab.moveTo(-2.3, -0.2); slab.lineTo(2.3, -0.2); slab.lineTo(2.3, 9.2); slab.lineTo(-2.3, 9.2); slab.closePath();
  hole.moveTo(HX - HW / 2, HY - HH / 2); hole.lineTo(HX + HW / 2, HY - HH / 2); hole.lineTo(HX + HW / 2, HY + HH / 2); hole.lineTo(HX - HW / 2, HY + HH / 2); hole.closePath(); slab.holes.push(hole);
  keep(new T.ExtrudeGeometry(slab, { depth: 3.4, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 3 }), "#5a45c4", 0, 0, FZ - 3.47);
  keep(new T.CylinderGeometry(0.5, 0.5, 0.85, 20), "#8f6be0", -1.2, 9.6, 0.3); keep(new T.ConeGeometry(0.62, 0.5, 20), "#ff9f5a", -1.2, 10.25, 0.3);
  keep(box(HW + 0.5, 0.16, 0.4, 0.06), "#a86a4a", HX, HY - HH / 2 - 0.1, FZ + 0.15);
  for (const y of [1.2, 2.35, 3.5, 4.65, 8.25]) for (const c of [-1, 0, 1]) panes.push({ x: c * 1.35, y, z: FZ + 0.08, house: 900 });
  const windows = new T.InstancedMesh(new T.BoxGeometry(0.56, 0.72, 0.06), new T.MeshBasicMaterial(), panes.length), place = new T.Matrix4(), dark = new T.Color("#1c1548"), mix = new T.Color();
  panes.forEach((p, i) => { windows.setMatrixAt(i, place.makeTranslation(p.x, p.y, p.z)); p.lit = hash(i, 8) < 0.72; p.off = p.house === 900 ? 2.1 + (i % 5) * 0.12 : 0.6 + hash(p.house, 21) * 1.7; p.color = new T.Color(hash(i, 11) < 0.7 ? "#ffb84a" : "#ffcf78"); });
  windows.frustumCulled = false; scene.add(windows);

  // The room: desk, monitor and you, seen from behind
  const wall = mat("#ffa94a", { side: T.BackSide, emissive: "#ff8a1e", emissiveIntensity: 0.5 });
  add(scene, new T.BoxGeometry(HW - 0.17, HH - 0.17, 3.1), wall, HX, HY, FZ - 1.6).castShadow = false;
  const lamp = new T.PointLight("#ffc476", 6, 7, 1.6); lamp.position.set(-0.5, 7.02, 0.9); scene.add(lamp);
  const spill = new T.PointLight("#ffb040", 0, 9, 1.5); spill.position.set(0, 6.3, 3); scene.add(spill);
  add(scene, new T.SphereGeometry(0.09, 16, 12), new T.MeshBasicMaterial({ color: "#fff6d8" }), -0.72, 7, 0.5).castShadow = false;
  const windowGlow = glow(scene, "#ffb040", 6.5, 0, 6.4, FZ + 0.4, 0);
  keep(box(2.4, 0.09, 0.95, 0.03), "#a4562c", 0, 5.93, 0.42);
  keep(box(SW + 0.1, SH + 0.1, 0.07, 0.03), "#2a2050", SCREEN[0], SCREEN[1], SCREEN[2] - 0.045);
  keep(new T.CylinderGeometry(0.05, 0.07, 0.2, 12), "#2a2050", SCREEN[0], 6.05, 0.12);
  add(scene, new T.PlaneGeometry(SW, SH), new T.MeshBasicMaterial({ map: screenTexture, fog: false }), ...SCREEN).castShadow = false;
  keep(box(0.62, 0.035, 0.2, 0.015), "#fff1dc", SCREEN[0] - 0.1, 5.995, 0.62); keep(new T.CylinderGeometry(0.075, 0.065, 0.16, 16), "#ff6b6b", 1.02, 6.06, 0.6);
  const you = new T.Group(), head = new T.Group(); you.position.set(-0.58, 0, 0.92); head.position.y = 6.42; scene.add(you); you.add(head);
  add(you, new T.CapsuleGeometry(0.27, 0.3, 6, 20), "#ff7f6e", 0, 5.88, 0); add(you, new T.CylinderGeometry(0.08, 0.1, 0.2, 12), "#c98a5e", 0, 6.24, 0);
  add(head, new T.SphereGeometry(0.21, 24, 18), "#c98a5e"); add(head, new T.SphereGeometry(0.235, 24, 18), "#241640", 0, 0.045, 0.03);
  add(head, new T.TorusGeometry(0.245, 0.028, 8, 28, Math.PI), "#fff1dc", 0, 0.02, 0); for (const s of [-1, 1]) add(head, new T.CylinderGeometry(0.085, 0.085, 0.07, 16), "#ffb52e", s * 0.25, 0, 0).rotation.z = Math.PI / 2;

  const solid = new T.Mesh(T.mergeGeometries(still), new T.MeshLambertMaterial({ vertexColors: true })); solid.castShadow = solid.receiveShadow = true; scene.add(solid);

  // Moon and stars
  const crescent = new T.Shape(); { const R = 2.3, r = 1.9, d = 0.85, a = (d * d + R * R - r * r) / (2 * d), an = Math.acos(-a / R), b = Math.atan2(R * Math.sin(an), -a + d); crescent.absarc(0, 0, R, -an, an, false); crescent.absarc(-d, 0, r, b, -b, true); }
  const moon = add(scene, new T.ExtrudeGeometry(crescent, { depth: 0.35, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.15, bevelSegments: 4, curveSegments: 36 }), new T.MeshBasicMaterial({ color: "#fff0c8", fog: false }), 11.5, 19, -26); moon.castShadow = false;
  const halo = glow(scene, "#ffe2a0", 15, 11.5, 19, -27, 0.35);
  const stars = new T.InstancedMesh(new T.OctahedronGeometry(0.09), new T.MeshBasicMaterial({ color: "#fff3d6", fog: false }), 90); stars.frustumCulled = false; scene.add(stars);

  // The clock
  const cream = mat("#fff0d0", { roughness: 0.45, emissive: "#ffdf9e", emissiveIntensity: 0.42 }), amber = mat("#ffab2e", { emissive: "#ff8a00", emissiveIntensity: 0.4 });
  const clock = new T.Group(); clock.position.z = 9.5; scene.add(clock);
  const numbers = [["2", "3", -2.5, 0.5], ["5", "0", 0.75, 0.25], ["9", "0", 3.05, 0]].map(([from, to, x, delay]) => { const g = new T.Group(); g.position.set(x, 1.62, 0); clock.add(g); const a = add(g, digit(from), cream), b = add(g, digit(to), cream); b.rotation.x = Math.PI; b.visible = false; return { g, a, b, delay }; });
  const dots = [0.95, 2.25].map((y) => add(clock, box(0.6, 0.6, 0.6, 0.17), amber, -0.95, y, 0));

  // Night life: a cat, chimney smoke, clouds and shooting stars. All of it follows "time", so pausing time pauses it.
  const cat = new T.Group(), fur = mat("#ff9f5a", { emissive: "#ff7a2e", emissiveIntensity: 0.25 }), legs = []; scene.add(cat);
  add(cat, new T.CapsuleGeometry(0.15, 0.34, 6, 14), fur, 0, 0.33, 0).rotation.z = Math.PI / 2; add(cat, new T.SphereGeometry(0.17, 18, 14), fur, 0.36, 0.5, 0);
  for (const s of [-1, 1]) { add(cat, new T.ConeGeometry(0.065, 0.14, 8), fur, 0.36, 0.69, s * 0.09); add(cat, new T.SphereGeometry(0.026, 8, 6), "#1d1640", 0.45, 0.54, 0.05 + s * 0.07 + 0.06); for (const x of [-0.2, 0.2]) legs.push(add(cat, box(0.075, 0.26, 0.075, 0.03), fur, x, 0.13, s * 0.08)); }
  const tail = new T.Group(); tail.position.set(-0.3, 0.38, 0); cat.add(tail); add(tail, new T.CapsuleGeometry(0.04, 0.36, 4, 10), fur, -0.06, 0.2, 0).rotation.z = 0.35; cat.scale.setScalar(1.15); cat.traverse((o) => { o.castShadow = false; });
  const smoke = new T.InstancedMesh(new T.SphereGeometry(0.2, 12, 9), new T.MeshBasicMaterial({ color: "#a79be0", transparent: true, opacity: 0.35 }), vents.length * 5); smoke.frustumCulled = false; scene.add(smoke);
  const PUFFS = [[-2, 0, 0.9], [-0.7, 0.45, 1.35], [0.9, 0.25, 1.15], [2.2, 0, 0.75]], clouds = new T.InstancedMesh(new T.SphereGeometry(1, 18, 12), new T.MeshBasicMaterial({ color: "#8f7ddd", transparent: true, opacity: 0.4, fog: false }), PUFFS.length * 4); clouds.frustumCulled = false; scene.add(clouds);
  const comet = add(scene, new T.ConeGeometry(0.09, 5, 8), new T.MeshBasicMaterial({ color: "#fff6d8", transparent: true, opacity: 0.85, fog: false })); comet.castShadow = false; comet.rotation.z = -Math.PI / 2 - 0.4;
  function nightLife(time, t, u, isDay) {
    const lap = (time * 0.075) % 1, right = lap < 0.5, go = right ? lap * 2 : 2 - lap * 2, roof = isDay || u > 4.4, x = roof ? lerp(-0.2, 1.9, go) : lerp(-3.3, 3.8, go);
    const gap = (a, b, h) => h * Math.sin(prog(x, a, b) * Math.PI); // it hops from number to number
    cat.position.set(x, roof ? 9.27 : 3.02 + gap(-1.7, -0.1, 0.7) + gap(1.6, 2.3, 0.35) + (t >= 0 ? 1.5 * Math.sin(prog(t, 0, 1.1) * Math.PI) : 0) + 9 * ease.in(prog(u, 2.9, 4.4)), roof ? FZ - 0.3 : 9.5);
    cat.rotation.y = right ? -0.35 : Math.PI + 0.35; legs.forEach((l, i) => { l.rotation.z = Math.sin(time * 9 + (i % 3 ? Math.PI : 0)) * 0.5; }); tail.rotation.z = 0.35 * Math.sin(time * 2.6); cat.visible = u < 10.5;
    vents.forEach(([vx, vy, vz], i) => { for (let k = 0; k < 5; k++) { const q = (time * 0.28 + k / 5 + i * 0.13) % 1, s = 0.45 + q * 1.5 - 2 * Math.max(0, q - 0.75) * 3; smoke.setMatrixAt(i * 5 + k, place.makeScale(s, s, s).setPosition(vx + Math.sin(q * 4 + i) * 0.18 + q * 0.6, vy + q * 2.1, vz)); } }); smoke.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 4; i++) { const cx = ((time * (0.5 + i * 0.16) + i * 17) % 68) - 34; PUFFS.forEach(([dx, dy, r], k) => clouds.setMatrixAt(i * 4 + k, place.makeScale(r * 1.5, r * 0.75, 0.5).setPosition(cx + dx * 1.3, 14.5 + i * 2.4 + dy, -23 - i))); } clouds.instanceMatrix.needsUpdate = true;
    const beat = Math.floor(time / 4), q = (time % 4) / 0.9; comet.visible = !isDay && q < 1 && time > 1; if (comet.visible) comet.position.set(lerp(-16, 6, hash(beat, 51)) + q * 17, 24 - hash(beat, 52) * 6 - q * 7, -28);
  }

  let turned = -1; // seconds since the clock was turned; -1 = still 2:59
  let morning = 0, lastLights = "", wasShown = null;
  const between = (u, j) => { let i = 0; while (i < PATH.length - 2 && u > PATH[i + 1][0]) i++; const a = PATH[i], b = PATH[i + 1], s = ease.both(prog(u, a[0], b[0])); return a[j].map((v, k) => lerp(v, b[j][k], s)); };
  return {
    scene, camera, clock, moonlight,
    get turned() { return turned >= 0; },
    // where a loose piece can jump out: any front window with its light on, or the studio's own window
    exit() {
      const day = morning !== null, open = panes.filter((p, i) => (p.house < 11 || p.house === 900) && (day ? hash(i, 3) < morning : p.lit && (turned < 0 || turned < p.off)));
      const seen = open.map((p) => new T.Vector3(p.x, p.y, p.z).project(camera)).filter((v) => Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 && v.z < 1);
      return seen.length ? seen[Math.floor(Math.random() * seen.length)] : new T.Vector3(HX, HY, FZ).project(camera);
    },
    turn(atOnce) { if (turned < 0) turned = atOnce ? 9 : 0; },
    setMorning(share) { morning = share; }, // null = night; 0..1 = share of games solved
    // u: 0 street, 7 rooftops, 9 the window, 12 the monitor fills the view
    update(dt, time, u, aspect, sway) {
      if (turned >= 0) turned += dt;
      const isDay = morning !== null, t = isDay ? 99 : turned;
      scene.background = isDay ? day : night; scene.fog.color.set(isDay ? "#c06a9c" : "#33246f"); air.color.set(isDay ? "#ffd9c0" : "#c3b8ff"); air.intensity = isDay ? 1.9 : lerp(1.6, 1.1, prog(t, 0.6, 2.4));
      moonlight.color.set(isDay ? "#ffd09a" : "#c9ccff"); moonlight.intensity = isDay ? 2.3 : lerp(2.2, 1.5, prog(t, 0.6, 2.4)); moon.visible = halo.visible = stars.visible = !isDay;
      const fov = Math.max(34, clamp((2 * Math.atan(0.32 / aspect) * 180) / Math.PI, 0, 66)), half = Math.tan((fov * Math.PI) / 360), tall = clamp((1.3 - aspect) / 0.7);
      camera.fov = fov; camera.aspect = aspect; camera.updateProjectionMatrix();
      let eye = between(Math.min(u, 9), 1), look = between(Math.min(u, 9), 2);
      eye[2] += tall * 7 * (1 - prog(u, 5, 9)); eye[0] = lerp(eye[0], 0.4, tall * 0.8);
      if (u > 9) { // close in at a steady apparent speed, ending where the monitor exactly covers the view
        const q = ease.both(prog(u, 9, 12)), aim = q ** 0.8, near = Math.min(SH / 2 / half, SW / 2 / half / aspect) * 0.985, far = 14.5 - SCREEN[2];
        eye = [lerp(0, SCREEN[0], aim), lerp(7.6, SCREEN[1], clamp(1.25 * q)), SCREEN[2] + far * (near / far) ** q]; look = [lerp(0, SCREEN[0], aim), lerp(6.3, SCREEN[1], aim), lerp(0, SCREEN[2], q)];
        if (eye[2] - look[2] < 1.2) look[1] = eye[1] = SCREEN[1];
      }
      const loose = 1 - prog(u, 8.5, 11); camera.position.set(eye[0] + sway.x * 0.9 * loose, eye[1] - sway.y * 0.4 * loose, eye[2]); camera.lookAt(...look);

      const key = isDay ? "day" + morning : t < 0 ? "on" : t > 3 ? "off" : ""; // repaint the windows only while they change
      if (!key || key !== lastLights) {
        panes.forEach((p, i) => { const on = isDay ? (hash(i, 3) < morning ? 1 : 0) : !p.lit ? 0 : t < 0 ? 1 : 1 - prog(t, p.off, p.off + 0.12); windows.setColorAt(i, mix.copy(dark).lerp(p.color, on)); });
        windows.instanceColor.needsUpdate = true; lastLights = key;
      }
      const hush = clamp((t - 1.5) / 1.5); lamp.intensity = 6 * (1 + 0.03 * Math.sin(time * 5)); spill.intensity = isDay ? 3 : 10 * hush; windowGlow.material.opacity = (isDay ? 0.2 : 0.15 + 0.4 * hush) * (1 - prog(u, 9, 10.5));
      const show = !isDay && u < 6; clock.visible = show;
      if (show !== wasShown || (show && ((t >= 0 && t < 1.4) || u > 2.8))) moonlight.shadow.needsUpdate = true; // only the clock moves enough to need new shadows
      wasShown = show;
      if (show) {
        numbers.forEach((d, i) => { const p = t < 0 ? 0 : ease.back(prog(t, d.delay, d.delay + 0.5)); d.g.rotation.x = -p * Math.PI + (t < 0 ? Math.sin(time * 2 + i) * 0.05 : 0); d.a.visible = p < 0.5; d.b.visible = p >= 0.5; d.g.position.y = 1.62 + 0.4 * Math.sin(clamp(p) * Math.PI) - 6 * ease.in(prog(u, 3 + i * 0.25, 4.6 + i * 0.25)); });
        dots.forEach((d, i) => { d.position.y = [0.95, 2.25][i] - 6 * ease.in(prog(u, 3.1, 4.7)); d.scale.setScalar(1 + 0.14 * Math.exp(-5 * (time % 1))); });
      }
      nightLife(time, t, u, isDay);
      moon.rotation.z = 0.35 + 0.05 * Math.sin(time * 0.8);
      if (stars.visible) { for (let i = 0; i < 90; i++) { const s = 0.5 + 0.9 * hash(i, 33) + 0.35 * Math.sin(time * (1 + 2 * hash(i, 34)) + i); stars.setMatrixAt(i, place.makeScale(s, s, s).setPosition((hash(i, 31) - 0.5) * 80, 12 + hash(i, 32) * 26, -34)); } stars.instanceMatrix.needsUpdate = true; }
      head.rotation.set(0.07 * Math.sin(time * 5), -0.35, 0.05 * Math.sin(time * 2.5));
    }
  };
}

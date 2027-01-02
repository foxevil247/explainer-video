// Additional sets for the six-minute film. Each returns { scene, update(t, o) }.
import * as THREE from "three";
import { V, toon, flat, tex, add, box, BOX, PLANE, BALL, CYL } from "./toon.js";
import { person } from "./cast.js";
import { lit, bulb, glow, vgrad, word, tiles, mint, waterMat, car } from "./scenes.js";
import { createRng, noise2D, clamp, lerp, TAU } from "/core/runtime/motion.js";
const J = new THREE.Object3D(), ICO = new THREE.IcosahedronGeometry(1, 2);
const sign = (s, text, fg, bg, x, y, z, w, h, ry = 0, size = 90) => { const r = Math.round(512 * w / h / 8) * 8; const m = add(s, PLANE, toon("#fff", { map: word(text, fg, bg, clamp(r, 128, 2048), 512 * clamp(r, 128, 2048) / r, size * 3.4) }), x, y, z, w, h, 1, 0, ry); m.castShadow = false; return m; };
const hideShadow = m => { m.castShadow = false; return m; };

// Flood surface inside a room; level <= 0 hides it.
function pool(s, x, z, w, d) { const mat = waterMat(), m = hideShadow(add(s, PLANE, mat, x, 0, z, w, d, 1, -Math.PI / 2)); return (t, y, dir = .35) => { m.visible = y > .005; m.position.y = y; mat.uniforms.t.value = t; mat.uniforms.dir.value = dir; }; }
// A rolling front of brown water with a foam crest; travels towards +z.
export function surge(s, w, h, n = 170, seed = 5) {
  const g = new THREE.Group(), r = createRng("surge" + seed), NX = 40, NY = 16, pos = [], ix = []; s.add(g);
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) { const u = i / NX, v = j / NY, a = v * 1.5; pos.push((u - .5) * w, h * Math.sin(a) * (.9 + .18 * noise2D(u * 5, 1, seed)), h * .55 * (v < .6 ? -.25 + v * .5 : .05 + (v - .6) * .9) + .15 * h * noise2D(u * 7, v * 3, seed)); if (i < NX && j < NY) { const a0 = i * (NY + 1) + j, b0 = a0 + NY + 1; ix.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ix); geo.computeVertexNormals();
  const m = waterMat(); m.side = THREE.DoubleSide; m.vertexShader = `varying vec3 w; void main(){ w = vec3(position.x*1.6, 0., position.y*.9); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
  hideShadow(add(g, geo, m)); const top = hideShadow(add(g, PLANE, m, 0, h * .86, -6, w, 12, 1, -Math.PI / 2));
  const foam = new THREE.InstancedMesh(ICO, toon("#f4eddc"), n); foam.frustumCulled = false; g.add(foam); const q = Array.from({ length: n }, () => [r(), r(), r(), r()]);
  return (t, z, o = {}) => { g.visible = z !== undefined; if (!g.visible) return; g.position.set(o.x || 0, o.y || 0, z); g.rotation.y = o.ry || 0; g.scale.y = o.k ?? 1; m.uniforms.t.value = t * 1.6;
    q.forEach(([a, b, c, d], i) => { const low = i % 4 === 0, fly = i % 9 === 1, k = h * (low ? .1 : .12) * (.5 + c); J.position.set((a - .5) * w, low ? k * .4 : h * (.97 + .08 * Math.sin(t * 7 + i)) - b * h * .16 + (fly ? h * .3 * Math.abs(Math.sin(t * 4 + i)) : 0), low ? h * .1 + b * h * .18 : h * .28 + (d - .5) * h * .3 + (fly ? h * .25 : 0)); J.scale.setScalar(fly ? k * .35 : k); J.updateMatrix(); foam.setMatrixAt(i, J.matrix); }); foam.instanceMatrix.needsUpdate = true; };
}

// --- lift: opening on z = 0, cabin towards +z. LED and button states change per frame. ---------
export const LEVELS = ["R", "G", "B1", "B2", "B3", "B4"];
export function lift(s, { frame = "#a9762c", hw = 1.45, dep = 2.3 } = {}) {
  const g = new THREE.Group(), front = new THREE.Group(); s.add(g); g.add(front);
  const wall = toon("#fff", { map: mint() }), gold = toon("#d9a441"), cream = toon("#d8cfae");
  const back = add(g, PLANE, wall, 0, 1.3, dep, hw * 2, 2.6, 1, 0, Math.PI), sides = {};
  for (const q of [-1, 1]) { const w = sides[q] = new THREE.Group(); g.add(w); add(w, PLANE, wall, q * hw, 1.3, dep / 2, dep, 2.6, 1, 0, -q * Math.PI / 2); box(w, gold, q * (hw - .05), .95, q > 0 ? dep / 2 + .54 : dep / 2 + .3, .05, .07, q > 0 ? dep - 1.18 : dep - .7); box(front, cream, q * 1.2, 1.3, .1, .5, 2.6, .08); }
  box(g, gold, 0, .95, dep - .05, hw * 2 - .1, .07, .05); box(front, cream, 0, 2.44, .1, 2, .34, .08);
  add(g, PLANE, toon("#fff", { map: tex(256, 256, c => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? "#8e2f2a" : "#e2c79a"; c.fillRect(i * 64, j * 64, 64, 64); } }, 2, 1.6) }), 0, .012, dep / 2, hw * 2, dep, 1, -Math.PI / 2);
  const ceil = new THREE.Group(); g.add(ceil); box(ceil, toon("#e8ddbd"), 0, 2.63, dep / 2, hw * 2, .06, dep); const lamp = flat("#fff6c9"), lp = add(ceil, PLANE, lamp, 0, 2.59, dep / 2, 1.7, 1.3, 1, Math.PI / 2); hideShadow(lp);
  const steel = toon("#c4b894"), doors = [-1, 1].map(q => { const d = box(front, steel, 0, 1.15, .02, .97, 2.3, .05); hideShadow(box(d, toon("#a89b75"), 0, 0, 0, .76, .88, 1.2)); return d; });
  const fr = toon(frame); for (const q of [-1, 1]) box(front, fr, q * 1.04, 1.2, -.09, .18, 2.4, .16); box(front, fr, 0, 2.39, -.09, 2.26, .18, .16);
  // Button panel on the +x wall.
  const pn = new THREE.Group(); pn.position.set(hw - .02, 1.38, .8); pn.rotation.y = -Math.PI / 2; g.add(pn);
  box(pn, cream, 0, 0, 0, .36, 1.2, .03); box(pn, toon("#15131a"), 0, .48, .02, .24, .14, .02);
  const off = toon("#5b564c"), on = flat("#ffb12e"), caps = LEVELS.map((l, i) => { const y = .31 - i * .145; add(pn, CYL, toon("#8b7f60"), 0, y, .02, .058, .025, .058, Math.PI / 2); const c = add(pn, CYL, off, 0, y, .032, .047, .03, .047, Math.PI / 2);
    hideShadow(add(pn, PLANE, flat("#fff", { transparent: true, map: tex(128, 128, x => { x.font = `800 ${l.length > 1 ? 74 : 90}px Kanit`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#e9dfc4"; x.fillText(l, 64, 70); }) }), 0, y, .049, .072, .072)); return c; });
  const led = Object.fromEntries(LEVELS.map(l => [l, word(l, "#ffab2e", "#15131a", 256, 150, 110)])), ledM = flat("#fff", { map: led.G });
  hideShadow(add(pn, PLANE, ledM, 0, .48, .032, .23, .13)); box(front, toon("#15131a"), 0, 2.44, .15, .5, .24, .04); hideShadow(add(front, PLANE, ledM, 0, 2.44, .172, .46, .21));
  box(front, toon("#15131a"), 0, 2.68, -.16, .62, .28, .1); hideShadow(add(front, PLANE, ledM, 0, 2.68, -.215, .58, .25, 1, 0, Math.PI));
  const light = bulb(s, "#ffedb8", 3, 0, 2.3, dep / 2, 7), water = pool(g, 0, dep / 2, hw * 2, dep);
  return { g, panel: pn, button: l => pn.localToWorld(V(0, .31 - LEVELS.indexOf(l) * .145, .05)), update(t, o = {}) {
    const open = o.open ?? 0, L = o.light ?? 1; doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (.485 + open * .97); });
    front.visible = !o.noFront; ceil.visible = !o.noCeil; back.visible = true; for (const q of [-1, 1]) sides[q].visible = o.noSide !== q;
    ledM.map = led[o.floor || "G"]; caps.forEach((c, i) => { c.material = (o.on === "all" || (o.on || []).includes(LEVELS[i])) ? on : off; });
    light.intensity = 3 * L; lamp.color.set("#fff6c9").multiplyScalar(.12 + .88 * L); water(t, o.cabWater || 0, .2); } };
}
const wallHole = (s, m, w, h) => { for (const q of [-1, 1]) box(s, m, q * (w / 4 + .55), h / 2, -.04, w / 2 - 1.1, h, .06); box(s, m, 0, (h + 2.4) / 2, -.04, 2.24, h - 2.4, .06); };

export function cabin() { const s = lit("#0b0f12", "#fff0c0", .8, "#cfe8dc", "#7a4a30", 1.05, [-1.4, 6, -4], 4), L = lift(s), bk = box(s, toon("#1c2226"), 0, 1.5, -.5, 6, 3.4, .1); return { scene: s, lift: L, update(t, o) { bk.visible = !o.noFront; L.update(t, o); } }; }

// Falling water: a muddy core, thin bright streaks and foam where it lands. Returns (t, top, bottom) => void; top === undefined hides it.
const cascade = (s, x, z, rx, rz, n = 26, cols = ["#7a5a36", "#8f6c42"]) => {
  const core = [[cols[0], 1], [cols[1], .8]].map(([c, k]) => hideShadow(add(s, CYL, toon(c), x, 0, z + (1 - k) * rz * 1.6, rx * k, 1, rz * k)));
  const st = Array.from({ length: n }, (_, i) => hideShadow(add(s, BALL, toon(i % 3 ? "#b79a68" : "#efe6cf")))), fo = Array.from({ length: 12 }, () => hideShadow(add(s, BALL, toon("#efe6cf"))));
  return (t, a, b, face = 1) => { const on = a !== undefined && a - b > .05; for (const m of [...core, ...st, ...fo]) m.visible = on; if (!on) return;
    core.forEach((m, i) => { m.scale.y = a - b; m.position.y = (a + b) / 2; m.position.x = x + .02 * rx * Math.sin(t * 9 + i); });
    st.forEach((m, i) => { const k = (t * (1 + .35 * (i % 4) / 3) + i / n) % 1, g = Math.sin(i * 7.3), l = Math.min((a - b) * .22, .5 + rx * .3); m.position.set(x + g * rx * .95, clamp(lerp(a, b, k), b + l, Math.max(b + l, a - l)), z + face * rz * Math.sqrt(1 - g * g * .9)); m.scale.set(.02 + .035 * rx * (1 + i % 3), l, .03); });
    fo.forEach((m, i) => { const an = i * 2.4, q = .5 + .5 * Math.sin(t * 7 + i * 1.9); m.position.set(x + Math.cos(an) * rx * 1.05, b + .05 * rx + .1 * q * rx, z + Math.sin(an) * rz * 1.1); m.scale.setScalar(Math.max(rx, .5) * (.2 + .12 * q)); }); };
};

export function lobby() {
  const s = lit("#182a2c", "#ffe4b8", 1.05, "#c4dcd6", "#6a5038", 1.5, [-4, 9, -8], 12), W = 15, D = 11, H = 4.4, L = lift(s);
  add(s, PLANE, toon("#fff", { map: tiles("#c9b48c", "#6d5a40", 14, 10) }), 0, 0, -D / 2, W, D, 1, -Math.PI / 2);
  const g = toon("#2c565a"), wood = toon("#7a4a2c"); wallHole(s, g, W, H);
  for (const q of [-1, 1]) { box(s, g, q * W / 2, H / 2, -D / 2, .1, H, D); box(s, wood, q * (W / 2 - .08), .5, -D / 2, .1, 1, D); } box(s, toon("#1d3437"), 0, H, -D / 2, W, .1, D);
  for (const x of [-4.6, 4.6]) { box(s, flat("#fff3cf"), x, H - .09, -5, 1.6, .05, 1.6); add(s, CYL, toon("#e2d4b4"), x, H / 2, -7.2, .28, H, .28); }
  box(s, toon("#f2b233"), 0, 3.25, -.28, 2.2, .5, .32); sign(s, "ELEVATOR", "#5a1c00", "#ffc94a", 0, 3.25, -.445, 2.1, .44, Math.PI, 100);
  // Stairwell: a dark doorway that turns out to be a waterfall.
  box(s, toon("#c8372d"), -4.6, 2.72, -.12, 1.9, .42, .1); sign(s, "STAIRS", "#fff", "#c8372d", -4.6, 2.72, -.18, 1.7, .38, Math.PI, 100); box(s, toon("#a9762c"), -4.6, 1.2, -.08, 1.7, 2.4, .08); box(s, flat("#0c1214"), -4.6, 1.17, -.12, 1.44, 2.26, .04);
  const sd = new THREE.Group(); sd.position.set(-5.32, 1.17, -.16); s.add(sd); box(sd, toon("#b5492f"), .72, 0, 0, 1.44, 2.26, .06); box(sd, toon("#e2d4b4"), 1.25, -.05, -.06, .08, .22, .06);
  box(s, wood, 4.8, .55, -2.4, 2.6, 1.1, .8); box(s, toon("#d9a441"), 4.8, 1.12, -2.4, 2.8, .07, 1); add(s, CYL, toon("#b5583a"), 2.5, .3, -.6, .3, .6, .3);
  for (let i = 0; i < 9; i++) add(s, BALL, toon(i % 2 ? "#3f8a4e" : "#5aa85e"), 2.5 + Math.cos(i * 2.4) * .28, 1 + i * .07, -.6 + Math.sin(i * 2.4) * .2, .13, .42, .07, Math.sin(i) * .5, i, Math.cos(i * 2.4) * -.7);
  // Street entrance: glass wall with the flood climbing behind it.
  const fr = toon("#3b2a24"); box(s, g, 0, 4, -D, W, .9, .2); for (let i = 0; i <= 6; i++) box(s, fr, -6 + i * 2, 1.8, -D, .14, 3.6, .18); for (const q of [-1, 1]) box(s, g, q * 6.8, 1.8, -D, 1.5, 3.6, .2);
  const sky = hideShadow(add(s, PLANE, flat("#c9d6d2"), 0, 2, -D - 1.6, 16, 5)), out = hideShadow(add(s, PLANE, flat("#7a5a36"), 0, 0, -D - .5, 13, 4)), foamy = hideShadow(add(s, PLANE, flat("#e9dfc6"), 0, 0, -D - .49, 13, .16));
  const crack = new THREE.Group(); s.add(crack); const ck = flat("#f6fbff"); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .25 + (i % 5) * .3, cx = i % 2 ? -1 : 3; const m = box(crack, ck, cx + Math.cos(a) * r, 1.6 + Math.sin(a) * r * .8, -D + .12, .34 + .3 * r, .036, .01, 0, 0, a + (i % 3) * .5); m.userData.k = i / 26; }
  const glass = new THREE.InstancedMesh(BOX, toon("#bfe6ea"), 130); glass.frustumCulled = false; s.add(glass); const r = createRng("glass"), gq = Array.from({ length: 130 }, () => [r(), r(), r(), r()]);
  const water = pool(s, 0, -D / 2, W, D), sg = surge(s, 14, 2.9), stairFall = cascade(s, -4.6, -.32, .68, .26), spill = surge(s, 1.7, 1.1, 40, 4); bulb(s, "#ffe2b0", 5, 0, 3.4, -4.6, 9);
  return { scene: s, lift: L, update(t, o = {}) {
    L.update(t, { open: 0, on: ["G"], ...o }); water(t, o.water || 0, -.5); sg(t, o.surge); sd.rotation.y = -(o.stair || 0) * 1.9;
    const lv = o.outside ?? .2; out.scale.y = lv; out.position.y = lv / 2; foamy.position.y = lv; out.visible = foamy.visible = sky.visible = o.burst === undefined || o.burst < .3;
    crack.children.forEach(m => { m.visible = m.userData.k < (o.crack || 0) && o.burst === undefined; });
    glass.visible = o.burst !== undefined; if (glass.visible) { gq.forEach(([a, b, c, d], i) => { const q = o.burst; J.position.set((a - .5) * 11, Math.max(.02, .3 + b * 3 + (1 + 3 * c) * q - 5 * q * q), -D + (3 + d * 9) * q); J.rotation.set(q * 9 * a, q * 8 * b, i); J.scale.set(.1 + .25 * c, .1 + .3 * d, .02); J.updateMatrix(); glass.setMatrixAt(i, J.matrix); }); glass.instanceMatrix.needsUpdate = true; J.rotation.set(0, 0, 0); }
    stairFall(t, o.stairWater > .05 ? .3 + 2 * o.stairWater : undefined, .05, -1); spill(t, o.stairWater > .05 ? .4 - 1.9 * o.stairWater : undefined, { x: -4.6, ry: Math.PI });
  } };
}

// Concrete basements. kind "b1": lit car park with a flood coming; "b3": pitch dark, trapped figure.
export function basement(kind) {
  const d3 = kind === "b3", s = d3 ? lit("#05090c", "#7fb0c4", .3, "#47656f", "#0a0c10", .55, [2, 8, -9], 12) : lit("#20282a", "#e8f4ee", .9, "#b5cccc", "#3a3a34", .9, [3, 10, -4], 14);
  const L = lift(s, { frame: "#6a5230" }), W = 11, D = 18, H = 3.6, con = toon(d3 ? "#33444b" : "#7f8d8c"), gr = toon(d3 ? "#3c4a50" : "#8f9a96");
  add(s, PLANE, toon("#fff", { map: tiles(d3 ? "#3a474b" : "#6f7876", d3 ? "#1b2428" : "#58605e", 7, 12) }), 0, 0, -D / 2, W, D, 1, -Math.PI / 2); wallHole(s, con, W, H);
  for (const q of [-1, 1]) { box(s, con, q * W / 2, H / 2, -D / 2, .2, H, D); for (let i = 0; i < 4; i++) { box(s, gr, q * 2.9, H / 2, -3.2 - i * 4, .6, H, .6); box(s, toon("#d9a62e"), q * 2.9, .6, -3.2 - i * 4, .63, .5, .63); } }
  box(s, con, 0, H, -D / 2, W, .1, D); box(s, con, 0, H / 2, -D, W, H, .1); for (let i = 0; i < 3; i++) add(s, CYL, toon("#7a3a30"), -1.5 + i * .35, H - .25, -D / 2, .08, D, .08, Math.PI / 2);
  sign(s, d3 ? "B3" : "B1", "#e8eef0", d3 ? "#33444b" : "#3f6a8a", 2.9, 1.9, -2.88, .52, .6, 0, 110); sign(s, d3 ? "B3" : "B1", "#e8eef0", d3 ? "#33444b" : "#3f6a8a", -4.2, 2.4, -.1, 1.1, .9, Math.PI, 110);
  const water = pool(s, 0, -D / 2, W, D), sg = d3 ? null : surge(s, 10, 2.6, 130, 8);
  const cars = []; if (!d3) for (const [c, x, z, r] of [["#b9433a", -4.1, -6, .1], ["#dfe3e2", 4.1, -5, 3.1], ["#3d78c2", 4.1, -9.5, .05], ["#e0b23a", -4.1, -11, 3]]) { const m = car(c); m.position.set(x, 0, z); m.rotation.y = r; s.add(m); cars.push(m); }
  if (!d3) for (const z of [-4, -10]) { box(s, flat("#f2fff6"), 0, H - .1, z, 2.4, .05, .3); }
  let extra = () => {};
  if (d3) {
    const tube = flat("#f2fbff"), tb = box(s, tube, 0, H - .22, -7, 1.4, .06, .2); box(s, toon("#cfd8da"), 0, H - .15, -7, 1.5, .08, .3);
    const l = new THREE.SpotLight("#d8f3ff", 70, 10, .62, .25, 1.3); l.position.set(0, H - .3, -6.7); l.target.position.set(0, 0, -7); l.castShadow = true; l.shadow.normalBias = .05; l.shadow.mapSize.set(1024, 1024); s.add(l, l.target);
    const coneM = flat("#9fd8e8", { transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), cone = new THREE.Mesh(new THREE.ConeGeometry(2, 3.3, 40, 1, true), coneM); cone.position.set(0, 1.7, -7); cone.layers.set(1); s.add(cone); const fill = bulb(s, "#cfeaf5", 5, 0, 2.6, -5, 5);
    // Hand lamp carried by the hero.
    const hl = new THREE.SpotLight("#ffe2a0", 0, 14, .42, .35, 1); hl.castShadow = true; hl.shadow.normalBias = .05; hl.shadow.mapSize.set(1024, 1024); s.add(hl, hl.target); const warm = bulb(s, "#ffd890", 0, 0, 1, -5, 6);
    // Fallen ceiling beam that pins the figure's foot, plus rubble, and the manhole from the pump room.
    const beam = box(s, toon("#8a949a"), 0, 0, 0, 3.6, .34, .42), rub = new THREE.Group(); s.add(rub); for (let i = 0; i < 11; i++) box(rub, toon(i % 2 ? "#6b767a" : "#515d62"), 1.1 + (i % 4) * .33, .1 + (i % 3) * .1, -7.5 + (i % 5) * .22, .3, .24, .26, i, i * 2, i * .7);
    add(s, CYL, toon("#15191b"), -1.9, .012, -4, .52, .02, .52); const lid = add(s, CYL, toon("#a9762c"), -1.9, .04, -4, .56, .07, .56); const well = bulb(s, "#ffcf80", 0, -1.9, .5, -4, 3);
    extra = (t, o) => { const f = o.tube ?? (noise2D(t * 9, 0, 5) > -.3 ? 1 : .08); l.intensity = 34 * f * (o.key ?? 1); coneM.opacity = .1 * f * (o.cone ?? 1); fill.intensity = 5 * f; tube.color.set("#f2fbff").multiplyScalar(.1 + .9 * f);
      hl.intensity = o.lamp ? (o.beamLight ?? 12) : 0; if (o.lamp) { hl.position.copy(o.lamp); hl.target.position.copy(o.aim || V(0, 1, -8)); hl.target.updateMatrixWorld(); } warm.intensity = (o.warm || 0) * 1.5; if (o.lamp) warm.position.copy(o.lamp);
      const b = o.beam || 0; beam.visible = rub.visible = o.beam !== -1; beam.position.set(.75, .26 + b * .5, -7.05); beam.rotation.set(0, .32, .1 + b * .22); lid.position.set(-1.9 + (o.lid || 0) * .95, .04 + (o.lidUp || 0) * .3, -4); lid.rotation.z = (o.lidUp || 0) * .5; well.intensity = (o.lid || 0) * 3; };
  }
  return { scene: s, lift: L, update(t, o = {}) { L.update(t, { open: 0, on: ["B4"], floor: d3 ? "B3" : "B1", ...o }); water(t, o.water || 0, -.5); if (sg) sg(t, o.surge); cars.forEach((c, i) => { const k = o.surge === undefined ? 0 : clamp((o.surge - c.position.z + 1) / 2, 0, 1); c.rotation.z = k * .5 * (i % 2 ? 1 : -1); c.position.y = k * .9; }); extra(t, o); } };
}

// Framed picture: adult and child in matching scarves; kind 2 is the final group photo.
export function photoTex(kind = 1) { return tex(512, 400, (c, w, h) => {
  c.fillStyle = "#fffdf4"; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 30, 0, 330); g.addColorStop(0, kind === 2 ? "#ffb45e" : "#8fd0e8"); g.addColorStop(1, kind === 2 ? "#ffe6b0" : "#e4f5ef"); c.fillStyle = g; c.fillRect(26, 26, w - 52, h - 96); c.fillStyle = kind === 2 ? "#c9b48c" : "#7cbf6a"; c.fillRect(26, 262, w - 52, 42);
  c.fillStyle = kind === 2 ? "#fff3c4" : "#ffe27a"; c.beginPath(); c.arc(kind === 2 ? 256 : 410, kind === 2 ? 170 : 84, kind === 2 ? 78 : 30, 0, TAU); c.fill();
  const man = (x, y, k, scarf, o = {}) => { c.strokeStyle = "#17131a"; c.lineWidth = 11 * k; c.lineCap = "round"; const L = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
    L(x, y - 150 * k, x, y - 74 * k); L(x - 22 * k, y, x, y - 74 * k, x + 22 * k, y); L(x, y - 132 * k, ...(o.a || [x - 34 * k, y - 84 * k])); L(x, y - 132 * k, ...(o.b || [x + 34 * k, y - 84 * k]));
    c.lineWidth = 5 * k; c.fillStyle = "#fffaf0"; c.beginPath(); c.arc(x, y - 184 * k, 36 * k, 0, TAU); c.fill(); c.stroke(); c.fillStyle = "#17131a"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 12 * k, y - 188 * k, 4.5 * k, 7 * k, 0, 0, TAU); c.fill(); } c.lineWidth = 4.5 * k; c.beginPath(); c.arc(x, y - 180 * k, 15 * k, .35, Math.PI - .35); c.stroke();
    if (o.hair) { c.fillStyle = "#1d1a22"; c.beginPath(); c.arc(x, y - 190 * k, 37 * k, Math.PI, TAU); c.fill(); } if (o.cap) { c.fillStyle = o.cap; c.beginPath(); c.arc(x, y - 192 * k, 38 * k, Math.PI, TAU); c.fill(); c.fillRect(x - 8 * k, y - 198 * k, 58 * k, 9 * k); }
    c.fillStyle = scarf; c.strokeStyle = "#17131a"; c.lineWidth = 3 * k; c.beginPath(); c.roundRect(x - 24 * k, y - 156 * k, 48 * k, 19 * k, 8 * k); c.fill(); c.stroke(); c.beginPath(); c.roundRect(x + 4 * k, y - 142 * k, 16 * k, 46 * k, 5 * k); c.fill(); c.stroke(); };
  if (kind === 2) { man(100, 292, .9, "#7d8fa3", { cap: "#2b3a55" }); man(205, 292, 1.05, "#f2b705", { b: [285, 200] }); man(305, 292, .9, "#f2b705", { b: [340, 130] }); man(405, 292, .84, "#f3efe4", { hair: 1, b: [440, 130] }); }
  else { man(215, 292, 1.06, "#f2b705", { b: [300, 222] }); man(322, 292, .62, "#f2b705", { a: [300, 222] }); }
}); }
function frame(p, kind, w = .8) { const g = new THREE.Group(); box(g, toon("#8a5a34"), 0, 0, -.015, w * 1.08, w * .86, .03); hideShadow(add(g, PLANE, flat("#fff", { map: photoTex(kind) }), 0, 0, .003, w, w * .78)); p.add(g); return g; }
export { frame };

export function shelter() {
  const s = lit("#1a120c", "#ffdca0", .95, "#ffe2b0", "#5a3420", .9, [-3, 9, 3], 9), r = createRng("cans"), W = 10, D = 10, H = 3.3, L = lift(s), wl = toon("#c9a77a"), wood = toon("#6a4427");
  add(s, PLANE, toon("#fff", { map: tex(256, 256, c => { c.fillStyle = "#a86f42"; c.fillRect(0, 0, 256, 256); c.strokeStyle = "#5d3820"; c.lineWidth = 5; for (let i = 0; i < 4; i++) c.strokeRect(i * 64, -9, 64, 290); }, 5, 4) }), 0, 0, -D / 2, W, D, 1, -Math.PI / 2);
  box(s, wl, 0, H / 2, -D, W, H, .1); for (const q of [-1, 1]) box(s, wl, q * W / 2, H / 2, -D / 2, .1, H, D); const top = box(s, toon("#8a6a4a"), 0, H, -D / 2, W, .08, D); wallHole(s, wl, W, H); for (let i = 0; i < 4; i++) box(s, toon("#5d4632"), 0, H - .14, -1.6 - i * 2.4, W, .2, .22);
  for (let b = 0; b < 2; b++) { const z = -3.2 - b * 3.2, x = -3.9; for (const y of [.45, 1.75]) { box(s, wood, x, y, z, 1.4, .12, 2.4); box(s, toon("#f1e6cc"), x, y + .13, z, 1.3, .16, 2.3); box(s, toon(b ? "#c8553d" : "#2f7f86"), x + .02, y + .19, z + .4, 1.34, .14, 1.5); box(s, toon("#ffffff"), x, y + .26, z - .88, .85, .14, .38); } for (const q of [-1, 1]) for (const e of [-1, 1]) box(s, wood, x + q * .68, 1.2, z + e * 1.18, .09, 2.4, .09); }
  for (let y = 0; y < 4; y++) { box(s, wood, 4.6, .5 + y * .66, -4.2, .65, .06, 4.6); for (let i = 0; i < 13; i++) { const z = -6.2 + i * .33, c = ["#c8372d", "#f2b233", "#2f8a57", "#e8e0cc", "#2d6ca2"][Math.floor(r() * 5)], h = .22 + r() * .2; (i + y) % 4 ? add(s, CYL, toon(c), 4.45, .53 + y * .66 + h / 2, z, .11, h, .11) : box(s, toon(c), 4.48, .53 + y * .66 + .17, z, .3, .34, .27); } }
  box(s, toon("#7a4a2c"), 0, .74, -5, 2.2, .08, 1.1); for (const a of [-1, 1]) for (const b of [-1, 1]) box(s, toon("#5d3820"), a, .36, -5 + b * .45, .08, .72, .08);
  for (const [x, z] of [[-1.6, -5], [1.6, -5], [0, -6.05]]) { box(s, toon("#8a5a34"), x, .42, z, .55, .08, .55); for (const a of [-1, 1]) for (const b of [-1, 1]) box(s, toon("#5d3820"), x + a * .22, .2, z + b * .22, .06, .4, .06); }
  for (const x of [-.75, 0, .75]) { const z = x ? -5 : -5.3; add(s, CYL, toon("#fff7e2"), x, .83, z, .17, .1, .17); hideShadow(add(s, CYL, flat("#c9662b"), x, .885, z, .14, .01, .14)); }
  add(s, CYL, toon("#2a2320"), 0, H - .45, -5, .012, .8, .012); const shade = add(s, new THREE.ConeGeometry(.34, .26, 28), toon("#c8372d"), 0, H - .9, -5), bb = flat("#fff3b8"); add(s, BALL, bb, 0, H - 1.05, -5, .1, .1, .1); const gl = glow(s, "#ffb04a", .4, 0, 2.2, -4.6, 4.5, 4.5), b1 = bulb(s, "#ffcf80", 9, 0, 2.1, -5), b2 = bulb(s, "#ffd99a", 3, 0, 2.7, -2, 8);
  sign(s, "WELCOME", "#7a2a1a", "#f4e6bf", -1.3, 2.35, -D + .08, 2.2, .6, 0, 100); const fm = frame(s, 1, .9); fm.position.set(-1.3, 1.45, -D + .08);
  box(s, toon("#4f5b60"), 2.3, 1.15, -D + .08, 1.5, 2.3, .06); const dr = new THREE.Group(); dr.position.set(1.65, 1.1, -D + .13); s.add(dr); box(dr, toon("#7d8b90"), .65, 0, 0, 1.3, 2.2, .07); add(dr, new THREE.TorusGeometry(.16, .03, 8, 20), toon("#c8372d"), .65, 0, .08); hideShadow(box(s, flat("#0d1416"), 2.3, 1.1, -D + .1, 1.3, 2.2, .03)); sign(s, "PUMP ROOM", "#ffd84a", "#2a3236", 2.3, 2.55, -D + .08, 1.5, .34, 0, 92);
  const pr = flat("#4a2e1c"); for (let i = 0; i < 17; i++) { const k = i / 16, x = 2.3 * k * k * (3 - 2 * k) + (i % 2 ? .15 : -.15), z = -.5 - k * 9; if (Math.abs(x) < 1.2 && z < -4.3 && z > -5.7) continue; hideShadow(add(s, CYL, pr, x, .008, z - .07, .085, .006, .13)); hideShadow(add(s, CYL, pr, x, .008, z + .13, .066, .006, .075)); }
  const cr = new THREE.Group(); s.add(cr); for (let i = 0; i < 16; i++) { const a = i * 2.1, q = .2 + (i % 4) * .28; box(cr, flat("#2a1a10"), Math.cos(a) * q - .6, H - .06, -4.2 + Math.sin(a) * q, .42, .02, .03, 0, -a + (i % 3) * .5); }
  const water = pool(s, 0, -D / 2, W, D), sg = surge(s, 4, 1.6, 70, 3);
  return { scene: s, lift: L, update(t, o = {}) { L.update(t, { open: 0, on: ["B4"], floor: "B4", ...o }); water(t, o.water || 0, .5); sg(t, o.surge, { ry: Math.PI }); dr.rotation.y = (o.door || 0) * -1.9; cr.visible = !!o.crack; const k = o.dim ?? 1; b1.intensity = 9 * k; b2.intensity = 3 * k; gl.material.opacity = .4 * k; bb.color.set("#fff3b8").multiplyScalar(.15 + .85 * k); } };
}

export function pump() {
  const s = lit("#10191b", "#dff0e8", .85, "#bcd6d0", "#4a3a2c", 1.15, [3, 9, 4], 8), W = 9, D = 7, H = 3.8, wl = toon("#4d676a"), pipe = toon("#b5492f"), pipe2 = toon("#3f8a74");
  add(s, PLANE, toon("#fff", { map: tiles("#59666a", "#333d40", 9, 7) }), 0, 0, -D / 2, W, D, 1, -Math.PI / 2); box(s, wl, 0, H / 2, -D, W, H, .1); for (const q of [-1, 1]) box(s, wl, q * W / 2, H / 2, -D / 2, .1, H, D); box(s, toon("#33474a"), 0, H, -D / 2, W, .1, D);
  add(s, CYL, pipe, 0, 1.3, -D + .25, .62, .5, .62, Math.PI / 2); add(s, CYL, toon("#d9a441"), 0, 1.3, -D + .52, .74, .1, .74, Math.PI / 2); add(s, CYL, toon("#c9ced0"), 0, 1.3, -D + .72, .09, .4, .09, Math.PI / 2); for (let i = 0; i < 8; i++) add(s, CYL, toon("#8b7f60"), Math.cos(i * TAU / 8) * .62, 1.3 + Math.sin(i * TAU / 8) * .62, -D + .59, .05, .05, .05, Math.PI / 2);
  for (const q of [-1, 1]) { add(s, CYL, pipe, q * 1.9, 1.3, -D + .25, .34, 2.6, .34, 0, 0, Math.PI / 2); add(s, CYL, pipe2, q * 3.2, H / 2, -D + .35, .28, H, .28); } add(s, CYL, pipe2, 0, 3.3, -D + .35, .2, W, .2, 0, 0, Math.PI / 2);
  sign(s, "FLOOD GATE", "#ffd84a", "#2a3236", 0, 2.62, -D + .1, 2.6, .5, 0, 96);
  const gm = tex(256, 256, c => { c.fillStyle = "#fffdf4"; c.beginPath(); c.arc(128, 128, 120, 0, TAU); c.fill(); c.lineWidth = 26; for (const [a, b, k] of [[.75, 1.25, "#3f9a5a"], [1.25, 1.75, "#f2b233"], [1.75, 2.25, "#d2342b"]]) { c.strokeStyle = k; c.beginPath(); c.arc(128, 128, 88, a * Math.PI, b * Math.PI); c.stroke(); } });
  add(s, CYL, toon("#2a3236"), 1.75, 2.3, -D + .2, .36, .1, .36, Math.PI / 2); hideShadow(add(s, new THREE.CircleGeometry(.32, 32), flat("#fff", { map: gm }), 1.75, 2.3, -D + .26)); const nd = new THREE.Group(); nd.position.set(1.75, 2.3, -D + .28); s.add(nd); hideShadow(box(nd, flat("#17131a"), 0, .1, 0, .03, .24, .01));
  // Picture instructions: wheel on, turn, water goes down.
  hideShadow(add(s, PLANE, flat("#fff", { map: tex(900, 360, (c, w, h) => { c.fillStyle = "#f4e6bf"; c.fillRect(0, 0, w, h); c.strokeStyle = "#17131a"; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12);
    const wheel = (x, y, r) => { c.strokeStyle = "#c8372d"; c.lineWidth = 15; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - Math.cos(i * TAU / 6) * r, y - Math.sin(i * TAU / 6) * r); c.lineTo(x + Math.cos(i * TAU / 6) * r, y + Math.sin(i * TAU / 6) * r); c.stroke(); } }; const arrow = (x0, y0, x1, y1) => { const a = Math.atan2(y1 - y0, x1 - x0); c.strokeStyle = c.fillStyle = "#17131a"; c.lineWidth = 14; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.beginPath(); c.moveTo(x1 + 26 * Math.cos(a), y1 + 26 * Math.sin(a)); c.lineTo(x1 + 24 * Math.cos(a + 2.2), y1 + 24 * Math.sin(a + 2.2)); c.lineTo(x1 + 24 * Math.cos(a - 2.2), y1 + 24 * Math.sin(a - 2.2)); c.fill(); };
    c.fillStyle = "#6a7a80"; c.fillRect(50, 150, 26, 60); c.fillRect(76, 170, 60, 20); wheel(200, 180, 62); arrow(290, 180, 340, 180); wheel(470, 180, 76); c.strokeStyle = "#17131a"; c.lineWidth = 12; c.beginPath(); c.arc(470, 180, 112, -2.4, -.5); c.stroke(); arrow(563, 118, 572, 138); arrow(610, 180, 660, 180); c.strokeStyle = "#17131a"; c.lineWidth = 8; c.strokeRect(710, 80, 140, 200); c.fillStyle = "#8a6a40"; c.fillRect(714, 220, 132, 56); arrow(780, 110, 780, 180); }) }), -3, 1.75, -D + .78, 2.2, .88));
  // Ladder to the manhole above.
  const ld = toon("#d9a441"); for (const q of [-1, 1]) box(s, ld, 3.1 + q * .26, H / 2, -4.2, .06, H, .06); for (let i = 0; i < 12; i++) box(s, ld, 3.1, .25 + i * .31, -4.2, .52, .05, .05); add(s, CYL, flat("#0a0e10"), 3.1, H - .06, -3.85, .55, .03, .55);
  for (const x of [-2.6, 2.6]) { box(s, flat("#fff3cf"), x, H - .1, -2.6, 1.2, .05, .3); } const red = bulb(s, "#ff3a2a", 0, 0, 3.3, -4, 12), mn = bulb(s, "#ffe9c0", 4, 0, 3, -3.4, 10);
  const water = pool(s, 0, -D / 2, W, D), wheel = makeWheel(); s.add(wheel); wheel.position.set(0, 1.3, -D + .92); const jet = cascade(s, 3.66, -3.75, .24, .16, 26, ["#b79a68", "#d9c79c"]);
  const vortex = new THREE.Group(); s.add(vortex); for (let i = 0; i < 5; i++) hideShadow(add(vortex, new THREE.TorusGeometry(.35 + i * .42, .05, 6, 40, 4.6), flat(i % 2 ? "#e9dfc6" : "#b79a68"), 0, 0, 0, 1, 1, .5, Math.PI / 2, 0, i * 1.3));
  return { scene: s, spin: () => wheel, update(t, o = {}) { const y = o.water || 0; water(t, y, .5); wheel.visible = o.wheel !== undefined; wheel.rotation.z = o.wheel || 0; nd.rotation.z = lerp(1.9, -1.9, o.gauge ?? .5); const a = o.alarm ? .5 + .5 * Math.sin(t * 7) : 0; red.intensity = a * 9; mn.intensity = 4 * (1 - .4 * a) * (o.light ?? 1);
    jet(t, o.leak ? H - .05 : undefined, Math.max(0, y)); vortex.visible = !!o.vortex; vortex.position.set(0, y + .03, -3.2); vortex.rotation.y = t * 5; vortex.scale.setScalar(.6 + .4 * (o.vortex || 0)); } };
}
export function makeWheel() { const g = new THREE.Group(), m = toon("#c8372d"); add(g, new THREE.TorusGeometry(.42, .045, 10, 40), m); for (let i = 0; i < 3; i++) box(g, m, 0, 0, 0, .8, .06, .05, 0, 0, i * TAU / 6); add(g, CYL, toon("#d9a441"), 0, 0, 0, .1, .12, .1, Math.PI / 2); return g; }

// --- building cross-section --------------------------------------------------------------------
export const FY = { R: 12, G: 0, B1: -4, B2: -8, B3: -12, B4: -16 };
export function section() {
  const s = lit("#3a2a20", "#fff1d6", 1.5, "#dfeaf0", "#8f7a5c", 1.25, [6, 16, 18], 26), earth = toon("#6b4630"), slab = toon("#d8cbb0"), X = 11;
  hideShadow(add(s, PLANE, flat("#9fb0b4"), 0, 22, -8, 90, 44)).layers.set(1);
  for (const q of [-1, 1]) { box(s, earth, q * (X + 15), -12, 0, 30, 24, 5); box(s, slab, q * X, -8, 0, .5, 24, 5); } box(s, earth, 0, -23, 0, 90, 13.4, 5.2);
  for (let i = 0; i < 40; i++) { const q = i % 2 ? 1 : -1; hideShadow(add(s, BALL, toon(i % 3 ? "#7d5439" : "#54362a"), q * (X + 1.5 + (i * 7 % 23) * .6), -1 - (i * 5 % 19), 2.5, .3 + (i % 4) * .14, .22, .1)); }
  const col = { G: "#2c565a", B1: "#7f8d8c", B2: "#8a7690", B3: "#1b262b", B4: "#c9a77a" }, lv = {}, str = toon("#6b4a2a", { transparent: true, opacity: .9 }), skin = flat("#e9dfc6");
  for (const f of ["G", "B1", "B2", "B3", "B4"]) { const y = FY[f]; for (const q of [-1, 1]) { box(s, toon(col[f]), q * 6.3, y + 2, -2.2, 9, 4, .2); box(s, slab, q * 6.3, y - .1, 0, 9.2, .3, 4.6);
      const w = hideShadow(box(s, str, q * 6.3, 0, .1, 9, 1, 4.2)), e = hideShadow(box(s, skin, q * 6.3, 0, 2.22, 9, .12, .06)); (lv[f] ||= []).push([w, e, y]); }
    sign(s, f, "#fff", "#2a3236", -9.3, y + 3, -2.05, 1.3, .9, 0, 110); if (f !== "B3") for (const q of [-1, 1]) box(s, flat("#fff3cf"), q * 6, y + 3.75, -.4, 2, .08, .8); }
  box(s, slab, 0, FY.B4 - .1, 0, 3.6, .3, 4.6); box(s, toon("#2b3336"), 0, -2, -2.3, 3.4, 30, .1);
  for (const [c, x] of [["#b9433a", 4.4], ["#3d78c2", 8.3], ["#e0b23a", -5.6]]) { const m = car(c); m.position.set(x, FY.B1, -.6); m.rotation.y = Math.PI / 2; s.add(m); } for (let i = 0; i < 7; i++) box(s, toon(i % 2 ? "#b5824e" : "#8a5a34"), 4 + (i % 4) * 1.5 - (i > 3 ? 11 : 0), FY.B2 + .6 + (i % 3 === 0 ? .1 : 0), -.8, 1.2, 1.2, 1.2, 0, i * .3);
  box(s, toon("#7a4a2c"), 5, FY.B4 + .74, -.5, 2.2, .08, 1); for (const q of [-.9, .9]) box(s, toon("#5d3820"), 5 + q, FY.B4 + .36, -.5, .1, .72, .8); box(s, toon("#2f7f86"), 8.6, FY.B4 + .5, -.8, 2.4, .3, 1.2); const wh = makeWheel(); wh.position.set(-7, FY.B4 + 1.4, -1.6); add(s, CYL, toon("#b5492f"), -7, FY.B4 + 1.4, -2, .7, .5, .7, Math.PI / 2); s.add(wh); add(s, CYL, toon("#3f8a74"), -9.2, FY.B4 + 2, -1.6, .3, 4, .3);
  // Tower above ground and the flooded street on both sides.
  const gl = tex(256, 256, (c, q) => { c.fillStyle = "#3f7f8f"; c.fillRect(0, 0, q, q); c.fillStyle = "#6fb0b8"; c.beginPath(); c.moveTo(130, 0); c.lineTo(205, 0); c.lineTo(95, q); c.lineTo(20, q); c.fill(); c.strokeStyle = "#e9e4d2"; c.lineWidth = 16; c.strokeRect(0, 0, q, q); }, 4, 4);
  for (const q of [-1, 1]) { box(s, toon("#fff", { map: gl }), q * 6.4, 12, -.4, 9.4, 15.6, 4); } const st = [-1, 1].map(q => [hideShadow(box(s, str, q * (X + 15.2), 0, .2, 30, 1, 4.8)), hideShadow(box(s, skin, q * (X + 15.2), 0, 2.64, 30, .16, .06))]);
  const cab = new THREE.Group(); s.add(cab); const wall = toon("#fff", { map: mint() }); box(cab, wall, 0, 1.35, -1.9, 3, 2.7, .1); box(cab, toon("#a9762c"), 0, -.06, -.4, 3.2, .16, 3); box(cab, toon("#a9762c"), 0, 2.76, -.4, 3.2, .16, 3); for (const q of [-1, 1]) box(cab, toon("#d9a441"), q * 1.55, 1.35, -.4, .1, 2.7, 3); box(cab, flat("#fff6c9"), 0, 2.64, -.4, 1.8, .06, 1.4); const lt = bulb(s, "#ffedb8", 3, 0, 0, 1, 6); const cable = box(s, toon("#17151a"), 0, 0, -.4, .1, 1, .1), cb2 = box(cab, toon("#17151a"), 0, 3.3, -.4, .1, 1, .1, 0, 0, .25);
  const wcol = hideShadow(box(s, str, 0, 0, .1, 3.3, 1, 4)), wtop = hideShadow(box(s, skin, 0, 0, 2.2, 3.3, .12, .06)), fall = cascade(s, 0, 0, 1.45, 1.2, 46);
  const eyes = new THREE.Group(); s.add(eyes); eyes.position.set(4.6, FY.B3 + 1.64, 0); for (const q of [-1, 1]) hideShadow(add(eyes, BALL, flat("#ffe08a"), q * .09, 0, .2, .04, .05, .02));
  // o: cab y, lv per floor 0..1, street depth, shaft: water column height from the bottom, fall: [top, bottom]
  return { scene: s, update(t, o = {}) { cab.position.y = o.cab ?? 0; lt.position.y = cab.position.y + 2.2; lt.intensity = 3 * (o.light ?? 1); cable.visible = !o.snap; cb2.visible = !!o.snap; const ct = 26; cable.position.y = (cab.position.y + 2.8 + ct) / 2; cable.scale.y = ct - cab.position.y - 2.8;
    for (const f in lv) for (const [w, e, y] of lv[f]) { const k = clamp((o.lv || {})[f] || 0, 0, 1) * 3.8; w.visible = e.visible = k > .02; w.scale.y = k; w.position.y = y + k / 2; e.position.y = y + k; }
    const d = o.street ?? 3; for (const [w, e] of st) { w.visible = e.visible = d > .05; w.scale.y = d; w.position.y = d / 2; e.position.y = d + .05 * Math.sin(t * 3); }
    const c = o.shaft || 0; wcol.visible = wtop.visible = c > .05; wcol.scale.y = c; wcol.position.y = FY.B4 + c / 2; wtop.position.y = FY.B4 + c;
    fall(t, o.fall ? o.fall[0] : undefined, o.fall ? o.fall[1] : 0);
    eyes.visible = !!o.eyes; wh.visible = !!o.wheel; wh.rotation.z = o.wheel || 0; } };
}

export function roof() {
  const s = lit("#ffd9a0", "#fff0cc", 2.3, "#ffe6c4", "#9a7a62", 1.15, [-10, 11, -22], 16), sky = hideShadow(add(s, BALL, flat("#fff", { side: THREE.BackSide, map: vgrad([[0, "#4f86b0"], [.28, "#8fbccb"], [.42, "#ffd08a"], [.5, "#ffb25e"], [1, "#ffb25e"]]) }), 0, 0, 0, 190, 190, 190)); sky.layers.set(1);
  const sun = hideShadow(add(s, new THREE.CircleGeometry(11, 48), flat("#fff6d8"), -14, 9, -150)); sun.layers.set(1); const sg = glow(s, "#ffcf70", .9, -14, 9, -146, 110, 110);
  const w = waterMat(); w.fragmentShader = w.fragmentShader.replace("gl_FragColor = vec4(c,1.);", "c = mix(c*1.5, vec3(.95,.62,.3), .32); gl_FragColor = vec4(c,1.);"); const sea = hideShadow(add(s, PLANE, w, 0, -20, -60, 360, 300, 1, -Math.PI / 2));
  const glass = k => tex(256, 256, (c, q) => { c.fillStyle = ["#d9bf94", "#c99a7c", "#e0cba4", "#b9a58c"][k]; c.fillRect(0, 0, q, q); c.fillStyle = "#8a6a55"; c.fillRect(44, 40, 168, 176); c.fillStyle = ["#3f6f80", "#5a5a78", "#4f7f86", "#47707a"][k]; c.fillRect(56, 52, 144, 152); c.fillStyle = "#ffd88e"; c.beginPath(); c.moveTo(150, 52); c.lineTo(188, 52); c.lineTo(112, 204); c.lineTo(74, 204); c.fill(); c.fillStyle = "#8a6a55"; c.fillRect(122, 52, 12, 152); }, 5, 11);
  const r = createRng("city"); for (let i = 0; i < 46; i++) { const a = (i / 46 - .5) * 3.3, d = 26 + r() * 62, x = Math.sin(a) * d, z = -8 - Math.cos(a) * d, h = 16 + r() * 15, q = 7 + r() * 5; box(s, toon("#fff", { map: glass(i % 4) }), x, -32 + h / 2 + 8, z, q, h + 8, q); box(s, toon("#d8cbb0"), x, -32 + h + 12.2, z, q + .5, .6, q + .5); }
  // Neighbours waving from the closest roofs.
  const near = [[-13, -19, -3.4], [12, -21, -2.6], [-1, -27, -5]], folk = []; near.forEach(([x, z, y], k) => { box(s, toon("#fff", { map: glass((k + 1) % 4) }), x, y - 15, z, 9, 30, 8); box(s, toon("#d8cbb0"), x, y, z, 9.5, .3, 8.5); for (let i = 0; i < 5; i++) { const poses = [.25, .9].map(e => { const p = person({ coat: ["#e2557f", "#3d78c2", "#5a9a55", "#e8883a", "#f3efe4"][(i + k) % 5], run: 1, armL: 2.4 + e * .5, armR: 2.9 - e * .5, long: i % 3 === 0, mood: .8 }); p.position.set(x - 3 + i * 1.5, y + .15, z + 3); s.add(p); return p; }); folk.push(poses); } });
  box(s, toon("#b9ab92"), 0, -.25, -1, 16, .5, 16); for (const q of [-1, 1]) { box(s, toon("#e8dcc4"), q * 8, .4, -1, .4, .9, 16.4); } box(s, toon("#e8dcc4"), 0, .25, -9, 16.4, .6, .4);
  const L = lift(s), hs = toon("#d98a5a"); wallHole(s, hs, 4.4, 3.1); for (const q of [-1, 1]) box(s, hs, q * 2.15, 1.55, 1.25, .1, 3.1, 2.6); box(s, toon("#a9762c"), 0, 3.15, 1.25, 4.8, .14, 2.9); sign(s, "ROOF", "#fff", "#2a3236", -1.62, 2.1, -.1, .8, .34, Math.PI, 110);
  add(s, CYL, toon("#8fb0b4"), 5.6, 1.5, 3.2, 1.2, 2, 1.2); for (let i = 0; i < 4; i++) box(s, toon("#5d6b70"), 5.6 + (i % 2 ? .8 : -.8), .25, 3.2 + (i > 1 ? .8 : -.8), .12, .7, .12); for (let i = 0; i < 3; i++) box(s, toon("#e4e6e2"), -6.4, .5, -1 + i * 1.7, 1, 1, 1.2);
  const birds = Array.from({ length: 7 }, () => { const g = new THREE.Group(); for (const q of [-1, 1]) { const m = box(g, flat("#3a3038"), q * .35, 0, 0, .75, .05, .16); m.userData.q = q; } s.add(g); return g; });
  return { scene: s, lift: L, update(t, o = {}) { L.update(t, { open: 1, on: "all", floor: "R", ...o }); w.uniforms.t.value = t * .4; sea.position.y = o.sea ?? -9; folk.forEach((p, i) => p.forEach((m, j) => { m.visible = (Math.floor(t * 4 + i * .7) % 2) === j; })); birds.forEach((b, i) => { b.position.set(-30 + ((t * 3.2 + i * 2.3) % 60), 9 + (i % 3) * 1.3 + Math.sin(t + i), -34 - (i % 4) * 2.5); b.children.forEach(m => { m.rotation.z = m.userData.q * .6 * Math.sin(t * 9 + i); }); }); sg.material.opacity = .9; } };
}

// First-person hands and full-body characters.
import * as THREE from "three";
import { V, toon, flat, add, sdf as rawSdf, box, BALL } from "./toon.js";
// Stick figures are the default cast; ?cast=human brings the first design back.
export const STICK = new URLSearchParams(location.search).get("cast") !== "human";
const SKIN = "#e9a87c", LINE = "#26212b", SCARF = "#f2b705";
const skin = c => toon(c || SKIN);
const cache = new Map();
const once = (key, f) => cache.get(key) || (cache.set(key, f()), cache.get(key));

// Identical limbs are shared between characters and run phases.
export const sdf = (...a) => once(JSON.stringify(a), () => rawSdf(...a));

// Right hand: fingers along -z, palm facing -y, thumb towards -x. Units are metres.
const CURL = { fist: [[1.25, 1.5, 1], [1.3, 1.5, 1], [1.3, 1.5, 1], [1.35, 1.5, 1]],
  open: [[.12, .2, .15], [.08, .18, .12], [.12, .2, .15], [.2, .25, .2]],
  point: [[-.04, .06, .05], [1.25, 1.5, 1], [1.3, 1.5, 1], [1.35, 1.5, 1]] };
function handGeo(pose) {
  const p = [];
  for (let i = 0; i < 4; i++) p.push([-.032 + i * .0215, 0, -.04, -.024 + i * .016, -.002, .04, .0165, .019]);
  p.push([0, -.002, .04, 0, 0, .13, .026, .029]);
  CURL[pose].forEach((c, i) => {
    let x = -.034 + i * .0225, y = .002, z = -.046, a = 0;
    const s = [.95, 1.05, 1, .8][i], fan = pose === "open" ? (i - 1.4) * .12 : 0;
    [.043, .029, .022].forEach((l, j) => {
      a += c[j];
      const q = [x + Math.sin(fan) * l * s, y - Math.sin(a) * l * s, z - Math.cos(a) * l * s];
      p.push([x, y, z, ...q, .0118 - j * .001, .011 - j * .001]);
      [x, y, z] = q;
    });
  });
  if (pose === "open") p.push([-.03, -.004, .025, -.066, -.008, -.012, .0165, .0135], [-.066, -.008, -.012, -.08, -.01, -.045, .013, .0105]);
  else p.push([-.03, -.008, .025, -.05, -.028, -.02, .0165, .0135], [-.05, -.028, -.02, -.018, -.045, -.052, .013, .011]);
  return sdf(p, .0036, .009);
}
function stickHandGeo(pose) {
  const p = [[0, 0, .78, 0, 0, .03, .03, .021]];
  if (pose === "fist") p.push([-.014, -.006, -.012, .016, -.006, -.012, .043, .041], [-.03, -.02, .01, -.034, -.034, -.034, .0135, .0125]);
  else {
    p.push([-.012, 0, .005, .012, 0, .005, .025, .025]);
    CURL[pose].forEach((c, i) => {
      if (pose === "point" && i) { p.push([-.01 + i * .013, -.004, -.02, -.01 + i * .013, -.03, -.03, .014, .014]); return; }
      const fan = pose === "open" ? (i - 1.5) * .3 : 0, s = [.95, 1.08, 1.02, .85][i];
      let x = pose === "point" ? -.034 : -.02 + i * .0135, y = 0, z = -.01, a = 0;
      [.055, .045, .036].forEach((l, j) => { a += c[j]; const q = [x + Math.sin(fan) * l * s, y - Math.sin(a) * l * s, z - Math.cos(a) * Math.cos(fan) * l * s]; p.push([x, y, z, ...q, .0108, .0104]); [x, y, z] = q; });
    });
    p.push([-.012, 0, .012, -.052, -.008, -.012, .0115, .011], [-.052, -.008, -.012, -.074, -.01, -.046, .011, .0105]);
  }
  return sdf(p, .0036, .007);
}
export function arm(pose, right = true, coat = SCARF) {
  const g = new THREE.Group();
  if (STICK) {
    add(g, once("s" + pose, () => stickHandGeo(pose)), flat(LINE));
    add(g, sdf([[0, 0, .1, 0, 0, .15, .036, .038]], .005, .01), toon(coat)); // wristband matches the scarf
    if (!right) g.scale.x = -1;
    return g;
  }
  add(g, once("h" + pose, () => handGeo(pose)), skin());
  if (pose === "point") add(g, BALL, toon("#f7cdb0"), -.0345, .0085, -.134, .0062, .003, .008, .1);
  add(g, once("cuff", () => sdf([[0, 0, .105, 0, 0, .125, .043, .045]], .006, .01)), toon("#1f7a78"));
  add(g, once("slv", () => sdf([[0, 0, .15, .01, -.01, .36, .045, .062], [.01, -.01, .36, .03, -.03, .75, .062, .085]], .009, .03)), toon(coat));
  add(g, once("band", () => sdf([[.004, -.004, .245, .005, -.005, .262, .056, .058]], .007, .01)), toon("#e8eef0"));
  if (!right) g.scale.x = -1;
  return g;
}

// Full-body character facing +z, feet at y = 0. Joint angles in radians.
function stick(o) {
  const { coat = "#f2b705", hair = "#1d1a22", bag, long, cap, dark, rain, run, armL = .12, armR = .12, elbow = .15, legL = 0, legR = 0, kneeL = 0, kneeR = 0, mood = 0 } = o;
  const g = new THREE.Group(), R = .014, r = .034, ln = flat(LINE), limbs = [[0, 1.42, 0, 0, .84, 0, r, r]];
  for (const [s, a, k] of [[-1, legL, kneeL], [1, legR, kneeR]]) {
    const out = run ? .03 : .1, K = [s * out, .84 - Math.cos(a) * .4, Math.sin(a) * .4], b = a - k;
    const F = [s * out * 1.7, K[1] - Math.cos(b) * .4, K[2] + Math.sin(b) * .4];
    limbs.push([0, .84, 0, ...K, r, r], [...K, ...F, r, r], [...F, F[0] + s * .02, F[1] - .005, F[2] + .1, r, r]);
  }
  for (const [s, a] of [[-1, armL], [1, armR]]) {
    const out = run ? .25 : a + .28, sw = run ? a : 0, w = sw + (run ? 1.3 : elbow);
    const E = [s * Math.sin(out) * .3, 1.3 - Math.cos(sw) * Math.cos(out) * .28, Math.sin(sw) * .28];
    const H = [E[0] + s * Math.sin(out) * .12, E[1] - Math.cos(w) * .28, E[2] + Math.sin(w) * .28];
    limbs.push([0, 1.3, 0, ...E, r, r], [...E, ...H, r, r], [...H, ...H.map(v => v + .001), .05, .05]);
  }
  add(g, sdf(limbs, R, .02), ln);
  const hd = new THREE.Group(); hd.position.set(0, 1.64, .01); g.add(hd); g.head = hd;
  add(hd, BALL, toon(dark ? LINE : "#fffaf0"), 0, 0, 0, .215, .215, .2);
  if (dark) for (const s of [-1, 1]) add(hd, BALL, flat(o.eyes || "#ffd27a"), s * .075, .02, .186, .022, .022, .012);
  else {
    for (const s of [-1, 1]) { add(hd, BALL, flat("#17131a"), s * .075, .02, .183, .021, .033 + mood * .006, .014); box(hd, flat("#17131a"), s * .078, .098 + mood * .012, .168, .07, .014, .016, -.45, 0, s * (-.08 + mood * .3)); }
    add(hd, BALL, flat("#17131a"), 0, -.085, .176, .036 - mood * .008, .009 + mood * .02, .012);
  }
  if (long) add(hd, sdf([[0, .05, -.035, 0, .055, -.035, .205, .205], [0, .12, -.2, 0, .1, -.29, .05, .065], [0, .1, -.29, .02, -.2, -.33, .065, .03]], .016, .03), toon(hair));
  if (cap) { add(hd, sdf([[0, .07, -.01, 0, .09, -.01, .225, .22]], .018, .02, .09), toon(cap)); box(hd, toon(cap), 0, .1, .23, .27, .024, .17, .16); }
  // The scarf is the one piece of clothing, so it carries each character's colour.
  const sc = toon(coat), tail = run ? [[.02, 1.4, -.09, .05, 1.37, -.34, .045, .05], [.05, 1.37, -.34, .02, 1.42, -.56, .05, .055]] : [[.07, 1.38, .08, .1, 1.08, .09, .042, .055]];
  add(g, sdf([[-.06, 1.41, .03, .06, 1.41, .03, .062, .062], [-.06, 1.41, -.03, .06, 1.41, -.03, .062, .062], ...tail], R, .03), sc);
  if (bag) { add(g, sdf([[-.07, 1.24, -.16, .07, 1.24, -.16, .1, .1], [-.07, 1, -.17, .07, 1, -.17, .11, .11]], .018, .08), toon(bag)); }
  return g;
}
export function person(o = {}) {
  if (STICK) return stick(o);
  const { coat = "#f2b705", trim = "#1f7a78", legs = "#33415c", shoe = "#1f7a78", hair = "#1d1a22", bag, long, cap, dark, rain,
    armL = .12, armR = .12, elbow = .15, legL = 0, legR = 0, kneeL = 0, kneeR = 0, tone, mood = 0 } = o;
  const g = new THREE.Group(), R = .021, M = c => dark ? toon(dark) : toon(c);
  const sweep = o.run ? 1 : 0;
  const leg = (s, a, k) => {
    const hx = s * .1, ky = .86 - Math.cos(a) * .36, kz = Math.sin(a) * .36, b = a - k;
    const fy = ky - Math.cos(b) * .36, fz = kz - Math.sin(b) * .36 * -1;
    add(g, sdf([[hx, .86, 0, hx, ky, kz, .098, .078], [hx, ky, kz, hx, fy, fz, .078, .066]], R, .03), M(legs));
    add(g, sdf([[hx, fy + .06, fz, hx, fy - .06, fz, .082, .08], [hx, fy - .075, fz, hx + s * .015, fy - .08, fz + .13, .068, .062]], R * .8, .04), M(shoe));
  };
  leg(-1, legL, kneeL); leg(1, legR, kneeR);
  add(g, sdf(rain ? [[0, 1.33, 0, 0, .66, 0, .17, .25], [-.13, 1.36, 0, .13, 1.36, 0, .085, .085]]
    : [[0, 1.32, 0, 0, .86, 0, .165, .175], [-.13, 1.36, 0, .13, 1.36, 0, .085, .085]], R, .06, rain ? .64 : .85), M(coat));
  const limb = (s, a) => {
    const sx = s * .215, out = sweep ? .1 : a, sw = sweep ? a : 0;
    const e = [sx + s * Math.sin(out) * .26, 1.36 - Math.cos(sw) * .26, Math.sin(sw) * .26];
    const w = sw + (sweep ? 1.3 : elbow), h = [e[0] + s * Math.sin(out) * .1, e[1] - Math.cos(w) * .24, e[2] + Math.sin(w) * .24];
    add(g, sdf([[sx, 1.36, 0, ...e, .078, .07], [...e, ...h, .07, .066]], R, .03), M(coat));
    const d = V(...h).sub(V(...e)).normalize(), q = V(...h).addScaledVector(d, .08);
    add(g, sdf([[...h, q.x, q.y, q.z, .042, .056]], R * .7, .02), M(tone || SKIN));
  };
  limb(-1, armL); limb(1, armR);
  // Head: slightly oversized, the way the hands and streets are slightly caricatured.
  const hd = new THREE.Group(); hd.position.set(0, 1.66, .01); g.add(hd); g.head = hd;
  add(g, sdf([[0, 1.4, 0, 0, 1.54, 0, .062, .06]], R, .02), M(tone || SKIN));
  add(hd, sdf([[0, .05, 0, 0, .05, .001, .162, .162], [0, -.055, .03, 0, -.055, .031, .118, .118]], .016, .08), M(tone || SKIN));
  for (const s of [-1, 1]) add(hd, BALL, M(tone || SKIN), s * .158, .01, 0, .026, .042, .03);
  const hp = cap ? [[-.05, .03, -.045, .05, .03, -.045, .135, .135]] : [[-.05, .1, -.035, .05, .1, -.035, .16, .16], [-.1, .165, .07, .06, .19, .08, .05, .06], [.05, .185, .08, .12, .14, .06, .055, .045]];
  if (long) hp.push([-.12, .08, -.06, -.13, -.2, -.05, .07, .05], [.12, .08, -.06, .13, -.2, -.05, .07, .05], [0, .05, -.11, 0, -.22, -.09, .1, .09]);
  add(hd, sdf(hp, .016, .035), M(hair));
  if (cap) { add(hd, sdf([[0, .1, -.015, 0, .15, -.015, .186, .18]], .018, .02, .1), M(cap)); box(hd, M(cap), 0, .115, .2, .24, .02, .16, .18); }
  if (!dark) {
    for (const s of [-1, 1]) {
      add(hd, BALL, flat("#fffdf6"), s * .062, .022, .137, .034, .038 + mood * .008, .018);
      add(hd, BALL, flat("#1a1418"), s * .06, .02, .151, .016, .021, .01);
      add(hd, BALL, flat("#ffffff"), s * .06 + .006, .028, .1605, .005, .006, .003);
      box(hd, flat(hair), s * .064, .083 + mood * .012, .143, .058, .012, .02, 0, 0, s * (-.1 - mood * -.35));
    }
    add(hd, BALL, M(tone || SKIN), 0, -.022, .16, .019, .017, .022);
    add(hd, BALL, flat("#7a2a2a"), 0, -.083, .141, .03 - mood * .008, .006 + mood * .013, .012);
  } else if (o.eyes) for (const s of [-1, 1]) add(hd, BALL, flat(o.eyes), s * .06, .02, .15, .016, .016, .01);
  if (rain) {
    add(g, sdf([[-.12, 1.47, -.05, 0, 1.45, -.14, .055, .075], [0, 1.45, -.14, .12, 1.47, -.05, .075, .055]], R, .04), M(coat));
    box(g, M(trim), 0, 1.13, .195, .026, .5, .03, -.08);
    for (const y of [.98, 1.12, 1.26]) add(g, BALL, M("#e8eef0"), 0, y, .225 - (y - .98) * .1, .017, .017, .012);
    for (const s of [-1, 1]) box(g, M(trim), s * .125, .9, .19, .11, .025, .05, 0, s * .45);
  }
  if (bag) {
    add(g, sdf([[-.07, 1.3, -.22, .07, 1.3, -.22, .1, .1], [-.07, 1.02, -.23, .07, 1.02, -.23, .11, .11]], R, .08), M(bag));
    for (const s of [-1, 1]) add(g, sdf([[s * .12, 1.43, .02, s * .12, 1.33, .165, .03, .03], [s * .12, 1.33, .165, s * .13, 1.04, rain ? .2 : .165, .03, .028]], .014, .02), M(bag));
  }
  return g;
}

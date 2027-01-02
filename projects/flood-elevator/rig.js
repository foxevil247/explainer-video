// Poseable stick figure: joint targets in, two-bone IK out. Everything is a pure function of its pose.
import * as THREE from "three";
import { V, toon, flat, add, box, BALL, CYL } from "./toon.js";
import { sdf } from "./cast.js";
import { clamp, lerp } from "/core/runtime/motion.js";
const LINE = "#26212b", INK = "#17131a", Y = V(0, 1, 0), R = .038;

// Body frame: faces +z. "a" limbs sit at -x, "b" limbs at +x. Hands are relative to the shoulders.
export const REST = { h: .84, lean: 0, roll: 0, rx: 0, y: 0, a: [-.2, -.5, .06], b: [.2, -.5, .06], fa: [-.12, 0, 0], fb: [.12, 0, 0], hp: 0, hy: 0, hr: 0, brow: 0, eye: 1, mouth: 0, smile: 0, wind: 0 };
export const mix = (p, q, k) => { const o = {}; for (const i in REST) { const a = p[i] ?? REST[i], b = q[i] ?? REST[i]; o[i] = Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], k)) : lerp(a, b, k); } return o; };
const S = Math.sin, C = Math.cos, PI = Math.PI;
const FEAR = { brow: 1, eye: 1.3, mouth: .7 };
export const POSE = {
  stand: t => ({ ...REST, h: .835 + .006 * S(t * 2.4), hp: .02 * S(t * 1.2) }),
  run: d => { const p = d / 2.3 * 2 * PI, s = S(p), c = C(p); return { ...REST, h: .78 + .05 * Math.abs(c), lean: .3, wind: 1, hp: -.12, a: [-.14, -.3 + .1 * s, .16 - .34 * s], b: [.14, -.3 - .1 * s, .16 + .34 * s],
    fa: [-.07, Math.max(0, c) * .34, .46 * s], fb: [.07, Math.max(0, -c) * .34, -.46 * s], brow: .8, eye: 1.15, mouth: .55 }; },
  walk: d => { const p = d / 1.25 * 2 * PI, s = S(p), c = C(p); return { ...REST, h: .815 + .02 * Math.abs(c), lean: .06, wind: .12, a: [-.18, -.5, -.2 * s], b: [.18, -.5, .2 * s], fa: [-.08, Math.max(0, c) * .11, .27 * s], fb: [.08, Math.max(0, -c) * .11, -.27 * s] }; },
  wade: d => { const q = POSE.walk(d); return { ...q, lean: .2, a: [-.42, -.1 + q.a[2] * .3, .1], b: [.42, -.1 + q.b[2] * .3, .1], brow: .8, mouth: .3 }; },
  pant: t => ({ ...REST, h: .74, lean: .75, a: [-.1, -.5, .12], b: [.1, -.5, .12], fa: [-.19, 0, .06], fb: [.19, 0, .06], hp: -.35 + .1 * S(t * 7), mouth: .5 + .25 * S(t * 7), brow: .6 }),
  panic: t => ({ ...REST, h: .8 + .03 * Math.abs(S(t * 11)), a: [-.25 + .05 * S(t * 19), .36, .08 * S(t * 17)], b: [.25 + .05 * S(t * 21), .36, .08 * C(t * 18)], ...FEAR, mouth: 1, hy: .25 * S(t * 9) }),
  cower: t => ({ ...REST, h: .6, lean: .3, a: [-.06, .06, .28], b: [.06, .06, .28], fa: [-.13, 0, .03], ...FEAR, hp: .12, roll: .025 * S(t * 31) }),
  sit: t => ({ ...REST, h: .5, a: [-.12, -.36, .26], b: [.12, -.36, .26], fa: [-.12, 0, .4], fb: [.12, 0, .4], hp: .04 * S(t * 1.6) }),
  fallen: t => ({ ...REST, h: .2, lean: 1.05, a: [-.24, -.3, .26], b: [.24, -.34, .22], fa: [-.12, .03, -.74], fb: [.12, .03, -.7], ...FEAR, hp: -.85 + .04 * S(t * 8) }),
  kneel: t => ({ ...REST, h: .46, lean: .3, fa: [-.12, .02, -.34], fb: [.12, 0, .3], a: [-.14, -.42, .26], b: [.14, -.42, .26], hp: .1 + .03 * S(t * 2) }),
  push: t => ({ ...REST, h: .7, lean: .55, a: [-.13, .08 + .01 * S(t * 30), .5], b: [.13, .08, .5], fa: [-.1, 0, -.5], fb: [.1, 0, -.1], hp: -.2, brow: -.9, mouth: .35, roll: .02 * S(t * 26) }),
  climb: d => { const p = d / .6 * PI, s = S(p); return { ...REST, lean: .08, a: [-.17, .3 + .2 * s, .3], b: [.17, .3 - .2 * s, .3], fa: [-.13, .18 - .16 * s, .22], fb: [.13, .18 + .16 * s, .22], h: .82, hp: -.4, brow: .3 }; },
  swim: t => { const p = t * 5; return { ...REST, rx: 1.25, a: [-.3 - .16 * S(p * .6), .2 + .2 * C(p * .6), .05], b: [.3 + .16 * S(p * .6), .2 + .2 * C(p * .6), .05], fa: [-.08, .04, .17 * S(p * 1.6)], fb: [.08, .04, -.17 * S(p * 1.6)], hp: -.9, eye: 1.2, wind: .8 }; },
  cheer: t => ({ ...REST, h: .8 + .05 * Math.abs(S(t * 8)), y: .16 * Math.abs(S(t * 8)), a: [-.24, .48, .02], b: [.24, .48, .02], smile: 1, mouth: .5, hp: -.18 }),
  wave: t => ({ ...POSE.stand(t), b: [.26 + .16 * S(t * 11), .46, .06], smile: 1, mouth: .25 }),
  call: t => ({ ...POSE.stand(t), b: [.34 + .14 * S(t * 12), .34 + .12 * C(t * 12), .22], a: [-.42, .05, .2], lean: .12, mouth: .9, brow: .8, eye: 1.2 }),
  float: t => ({ ...REST, h: .8, y: .5, a: [-.42, .36 + .06 * S(t * 9), .05], b: [.42, .34 + .06 * C(t * 8), .05], fa: [-.28, .3, -.1 + .1 * S(t * 9)], fb: [.26, .2, .14], ...FEAR, mouth: 1, wind: -.9 }),
};
export const over = (p, q) => ({ ...p, ...q });

export class Actor {
  constructor(o = {}) {
    const ln = flat(LINE), g = this.root = new THREE.Group();
    this.o = o; g.scale.setScalar(o.size || 1); this.size = o.size || 1;
    const bone = () => add(g, CYL, ln), ball = r => add(g, BALL, ln, 0, 0, 0, r, r, r);
    this.b = Array.from({ length: 9 }, bone); this.j = Array.from({ length: 6 }, () => ball(R));
    this.ha = ball(.054); this.hb = ball(.054); this.fa = ball(.05); this.fb = ball(.05);
    for (const f of [this.fa, this.fb]) f.scale.set(.046, .042, .082);
    const hd = this.head = new THREE.Group(); hd.rotation.order = "YXZ"; g.add(hd);
    this.skin = toon("#fffaf0"); add(hd, BALL, this.skin, 0, 0, 0, .215, .215, .2);
    this.eyeMat = flat(INK); this.eyes = []; this.brows = [];
    for (const s of [-1, 1]) {
      this.eyes.push(add(hd, BALL, this.eyeMat, s * .075, .02, .183, .023, .036, .014));
      this.brows.push(box(hd, flat(INK), s * .08, .1, .168, .075, .016, .016));
    }
    this.mouth = add(hd, BALL, flat("#5a1a22"), 0, -.085, .176, .036, .01, .012);
    const arc = new THREE.TorusGeometry(.055, .009, 6, 14, PI);
    this.arc = add(hd, arc, flat(INK), 0, -.07, .183);
    if (o.long) add(hd, sdf([[0, .05, -.035, 0, .055, -.035, .205, .205], [0, .12, -.2, 0, .1, -.29, .05, .065], [0, .1, -.29, .02, -.2, -.33, .065, .03]], .016, .03), toon("#1d1a22"));
    if (o.cap) { this.cap = new THREE.Group(); hd.add(this.cap); add(this.cap, sdf([[0, .07, -.01, 0, .09, -.01, .225, .22]], .018, .02, .09), toon(o.cap)); box(this.cap, toon(o.cap), 0, .1, .23, .27, .024, .17, .16); }
    const sc = toon(o.scarf || "#f2b705"); this.neck = new THREE.Group(); g.add(this.neck);
    add(this.neck, sdf([[-.06, 0, .03, .06, 0, .03, .062, .062], [-.06, 0, -.03, .06, 0, -.03, .062, .062]], .014, .03), sc);
    this.tail = []; let par = this.neck;
    for (let i = 0; i < 4; i++) { const j = new THREE.Group(); j.position.set(i ? 0 : .07, i ? -.13 : -.02, i ? 0 : .07); par.add(j); box(j, sc, 0, -.07, 0, .1 + i * .006, .15, .034); this.tail.push(j); par = j; }
    if (o.bag) { this.bag = new THREE.Group(); g.add(this.bag); add(this.bag, sdf([[-.07, .28, -.16, .07, .28, -.16, .1, .1], [-.07, .06, -.17, .07, .06, -.17, .11, .11]], .018, .08), toon(o.bag)); }
    this.mudCol = new THREE.Color("#2c2622"); this.clean = new THREE.Color("#fffaf0");
  }
  at(x, z, ry = 0, y = 0) { this.root.position.set(x, y, z); this.root.rotation.set(0, ry, 0); this.base = y; return this; }
  // reach: { a, b } world-space hand targets; mud 0..1 darkens the face and makes the eyes shine.
  pose(p, t = 0, { a, b, mud = 0 } = {}) {
    const g = this.root; p = { ...REST, ...p }; g.visible = true;
    g.rotation.order = "YXZ"; g.rotation.x = p.rx; g.position.y = this.base + p.y; g.updateMatrixWorld(true);
    const e = new THREE.Euler(p.lean, 0, p.roll), up = v => v.applyEuler(e), hip = V(0, p.h, 0);
    const sh = up(V(0, .46, 0)).add(hip), neck = up(V(0, .57, 0)).add(hip), hd = up(V(0, .8, .01)).add(hip);
    const tgt = (w, l) => w ? g.worldToLocal(w.clone()) : V(...l).add(sh);
    let n = 0;
    const bone = (i, p0, p1, r = R) => { const m = this.b[i], d = p1.clone().sub(p0), l = d.length() || 1e-4; m.position.copy(p0).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(Y, d.divideScalar(l)); m.scale.set(r, l, r); };
    const limb = (i, A, B, l, pole) => {
      const d = B.clone().sub(A); let L = d.length(); d.normalize();
      const max = l * 2.3; if (L > max) { B = A.clone().addScaledVector(d, max); L = max; }
      if (L > 2 * l) l = L / 2 + 1e-4;
      const q = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), m = A.clone().addScaledVector(d, L / 2).addScaledVector(q, Math.sqrt(Math.max(0, l * l - L * L / 4)));
      bone(i, A, m); bone(i + 1, m, B); this.j[n++].position.copy(m); return B;
    };
    bone(8, hip, neck);
    this.ha.position.copy(limb(0, sh, tgt(a, p.a), .29, V(-.6, -.35, -.7))); this.hb.position.copy(limb(2, sh, tgt(b, p.b), .29, V(.6, -.35, -.7)));
    const ft = f => V(f[0], f[1] + .045, f[2]);
    const A = limb(4, hip, ft(p.fa), .415, V(-.12, 0, 1)), B = limb(6, hip, ft(p.fb), .415, V(.12, 0, 1));
    this.fa.position.copy(A).add(V(0, 0, .03)); this.fb.position.copy(B).add(V(0, 0, .03));
    this.j[4].position.copy(hip); this.j[5].position.copy(sh);
    this.head.position.copy(hd); this.head.rotation.set(p.lean * .35 + p.hp, p.hy, p.roll + p.hr);
    const blink = (t * .37 + (this.o.ph || 0)) % 1 < .035 ? .12 : 1, eo = p.eye * blink;
    this.eyes.forEach(m => m.scale.set(.023 + .004 * mud, .036 * eo, .014));
    this.brows.forEach((m, i) => { const s = i ? 1 : -1; m.position.y = .1 + .02 * Math.abs(p.brow) * (p.brow > 0 ? 1 : -.6); m.rotation.set(-.45, 0, s * -.42 * p.brow); m.visible = mud < .6; });
    const open = p.mouth > .12; this.mouth.visible = open && mud < .6; this.mouth.scale.set(.034 + .02 * p.mouth, .012 + .05 * p.mouth, .012);
    this.arc.visible = !open && mud < .6; const sm = p.smile - .6 * Math.max(0, p.brow); this.arc.rotation.z = sm >= 0 ? PI : 0; this.arc.position.y = sm >= 0 ? -.06 : -.1; this.arc.scale.set(.8, Math.max(.06, Math.abs(sm)), 1);
    this.skin.color.copy(this.clean).lerp(this.mudCol, mud); this.eyeMat.color.set(mud > .5 ? "#ffe08a" : INK);
    this.neck.position.copy(neck).add(V(0, 0, 0)); this.neck.rotation.set(p.lean, 0, p.roll);
    const w = clamp(p.wind, -1, 1.2);
    this.tail.forEach((j, i) => { j.rotation.x = (i ? .1 * w : w * 1.75 - p.lean * (1 - Math.abs(w))) + (.06 + .3 * Math.abs(w)) * S(t * (3 + 8 * Math.abs(w)) - i * 1.1) * (i ? 1 : .5); });
    if (w > .4) this.tail[0].position.set(.05, 0, -.08); else this.tail[0].position.set(.07, -.02, .07);
    if (this.bag) { this.bag.position.copy(hip); this.bag.rotation.set(p.lean, 0, p.roll); }
    if (this.cap) this.cap.visible = !this.noCap;
    g.updateMatrixWorld(true);
    return this;
  }
  hand(k) { return this.root.localToWorld((k === "a" ? this.ha : this.hb).position.clone()); }
  headAt() { return this.root.localToWorld(this.head.position.clone()); }
}

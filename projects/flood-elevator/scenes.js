// Six sets for the flood film. Every builder returns { scene, update(t) }, a pure function of t.
import * as THREE from "three";
import { V, toon, flat, tex, add, box, BOX, PLANE, BALL, CYL } from "./toon.js";
import { arm, person, STICK } from "./cast.js";
import { createRng, noise2D, TAU } from "/core/runtime/motion.js";
const FONT = "Kanit";
const vgrad = stops => tex(4, 512, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  stops.forEach(([p, s]) => g.addColorStop(p, s)); c.fillStyle = g; c.fillRect(0, 0, w, h);
});
const word = (text, fg, bg, w = 512, h = 128, size = 84) => tex(w, h, c => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  c.fillStyle = fg; c.font = `800 ${size}px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(text, w / 2, h / 2, w - 30);
});
function lit(bg, sun, si, sky, ground, hi, pos = [8, 18, 10], span = 24) {
  const s = new THREE.Scene(); s.background = new THREE.Color(bg);
  const d = new THREE.DirectionalLight(sun, si); d.position.set(...pos); d.castShadow = true;
  d.shadow.mapSize.set(2048, 2048); d.shadow.normalBias = .04;
  Object.assign(d.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: .1, far: 90 });
  s.add(d, d.target, new THREE.HemisphereLight(sky, ground, hi));
  return s;
}
function bulb(s, color, i, x, y, z, dist = 0) {
  const l = new THREE.PointLight(color, i, dist, 1.2); l.position.set(x, y, z); s.add(l); return l;
}
function glow(s, color, a, x, y, z, w, h) {
  const m = new THREE.Mesh(PLANE, flat("#fff", { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    map: tex(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, color); g.addColorStop(1, "#000"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }), opacity: a }));
  m.position.set(x, y, z); m.scale.set(w, h, 1); m.layers.set(1); s.add(m); return m;
}

const waterMat = () => new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 }, dir: { value: 1 } },
  vertexShader: `varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position,1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
  fragmentShader: `varying vec3 w; uniform float t, dir;
    float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
    void main(){
      vec2 p = vec2(w.x*.55, w.z*.8 + t*2.2*dir);
      p += .9*vec2(n(p*.8+t*.3), n(p*.8+9.));
      float a = n(p) + .35*n(p*2.3+t*.5), b = abs(fract(a*3.2)-.5);
      vec3 c = mix(vec3(.105,.062,.028), vec3(.165,.105,.05), step(.62,a));
      c = mix(c, vec3(.31,.225,.125), step(b,.075));
      vec2 q = vec2(w.x*2.2, w.z*1.1 + t*3.*dir), i = floor(q), f = fract(q)-.5;
      float r = h(i); f += .3*vec2(r-.5, h(i+7.)-.5);
      c = mix(c, vec3(.8,.77,.68), step(.86,r) * step(length(f*vec2(1.,.42+r)),.13));
      gl_FragColor = vec4(c,1.); }`,
});

// --- 1 & 2 · street ---------------------------------------------------------
const SHOPS = [["ข้าวแกงป้านิ่ม", "#fff", "#c8372d"], ["ซ่อมนาฬิกา", "#ffe27a", "#1d4f7c"], ["ร้านยาใจดี", "#fff", "#2f8a57"], ["ก๋วยเตี๋ยวเรือ", "#7a1f12", "#ffc93c"], ["ตัดผมชาย", "#fff", "#7b3f8c"], ["กาแฟโบราณ", "#fbe9c7", "#5b3522"], ["ร้านทอง", "#ffd84a", "#b3151b"], ["เครื่องเขียน", "#fff", "#e0762a"]];
const SHOPS_EN = [["FOOD CORNER", "#fff", "#c8372d"], ["CAFE 24", "#ffe27a", "#1d4f7c"], ["DRUG STORE", "#fff", "#2f8a57"], ["GOLD SHOP", "#7a1f12", "#ffc93c"], ["HAIR SALON", "#fff", "#7b3f8c"], ["BOOK STORE", "#fbe9c7", "#5b3522"], ["TOYS & CO", "#ffd84a", "#b3151b"], ["SHOE WORLD", "#fff", "#e0762a"]];
const WALLS = ["#e6cfa3", "#d9a48a", "#a9c4b4", "#e8dcc4", "#c9b6cf", "#efc27b"];
function shopTex(k, rng) {
  return tex(512, 1024, (c, w, h) => {
    const wall = WALLS[k % WALLS.length]; c.fillStyle = wall; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(60,30,20,.10)";
    for (let i = 0; i < 26; i++) c.fillRect(rng() * w, rng() * h, 3 + rng() * 10, 40 + rng() * 160);
    c.lineWidth = 5; c.strokeStyle = "#1b1418";
    for (let f = 0; f < 3; f++) {
      const y = 40 + f * 225;
      for (let j = 0; j < 2; j++) {
        const x = 46 + j * 228;
        c.fillStyle = "#f7ecd6"; c.fillRect(x - 10, y - 10, 212, 156); c.strokeRect(x - 10, y - 10, 212, 156);
        for (let q = 0; q < 2; q++) {
          c.fillStyle = (k + f + j) % 3 === 0 ? "#7a4a2c" : "#4f7f92"; c.fillRect(x + q * 98, y, 92, 136);
          c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.moveTo(x + q * 98 + 50, y); c.lineTo(x + q * 98 + 78, y); c.lineTo(x + q * 98 + 32, y + 136); c.lineTo(x + q * 98 + 4, y + 136); c.fill();
          c.strokeRect(x + q * 98, y, 92, 136);
        }
      }
      c.fillStyle = "#8d7a66"; c.fillRect(0, y + 166, w, 16); c.strokeRect(-9, y + 166, w + 18, 16);
    }
    c.fillStyle = "#8f979c"; c.fillRect(24, 780, w - 48, 244);
    c.lineWidth = 3; for (let y = 790; y < 1024; y += 15) { c.beginPath(); c.moveTo(24, y); c.lineTo(w - 24, y); c.stroke(); }
    c.lineWidth = 6; c.strokeRect(24, 780, w - 48, 250);
  });
}
function car(color) {
  const g = new THREE.Group(), m = toon(color), dk = toon("#20303d");
  box(g, m, 0, .72, 0, 1.75, .62, 4.1); box(g, dk, 0, 1.25, -.15, 1.5, .5, 2.2); box(g, m, 0, 1.53, -.15, 1.56, .08, 2.1);
  for (const s of [-1, 1]) {
    box(g, flat("#fff0a8"), s * .6, .8, 2.06, .34, .18, .05); box(g, flat("#d2342b"), s * .6, .8, -2.06, .34, .18, .05);
    for (const z of [-1.3, 1.3]) add(g, CYL, toon("#1b1b20"), s * .82, .38, z, .38, .2, .38, 0, 0, Math.PI / 2);
  }
  return g;
}
function tuktuk() {
  const g = new THREE.Group(), b = toon("#1f63a8"), y = toon("#f4c21f"), k = toon("#23232a");
  box(g, b, 0, .62, -.35, 1.35, .5, 1.7); box(g, b, 0, .85, .85, .75, .85, .16, -.2); box(g, y, 0, 1.92, -.1, 1.45, .1, 2.35);
  box(g, k, 0, .98, -.55, 1.2, .22, .6); box(g, k, 0, 1.3, -.95, 1.2, .55, .14); box(g, y, 0, .92, -1.22, 1.38, .1, .06);
  for (const s of [-1, 1]) { box(g, y, s * .62, 1.4, -1.1, .06, 1.05, .06); box(g, y, s * .5, 1.45, .8, .06, .95, .06, -.12); add(g, CYL, k, s * .62, .32, -.8, .32, .16, .32, 0, 0, Math.PI / 2); }
  add(g, CYL, k, 0, .32, 1.05, .32, .14, .32, 0, 0, Math.PI / 2); add(g, BALL, flat("#fff3b0"), 0, 1.02, .98, .13, .13, .08);
  return g;
}
export function street({ en } = {}) {
  const s = lit("#aeb9bd", "#fff1d6", 2.1, "#dfeaf0", "#8f7a5c", 1.35, [10, 22, 12], 34);
  const rng = createRng("street"), water = waterMat();
  const sky = add(s, BALL, flat("#fff", { side: THREE.BackSide, map: vgrad([[0, "#6f838d"], [.36, "#93a5aa"], [.5, "#e6dcc0"], [1, "#e6dcc0"]]) }), 0, 0, 0, 150, 150, 150);
  sky.layers.set(1); sky.castShadow = false;
  add(s, PLANE, toon("#5d6066"), 0, 0, -10, 40, 130, 1, -Math.PI / 2);
  const w = add(s, PLANE, water, 0, .3, 10, 40, 82, 1, -Math.PI / 2); w.castShadow = false;
  const edge = toon("#efe6cf");
  for (let i = 0; i < 24; i++) add(s, BALL, edge, -7 + i * .62, .24, -30.9 + noise2D(i * .7, 1, 3) * .7, .5, .12, .28);
  for (let i = 0; i < 7; i++) box(s, toon("#f0eee6"), -5.4 + i * 1.8, .02, -33.4, 1, .03, 2.6);
  // Shophouses with projecting signs, awnings, air conditioners.
  const tx = Array.from({ length: 6 }, (_, k) => shopTex(k, rng));
  let n = 0;
  for (const side of [-1, 1]) for (let z = -28; z < 44; z += 5.2) {
    const k = n++, h = 10 + (k * 7 % 4) * .9, x = side * 8.6;
    const side_ = toon(WALLS[k % 6]), front = toon("#fff", { map: tx[k % 6] });
    const m = new THREE.Mesh(BOX, side > 0 ? [side_, front, side_, side_, side_, side_] : [front, side_, side_, side_, side_, side_]);
    m.position.set(x, h / 2, z); m.scale.set(5, h, 5.15); m.castShadow = m.receiveShadow = true; s.add(m);
    const [a, f, b] = (en ? SHOPS_EN : SHOPS)[(k * 3 + 1) % 8], sign = toon("#fff", { map: word(a, f, b) });
    box(s, toon(b), side * 5.95, 2.95, z, .22, .85, 4.5); add(s, PLANE, sign, side * 5.83, 2.95, z, 4.4, .78, 1, 0, -side * Math.PI / 2);
    box(s, toon(["#d9483b", "#2f8a57", "#f2b233"][k % 3]), side * 5.45, 2.3, z, 1.5, .07, 4.6, 0, 0, side * .28);
    if (k % 2) { box(s, toon("#e4e6e2"), side * 5.85, 5.1 + k % 3, z + 1.2, .45, .6, .95); }
    if (k % 3 === 0) { const v = add(s, BOX, toon(b), side * 5.2, 5.6, z - 1.6, 1.3, 2.4, .16); v.name = "sign";
      for (const q of [0, 1]) add(s, PLANE, toon("#fff", { map: word(a.slice(0, 4), f, b, 256, 256, 92) }), side * 5.2, 5.6, z - 1.6 + (q ? .09 : -.09), 1.15, 1.3, 1, 0, q ? 0 : Math.PI); }
  }
  // Power poles and the tangled cables every Thai street has.
  const cable = toon("#17151a");
  for (let z = -24; z < 44; z += 13) {
    add(s, CYL, toon("#a39c90"), 4.85, 4.2, z, .13, 8.4, .13); box(s, toon("#6d5a48"), 4.85, 7.6, z, 1.7, .14, .14);
    for (let i = 0; i < 7; i++) {
      const x = 4.1 + i * .25, y = 7.7 - (i % 3) * .42, c = new THREE.QuadraticBezierCurve3(V(x, y, z), V(x + .1, y - .8 - (i % 4) * .22, z + 6.5), V(x, y, z + 13));
      add(s, new THREE.TubeGeometry(c, 14, .028, 5), cable);
    }
  }
  // The tower at the end of the street: the only way out.
  const glass = tex(256, 256, (c, q) => {
    c.fillStyle = "#3f7f8f"; c.fillRect(0, 0, q, q); c.fillStyle = "#6fb0b8";
    c.beginPath(); c.moveTo(130, 0); c.lineTo(205, 0); c.lineTo(95, q); c.lineTo(20, q); c.fill();
    c.strokeStyle = "#e9e4d2"; c.lineWidth = 16; c.strokeRect(0, 0, q, q); c.fillStyle = "#28505c"; c.fillRect(0, 214, q, 34);
  }, 9, 14);
  box(s, toon("#fff", { map: glass }), 0, 33, -50, 23, 54, 14); box(s, toon("#d8cbb0"), 0, 3, -49.5, 24, 6, 14);
  box(s, toon("#6a2f1f"), 0, 4.9, -41.2, 9.4, 1.5, 3.2); add(s, PLANE, toon("#fff", { map: word(en ? "GOLDEN TOWER" : "อาคารธารทอง", "#ffd35c", "#6a2f1f", 1024, 160, 128) }), 0, 4.9, -39.58, 9, 1.4);
  add(s, PLANE, flat("#ffc46b"), 0, 2.1, -42.45, 8.4, 4.1); for (let i = 0; i < 6; i++) box(s, toon("#3b2a24"), -4.2 + i * 1.68, 2.1, -42.4, .16, 4.2, .12);
  box(s, flat("#fff4cd"), 0, 1.5, -42.42, 1.5, 2.9, .06); for (const q of [-4.3, 4.3]) add(s, CYL, toon("#e8dcc4"), q, 2.1, -40.1, .3, 4.2, .3);
  const doorGlow = glow(s, "#ff9c3a", .55, 0, 2.4, -39, 17, 10);
  // Traffic and people.
  const put = (o, x, y, z, r, q = 0) => { o.position.set(x, y, z); o.rotation.set(0, r, q); s.add(o); return o; };
  put(car("#b9433a"), -3.4, .05, -9, .25, .05); put(car("#dfe3e2"), -3.3, .1, 13, 2.9, -.06); const tt = put(tuktuk(), 3.1, .1, -14, 2.7, .05);
  put(car("#3f7f6d"), 3.2, .12, 21, .3, .08);
  const run = [["#e2557f", "#26324a", -1.5, -19, 0, "#3a2418", 1], ["#3d78c2", "#4b4036", 1.7, -23, 1.7, "#17151a", 0], ["#f3efe4", "#1f2c55", -.1, -27, 3, "#17151a", 1, "#a33b3b"], ["#5a9a55", "#5b4a3a", 2.6, 9.5, 1, "#8d8880", 0], ["#e8883a", "#33415c", -1.7, 7.5, 2.4, "#17151a", 1]].map(([coat, legs, x, z, ph, hair, long, bag]) => {
    const poses = Array.from({ length: 8 }, (_, q) => {
      const a = q / 8 * TAU, k = Math.sin(a), up = Math.cos(a);
      const p = person({ coat, legs, hair, long, bag, run: 1, armL: -.75 * k, armR: .75 * k, legL: .75 * k, legR: -.75 * k, kneeL: .25 + 1.05 * Math.max(0, up), kneeR: .25 + 1.05 * Math.max(0, -up), mood: 1, shoe: "#e8e4da" });
      put(p, x, 0, z, Math.PI); p.rotation.x = -.12; return p;
    });
    return { poses, z, ph };
  });
  // The wave: a curling wall of brown water with a scalloped foam crest.
  const wave = new THREE.Group(); s.add(wave);
  const NX = 70, NY = 26, pos = [], ix = [], crest = [];
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) {
    const u = i / NX, v = j / NY, x = -11 + 22 * u, H = 10.5 + 1.8 * noise2D(u * 5, 2, 9), a = v * 1.18;
    const y = H * Math.sin(a * 1.33), z = -4.6 * (1 - Math.cos(a * 1.9)) * .5 * (v > .5 ? 1 + (v - .5) * .9 : 1) + 1.8 * (1 - v) * -1 + .5 * noise2D(u * 9, v * 3, 4);
    pos.push(x, y, z); if (j === NY) crest.push([x, y, z]);
    if (i < NX && j < NY) { const a0 = i * (NY + 1) + j, b0 = a0 + NY + 1; ix.push(a0, a0 + 1, b0, b0, a0 + 1, b0 + 1); }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); wg.setIndex(ix); wg.computeVertexNormals();
  const wmat = waterMat(); wmat.side = THREE.DoubleSide;
  wmat.vertexShader = `varying vec3 w; void main(){ w = vec3(position.x*1.4, 0., position.y*.55); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
  const wm = add(wave, wg, wmat); wm.castShadow = false;
  const foam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), toon("#f4eddc"), 420), J = new THREE.Object3D(); foam.frustumCulled = false; wave.add(foam);
  const fr = Array.from({ length: 420 }, () => [rng(), rng(), rng(), rng()]);
  const debris = [["#b9433a", 1.6, .5, 1], ["#8a5a34", 2.2, .15, .5], ["#e0b23a", .7, .7, .7], ["#8a5a34", 1.8, .12, .4], ["#3f7f6d", 1, 1, .4]].map(([c, a, b, d]) => box(wave, toon(c), 0, 0, 0, a, b, d));
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), toon("#cbb894"), 48); drops.frustumCulled = false; drops.castShadow = false; s.add(drops);
  // o.wave: z of the wave, o.adv: metres the crowd has run, o.splash: [{ x, z, age }] footfalls.
  return { scene: s, update(t, o = {}) {
    const adv = o.adv ?? (t % 4) * 1.2, feet = o.splash || [];
    water.uniforms.t.value = wmat.uniforms.t.value = t; doorGlow.material.opacity = .55 * (o.haze ?? 1);
    for (const r of run) { const ph = (t * 10.5 + r.ph) / TAU, q = Math.floor((ph - Math.floor(ph)) * 8); r.poses.forEach((p, i) => { p.visible = i === q && o.crowd !== false; p.position.z = r.z - adv; p.position.y = Math.abs(Math.cos(ph * TAU)) * .09; }); }
    wave.position.set(0, 0, o.wave ?? 31 - (t % 4) * 2.2); tt.rotation.z = .05 + .03 * Math.sin(t * 2);
    for (let i = 0; i < 48; i++) {
      const f = feet[Math.floor(i / 16)], h = fr[i], a = f ? f.age : 9;
      const y = .3 + (1.6 + h[1] * 2.2) * a - 5.5 * a * a;
      if (f) J.position.set(f.x + (h[0] - .5) * (.3 + a * 4), y, f.z - (h[2] * 2.6 - .4) * a);
      J.scale.setScalar(f && y > .2 ? .012 + h[3] * .03 : 0); J.updateMatrix(); drops.setMatrixAt(i, J.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    fr.forEach(([a, b, c, d], i) => {
      const k = crest[Math.floor(a * NX)], low = i > 330, sz = low ? .35 + c * .5 : .28 + c * c * .75;
      J.position.set(k[0] + d - .5, low ? .3 + b * .5 : k[1] + .35 - b * b * 1.7 + .12 * Math.sin(t * 5 + i), low ? -3.2 - c * 1.6 : k[2] - .3 + (d - .5) * 1.5 + b * .3);
      if (!low && i % 9 === 0) { J.position.y += 1 + b * 1.6; J.position.z -= 1 + c * 2; }
      J.scale.setScalar(!low && i % 9 === 0 ? sz * .4 : sz); J.updateMatrix(); foam.setMatrixAt(i, J.matrix);
    });
    foam.instanceMatrix.needsUpdate = true;
    debris.forEach((d, i) => { d.position.set(-5 + i * 2.6, 3 + (i * 37 % 5) * 1.1, -4.1 - (i % 2) * .5); d.rotation.set(t * .8 + i, i * 2, t * .6 + i * 1.7); });
  } };
}

// --- shared lift cabin: opening on z = 0, cabin towards +z -------------------
const mint = () => tex(512, 512, (c, w, h) => {
  c.fillStyle = "#4f9d94"; c.fillRect(0, 0, w, h); c.strokeStyle = "#1f4f4d"; c.lineWidth = 6;
  for (let i = 0; i < 3; i++) { const x = i * 171; c.fillStyle = "#62b3a8"; c.fillRect(x + 16, 20, 139, 330); c.strokeRect(x + 16, 20, 139, 330); c.fillStyle = "#3f8780"; c.fillRect(x + 16, 372, 139, 122); c.strokeRect(x + 16, 372, 139, 122); c.fillStyle = "rgba(255,255,255,.22)"; c.beginPath(); c.moveTo(x + 90, 22); c.lineTo(x + 130, 22); c.lineTo(x + 70, 348); c.lineTo(x + 30, 348); c.fill(); }
});
const LEVEL = ["G", "B1", "B2", "B3", "B4"];
function lift(s, { floor = "G", open = 1, lit = -1, frame = "#a9762c" } = {}) {
  const g = new THREE.Group(); s.add(g);
  const wall = toon("#fff", { map: mint() }), steel = toon("#c4b894");
  add(g, PLANE, wall, 0, 1.25, 2, 2.1, 2.5, 1, 0, Math.PI);
  for (const q of [-1, 1]) { add(g, PLANE, wall, q * 1.05, 1.25, 1.05, 1.9, 2.5, 1, 0, -q * Math.PI / 2); box(g, toon("#d9a441"), q * 1, .95, 1.1, .05, .07, 1.6); box(g, toon("#d8cfae"), q * .93, 1.25, .1, .3, 2.5, .08); }
  box(g, toon("#d9a441"), 0, .95, 1.95, 1.9, .07, .05); box(g, toon("#d8cfae"), 0, 2.32, .1, 1.6, .38, .08);
  add(g, PLANE, toon("#fff", { map: tex(256, 256, c => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? "#8e2f2a" : "#e2c79a"; c.fillRect(i * 64, j * 64, 64, 64); } }, 1.5, 1.5) }), 0, .012, 1, 2.1, 2, 1, -Math.PI / 2);
  box(g, toon("#e8ddbd"), 0, 2.53, 1, 2.1, .06, 2); add(g, PLANE, flat("#fff6c9"), 0, 2.49, 1.05, 1.3, 1.2, 1, Math.PI / 2);
  for (const q of [-1, 1]) { const d = box(g, steel, q * (.4 + open * .74), 1.06, .02, .8, 2.12, .05); d.name = "door" + q; box(d, toon("#a89b75"), 0, 0, 0, .72, .9, 1.15); }
  // Control panel on the return wall beside the door, facing into the cabin.
  const pn = new THREE.Group(); pn.position.set(1.015, 1.32, .52); pn.rotation.y = -Math.PI / 2; g.add(pn);
  box(pn, toon("#d8cfae"), 0, 0, 0, .34, 1.05, .03); box(pn, toon("#15131a"), 0, .4, .02, .22, .13, .02);
  add(pn, PLANE, flat("#fff", { map: word("▼ " + floor, "#ffab2e", "#15131a", 256, 150, 100) }), 0, .4, .032, .21, .12);
  LEVEL.forEach((l, i) => { const y = .23 - i * .14, on = i === lit;
    add(pn, CYL, toon("#8b7f60"), 0, y, .02, .056, .025, .056, Math.PI / 2); add(pn, CYL, on ? flat("#ffb12e") : toon("#5b564c"), 0, y, .032, .045, .03, .045, Math.PI / 2);
    add(pn, PLANE, flat("#fff", { transparent: true, map: tex(128, 128, c => { c.font = `800 ${l.length > 1 ? 74 : 90}px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = on ? "#5a1c00" : "#a69f8c"; c.fillText(l, 64, 70); }) }), 0, y, .049, .07, .07).castShadow = false; });
  if (lit >= 0) { const q = glow(s, "#ff8a1e", .8, 0, 0, 0, .34, .34); pn.add(q); q.position.set(0, .23 - lit * .14, .06); }
  // Landing side: frame, sign and indicator.
  const fr = toon(frame);
  for (const q of [-1, 1]) box(g, fr, q * .87, 1.12, -.09, .16, 2.24, .16); box(g, fr, 0, 2.2, -.09, 1.9, .18, .16);
  return g;
}
function wallWithHole(s, mat, w, h) { for (const q of [-1, 1]) box(s, mat, q * (w / 4 + .4), h / 2, -.04, w / 2 - .8, h, .06); box(s, mat, 0, (h + 2.2) / 2, -.04, 1.62, h - 2.2, .06); }
const tiles = (a, b, r, n = r) => tex(256, 256, c => { c.fillStyle = a; c.fillRect(0, 0, 256, 256); c.strokeStyle = b; c.lineWidth = 7; c.strokeRect(0, 0, 256, 256); }, r, n);

export function lobby() {
  const s = lit("#10201f", "#ffd9a0", .55, "#5e8a8a", "#2a2018", .75, [-3, 6, -7], 8), w = waterMat();
  wallWithHole(s, toon("#24474a"), 9, 4); box(s, toon("#7a4a2c"), -3, .5, -.1, 4, 1, .1); box(s, toon("#7a4a2c"), 3, .5, -.1, 4, 1, .1);
  add(s, PLANE, toon("#fff", { map: tiles("#c9b48c", "#6d5a40", 9) }), 0, 0, -4, 9, 8, 1, -Math.PI / 2);
  const pool = add(s, PLANE, w, 0, .05, -4.9, 9, 6, 1, -Math.PI / 2); pool.castShadow = false;
  const car_ = lift(s, { open: .92 }), doors = [-1, 1].map(q => car_.getObjectByName("door" + q)); bulb(s, "#ffe9c0", 5, 0, 2.2, 1); bulb(s, "#ffdca8", 2.6, 0, 2.6, -1.6, 7);
  box(s, toon("#f2b233"), 0, 2.98, -.28, 1.5, .46, .32); add(s, PLANE, flat("#fff", { map: word("ลิฟต์", "#5a1c00", "#ffc94a", 512, 160, 130) }), 0, 2.98, -.445, 1.44, .42, 1, 0, Math.PI);
  box(s, toon("#15131a"), 0, 2.53, -.16, .62, .28, .1); add(s, PLANE, flat("#fff", { map: word("▼ G", "#ffab2e", "#15131a", 256, 116, 92) }), 0, 2.53, -.215, .58, .25, 1, 0, Math.PI);
  const haze = glow(s, "#ffb347", .32, 0, 1.4, -.5, 5, 5); haze.rotation.y = Math.PI;
  add(s, PLANE, toon("#fff", { map: word("บันไดหนีไฟ ✕", "#fff", "#c8372d", 512, 200, 74) }), -2.25, 1.9, -.09, 1.3, .5, 1, 0, Math.PI);
  add(s, CYL, toon("#b5583a"), 1.95, .3, -.55, .3, .6, .3); for (let i = 0; i < 9; i++) add(s, BALL, toon(i % 2 ? "#3f8a4e" : "#5aa85e"), 1.95 + Math.cos(i * 2.4) * .28, 1 + i * .07, -.55 + Math.sin(i * 2.4) * .2, .13, .42, .07, Math.sin(i) * .5, i, Math.cos(i * 2.4) * -.7);
  return { scene: s, update(t, o = {}) { w.uniforms.t.value = -t; haze.material.opacity = .32 * (o.haze ?? 1); doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (.4 + (o.open ?? .92) * .74); }); } };
}
export function cabin() {
  const s = lit("#0c1416", "#fff0c0", .9, "#cfe8dc", "#7a4a30", 1.15, [-1.4, 5, 3.2], 3);
  lift(s, { floor: "G", open: .16, lit: 4 }); wallWithHole(s, toon("#24474a"), 9, 4); bulb(s, "#ffedb8", 1.6, 0, 2.3, 1);
  const w = waterMat(), p = add(s, PLANE, w, 0, .03, -.6, 2.4, 1.6, 1, -Math.PI / 2); p.castShadow = false;
  for (let i = 0; i < 9; i++) add(s, BALL, toon("#8d6a3e"), -.32 + i * .08, .02, .12 + (i % 3) * .07, .07, .012, .1);
  return { scene: s, update(t) { w.uniforms.t.value = t; } };
}
// --- 4 · B3, pitch dark, someone in the same yellow raincoat ------------------
export function dark() {
  const s = lit("#05090c", "#7fb0c4", .25, "#38545f", "#0a0c10", .5, [2, 6, -9], 12);
  const con = toon("#33444b");
  add(s, PLANE, toon("#fff", { map: tiles("#3a474b", "#1b2428", 7, 14) }), 0, 0, -10, 9, 20, 1, -Math.PI / 2);
  for (const q of [-1, 1]) { box(s, con, q * 3.4, 1.7, -10, .2, 3.4, 20); for (let i = 0; i < 4; i++) box(s, toon("#c79a2e"), q * 2.7, 1.7, -3.4 - i * 4, .55, 3.4, .55); }
  box(s, con, 0, 3.42, -10, 7, .1, 20); box(s, con, 0, 1.7, -19, 7, 3.4, .1);
  for (let i = 0; i < 3; i++) add(s, CYL, toon("#7a3a30"), -1.5 + i * .35, 3.15, -10, .08, 20, .08, Math.PI / 2);
  const me = person({ rain: 1, bag: "#1f7a78", mood: 0, armL: .1, armR: .1, dark: STICK && "#232b30" }); me.position.set(.1, 0, -6.4); s.add(me);
  me.traverse(o => { o.receiveShadow = false; });
  if (!STICK) { const face = add(me.head, BALL, flat("#070a0c"), 0, .02, .035, .168, .2, .165); face.castShadow = false; }
  box(s, toon("#e8eef0"), 0, 3.3, -6.6, 1.3, .08, .3); box(s, flat("#f2fbff"), 0, 3.24, -6.6, 1.2, .05, .2);
  const l = new THREE.SpotLight("#d8f3ff", 60, 9, .62, .25, 1.3); l.position.set(0, 3.2, -6.3); l.target.position.set(0, 0, -6.4); l.castShadow = true; s.add(l, l.target);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2, 3.2, 40, 1, true), flat("#9fd8e8", { transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); cone.position.set(0, 1.62, -6.5); bulb(s, "#cfeaf5", 5, 0, 2.6, -4.6, 5); cone.layers.set(1); s.add(cone);
  lift(s, { floor: "B3", open: .72, lit: 4, frame: "#6a5230" }); bulb(s, "#ffe3a0", 2.2, 0, 2.2, 1, 5);
  box(s, toon("#14343a"), 1.75, 1.7, -.6, .06, .01, .01);
  add(s, PLANE, toon("#fff", { map: word("B3", "#e8eef0", "#33444b", 256, 256, 170) }), -2.41, 1.9, -3.4, .5, .6, 1, 0, Math.PI / 2);
  return { scene: s, update(t) { const f = noise2D(t * 9, 0, 5) > -.42 ? 1 : .15; l.intensity = 60 * f; cone.material.opacity = .1 * f; } };
}
// --- 5 · B4, a shelter somebody prepared --------------------------------------
export function shelter() {
  const s = lit("#1a120c", "#ffdca0", .9, "#ffe2b0", "#5a3420", .85, [-3, 9, 3], 9), r = createRng("cans");
  add(s, PLANE, toon("#fff", { map: tex(256, 256, c => { c.fillStyle = "#a86f42"; c.fillRect(0, 0, 256, 256); c.strokeStyle = "#5d3820"; c.lineWidth = 5; for (let i = 0; i < 4; i++) c.strokeRect(i * 64, -9, 64, 290); }, 4, 4) }), 0, 0, -5, 8, 10, 1, -Math.PI / 2);
  const wl = toon("#c9a77a"); box(s, wl, 0, 1.6, -9, 8, 3.2, .1); for (const q of [-1, 1]) box(s, wl, q * 3.6, 1.6, -5, .1, 3.2, 10); box(s, toon("#8a6a4a"), 0, 3.22, -5, 8, .08, 10);
  for (let i = 0; i < 4; i++) box(s, toon("#5d4632"), 0, 3.08, -1.5 - i * 2.2, 7.4, .2, .22);
  for (let b = 0; b < 2; b++) { const z = -3 - b * 3, x = -2.75; // bunk beds
    for (const y of [.45, 1.65]) { box(s, toon("#6a4427"), x, y, z, 1.2, .12, 2.2); box(s, toon("#f1e6cc"), x, y + .13, z, 1.1, .16, 2.1); box(s, toon(b ? "#c8553d" : "#2f7f86"), x + .02, y + .19, z + .35, 1.14, .14, 1.4); box(s, toon("#ffffff"), x, y + .26, z - .8, .75, .14, .35); }
    for (const q of [-1, 1]) for (const e of [-1, 1]) box(s, toon("#6a4427"), x + q * .58, 1.15, z + e * 1.08, .09, 2.3, .09); }
  for (let y = 0; y < 4; y++) { box(s, toon("#6a4427"), 3.15, .5 + y * .62, -4.6, .65, .06, 4.4); // supplies
    for (let i = 0; i < 13; i++) { const z = -6.6 + i * .33, c = ["#c8372d", "#f2b233", "#2f8a57", "#e8e0cc", "#2d6ca2"][Math.floor(r() * 5)], h = .22 + r() * .2; (i + y) % 4 ? add(s, CYL, toon(c), 3.02, .53 + y * .62 + h / 2, z, .11, h, .11) : box(s, toon(c), 3.05, .53 + y * .62 + .17, z, .3, .34, .27); } }
  for (const z of [-6.8, -2.4]) for (const x of [2.84, 3.46]) box(s, toon("#6a4427"), x, 1.35, z, .08, 2.7, .08);
  box(s, toon("#7a4a2c"), .2, .74, -6.3, 1.7, .08, 1); for (const a of [-1, 1]) for (const b of [-1, 1]) box(s, toon("#5d3820"), .2 + a * .75, .36, -6.3 + b * .4, .08, .72, .08);
  add(s, CYL, toon("#fff7e2"), -.1, .83, -6.1, .17, .1, .17); add(s, CYL, flat("#c9662b"), -.1, .885, -6.1, .14, .01, .14); add(s, CYL, toon("#2f7f86"), .55, .88, -6.3, .08, .2, .08);
  for (let i = 0; i < 3; i++) { const o = add(s, BALL, flat("#ffffff", { transparent: true, opacity: .35, depthWrite: false }), -.1 + Math.sin(i * 2) * .04, 1.02 + i * .13, -6.1, .05 + i * .02, .08, .03); o.layers.set(1); o.castShadow = false; }
  add(s, CYL, toon("#2a2320"), .2, 2.75, -6.2, .012, .7, .012); add(s, new THREE.ConeGeometry(.34, .26, 28), toon("#c8372d"), .2, 2.42, -6.2); add(s, BALL, flat("#fff3b8"), .2, 2.27, -6.2, .1, .1, .1);
  glow(s, "#ffb04a", .5, .2, 2.2, -6, 4.5, 4.5); bulb(s, "#ffcf80", 9, .2, 2.1, -6); bulb(s, "#ffd99a", 3, 0, 2.6, -2, 7);
  box(s, toon("#f4e6bf"), .1, 1.85, -8.92, 1.7, .95, .04); add(s, PLANE, toon("#fff", { map: word("ยินดีต้อนรับกลับ", "#7a2a1a", "#f4e6bf", 768, 420, 96) }), .1, 1.85, -8.89, 1.62, .88);
  // Wet boot prints: they start at the lift door and walk in ahead of us.
  const pr = flat("#4a2e1c");
  for (let i = 0; i < 9; i++) { const x = .02 + (i % 2 ? .17 : -.17) + i * .02, z = -.55 - i * .56; for (const [m, k, y] of [[pr, 1, .008]]) { add(s, CYL, m, x, y, z - .07, .085 * k, .006, .13 * k).castShadow = false; add(s, CYL, m, x, y, z + .13, .066 * k, .006, .075 * k).castShadow = false; } }
  lift(s, { floor: "B4", open: 1.02, lit: 4 }); wallWithHole(s, wl, 8, 3.2);
  return { scene: s, update() {} };
}
// --- cast sheet ----------------------------------------------------------------
export function cast() {
  const s = lit("#d9e2d8", "#fff3da", 1.9, "#ffffff", "#b59f82", 1.35, [3, 7, 7], 6);
  const back = add(s, PLANE, flat("#cfdcd2"), 0, 0, -1.6, 30, 30); back.layers.set(1); back.castShadow = false; back.receiveShadow = false;
  const who = [person({ rain: 1, bag: "#1f7a78", hair: "#1d1a22", mood: .5, armL: .16, armR: .16 }), person({ rain: 1, dark: "#232b30", armL: .07, armR: .07, eyes: "#ffd27a" }),
    person({ coat: "#7d8fa3", legs: "#2b3242", cap: "#2b3a55", hair: "#8d8880", shoe: "#1b1b20", mood: .1, armL: .2, armR: .5, elbow: 1.2 }), person({ coat: "#f3efe4", legs: "#1f2c55", long: 1, bag: "#a33b3b", shoe: "#1b1b20", mood: 1, armL: .3, armR: .3 })];
  who.forEach(p => s.add(p));
  const ground = add(s, new THREE.CircleGeometry(1, 40), flat("#aebfb2")); ground.visible = false;
  const discs = who.map(() => { const d = add(s, new THREE.CircleGeometry(.52, 48), toon("#b7c9bb"), 0, .005, 0, 1, 1, 1, -Math.PI / 2); d.layers.set(1); return d; });
  return { scene: s, who, discs, update() {} };
}
export { arm, STICK, lit, bulb, glow, vgrad, word, tiles, mint, waterMat, car };

// Ink-outlined toon renderer, SDF modelling helpers and canvas textures.
import * as THREE from "three";
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

const ramp = new THREE.DataTexture(new Uint8Array([120, 120, 190, 255]), 4, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;
export const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...o });
export const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });

export function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

export function add(parent, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const BOX = new THREE.BoxGeometry(), PLANE = new THREE.PlaneGeometry(), BALL = new THREE.SphereGeometry(1, 24, 16);
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 28);
export const box = (p, m, x, y, z, w, h, d, rx, ry, rz) => add(p, BOX, m, x, y, z, w, h, d, rx, ry, rz);

// Smooth union of tapered capsules [ax,ay,az, bx,by,bz, ra, rb], polygonised with surface nets.
// floorY cuts the solid flat, for hems.
export function sdf(prims, res, k, floorY = -1e3) {
  const f = (x, y, z) => {
    let d = 1e3;
    for (const [ax, ay, az, bx, by, bz, ra, rb] of prims) {
      const ux = bx - ax, uy = by - ay, uz = bz - az, l = ux * ux + uy * uy + uz * uz || 1e-9;
      const h = Math.min(1, Math.max(0, ((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / l));
      const e = Math.hypot(x - ax - ux * h, y - ay - uy * h, z - az - uz * h) - (ra + (rb - ra) * h);
      const q = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - q * q * k * 0.25;
    }
    return Math.max(d, floorY - y);
  };
  const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
  for (const p of prims) for (let i = 0; i < 3; i++) {
    lo[i] = Math.min(lo[i], p[i] - p[6], p[i + 3] - p[7]);
    hi[i] = Math.max(hi[i], p[i] + p[6], p[i + 3] + p[7]);
  }
  const n = lo.map((v, i) => { lo[i] = v - 2 * res; return Math.ceil((hi[i] - lo[i]) / res) + 3; });
  const [nx, ny, nz] = n, at = (i, j, l) => i + nx * (j + ny * l);
  const g = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1);
  for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    g[at(i, j, l)] = f(lo[0] + i * res, lo[1] + j * res, lo[2] + l * res);
  const pos = [], nor = [], idx = [];
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, sx = 0, sy = 0, sz = 0;
    const v = (a, b, d) => g[at(i + a, j + b, l + d)];
    const edge = (a, b) => {
      const p = v(...a), q = v(...b);
      if (p < 0 === q < 0) return;
      const m = p / (p - q);
      c++; sx += a[0] + (b[0] - a[0]) * m; sy += a[1] + (b[1] - a[1]) * m; sz += a[2] + (b[2] - a[2]) * m;
    };
    for (const a of [0, 1]) for (const b of [0, 1]) {
      edge([0, a, b], [1, a, b]); edge([a, 0, b], [a, 1, b]); edge([a, b, 0], [a, b, 1]);
    }
    if (!c) continue;
    const x = lo[0] + (i + sx / c) * res, y = lo[1] + (j + sy / c) * res, z = lo[2] + (l + sz / c) * res, e = res * 0.6;
    const w = V(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
    id[at(i, j, l)] = pos.length / 3;
    pos.push(x, y, z); nor.push(w.x, w.y, w.z);
  }
  const quad = (a, b, c, d, flip) => flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[at(i, j, l)] < 0;
    if (s !== g[at(i + 1, j, l)] < 0) quad(id[at(i, j - 1, l - 1)], id[at(i, j, l - 1)], id[at(i, j, l)], id[at(i, j - 1, l)], !s);
    if (s !== g[at(i, j + 1, l)] < 0) quad(id[at(i - 1, j, l - 1)], id[at(i - 1, j, l)], id[at(i, j, l)], id[at(i, j, l - 1)], !s);
    if (s !== g[at(i, j, l + 1)] < 0) quad(id[at(i - 1, j - 1, l)], id[at(i, j - 1, l)], id[at(i, j, l)], id[at(i - 1, j, l)], !s);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

export function createInk(stage) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  Object.assign(renderer.domElement.style, { width: "100%", height: "100%", display: "block" });
  stage.glContainer.appendChild(renderer.domElement);
  const color = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const geom = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const gMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 n; varying float d;
      #include <common>
      void main(){
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        n = transformedNormal; d = -mvPosition.z; }`,
    fragmentShader: `varying vec3 n; varying float d;
      void main(){ gl_FragColor = vec4(normalize(n) * (gl_FrontFacing ? 1. : -1.), d); }`,
  });
  const u = { c: { value: color.texture }, g: { value: geom.texture }, px: { value: new THREE.Vector2() },
    lens: { value: 0.1 }, ink: { value: new THREE.Color("#120d12") }, vig: { value: 0.35 }, asp: { value: 1 } };
  const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, depthTest: false,
    vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `varying vec2 v; uniform sampler2D c, g; uniform vec2 px; uniform float lens, vig, asp; uniform vec3 ink;
      vec4 G(vec2 p){ vec4 q = texture2D(g, p); if(q.a < .001) q.a = 300.; return q; }
      float line(vec2 p){
        vec4 o = G(p); float w = 1.5; float e = 0.;
        vec4 a = G(p+vec2(px.x*w,0.)), b = G(p-vec2(px.x*w,0.)), s = G(p+vec2(0.,px.y*w)), t = G(p-vec2(0.,px.y*w));
        float near = min(o.a, min(min(a.a,b.a), min(s.a,t.a)));
        float dd = max(abs(a.a+b.a-2.*o.a), abs(s.a+t.a-2.*o.a)) / near;
        float nn = max(1.-dot(a.xyz,b.xyz), 1.-dot(s.xyz,t.xyz));
        e = max(smoothstep(.05,.09,dd), smoothstep(.35,.6,nn) * smoothstep(60.,20.,near));
        return e * mix(1., .55, smoothstep(12., 60., near));
      }
      void main(){
        vec2 q = v - .5; vec2 m = vec2(q.x*asp, q.y); float r = dot(m,m) / (.25*(1.+asp*asp));
        vec2 p = .5 + q * (1. - lens*(1.-r));
        vec3 col = texture2D(c, p).rgb;
        vec2 h = px * .5;
        float e = (line(p+h) + line(p-h) + line(p+vec2(h.x,-h.y)) + line(p+vec2(-h.x,h.y))) * .25;
        col = mix(col, ink, e) * (1. - vig*r*r);
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }` }));
  const ps = new THREE.Scene(); ps.add(post); post.frustumCulled = false;
  const pc = new THREE.Camera();
  // Optional camera blur: a directional smear for whip pans plus a zoom blur for speed.
  const mid = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const bu = { c: { value: mid.texture }, dir: { value: new THREE.Vector2() }, zoom: { value: 0 }, fade: { value: 1 }, tint: { value: new THREE.Vector4(0, 0, 0, 0) }, wob: { value: 0 }, flash: { value: 0 } };
  const bs = new THREE.Scene(), bq = new THREE.Mesh(post.geometry, new THREE.ShaderMaterial({
    uniforms: bu, depthTest: false,
    vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `varying vec2 v; uniform sampler2D c; uniform vec2 dir; uniform float zoom, fade, wob, flash; uniform vec4 tint;
      void main(){
        vec2 w = v + .006 * step(.001, wob) * vec2(sin(v.y * 14. + wob * 2.1), cos(v.x * 11. + wob * 1.7)); vec2 q = v - vec2(.5, .52); vec2 d = dir + q * zoom * smoothstep(.12, .6, length(q)); vec3 s = vec3(0.);
        float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5;
        for (int i = 0; i < 24; i++) s += texture2D(c, clamp(w + d * ((float(i) + j) / 23. - .5), .001, .999)).rgb;
        s = mix(s / 24., tint.rgb, tint.a * (.55 + .45 * smoothstep(.1, .75, length(q)))); gl_FragColor = vec4(mix(s, vec3(1., .97, .88), flash) * fade, 1.);
        #include <colorspace_fragment>
      }` }));
  bq.frustumCulled = false; bs.add(bq);
  const size = () => {
    const { W, H } = stage;
    renderer.setSize(W, H, false);
    color.setSize(W, H); geom.setSize(W * 1.5, H * 1.5); mid.setSize(W, H);
    u.px.value.set(1 / W, 1 / H); u.asp.value = W / H;
  };
  size();
  return {
    renderer, size, uniforms: u, blur: bu,
    // Layer 1 holds sky and glow meshes that must not receive ink.
    render(scene, cam) {
      const sky = scene.background; scene.background = null; scene.overrideMaterial = gMat;
      cam.layers.set(0); renderer.setClearColor(0, 0);
      renderer.setRenderTarget(geom); renderer.render(scene, cam);
      scene.overrideMaterial = null; scene.background = sky; cam.layers.enable(1);
      renderer.setRenderTarget(color); renderer.render(scene, cam);
      const smear = bu.dir.value.lengthSq() > 1e-7 || bu.zoom.value > 0 || bu.fade.value < 1 || bu.tint.value.w > 0 || bu.flash.value > 0;
      renderer.setRenderTarget(smear ? mid : null); renderer.render(ps, pc);
      if (smear) { renderer.setRenderTarget(null); renderer.render(bs, pc); }
    },
  };
}

// main.js — renderer VIDEO 3D PERTAMA PENUH (6 beat, 1251 frame @30fps,
// "Gimana Sih Kalau Internet Mati Selama 7 Hari?").
//
// Adaptasi main.js motion-test (Fase 1: reset -> kamera -> applyGesture
// -> smoothing 0,4/frame) + grup hero per shot lazy pola POC 3.
// Varian via ?variant=: frugal (tanpa ink/DoF, shadow 1024, MSAA 0) dan
// ink (ink ON, shadow 2048, MSAA 0, DoF OFF). DoF tetap OFF di keduanya.
//
// Tiap frame:
//   kamera (drift) -> posisi/skala Benih -> setView + setExpression +
//   setPose('berdiri') (reset) -> applyGesture() (solver level sistem)
//   -> HALUSKAN (yaw + sudut lengan di-lerp menuju solusi solver,
//   faktor 0,4/frame, supaya transisi antar gestur/shot tidak pop)
//   -> nodAt (+=) -> updateAmbient (bob/tilt/blink/sway/awan/debu/daun/
//   rumput/bunga + ticks hero + penguat ekor shot) -> render.
// Kamera di-set SEBELUM applyGesture karena solver butuh matriks kamera.
//
// Debug visual gestur TIDAK PERNAH ditampilkan di video ini
// (GestureDebug dibuat tapi show() tidak pernah dipanggil — default
// MATI; diverifikasi per frame di laporan: debugVisibleAfter=false).
//
// Laporan gestur per frame tersedia di window.__gestureReport[f] dan
// ditulis driver ke gesture-report.json (sudut solver + sudut TERAPAK
// setelah smoothing, error re-proyeksi, koordinat layar).
//
// TANPA subtitle dalam bentuk apa pun (pita y 1440-1610 dibiarkan bersih;
// subtitle dikerjakan manual oleh Ageel setelah render). TANPA VO/audio.
import * as THREE from './lib/three.module.js';
import { buildBenih, setArmAngle, setExpression, setPose, setView, toonGradient } from '../../../engine/benih3d.js';
import { applyGesture, GestureDebug } from '../../../engine/gestures.js';
import { buildWorld } from './world3d.js';
import { buildDust, buildLeaves, updateAmbient } from './ambient3d.js';
import { HERO_BUILDERS } from './heroes3d.js';
import { TOTAL, SHOT_ID, shotAt, localF, camAt, lightFor, nodAt, expressionAt, viewAt, benihAt, gestureAt } from './story.js';

const VARIANTS = {
  frugal: { ink: false, dof: false, shadow: 1024, msaa: 0 },
  ink: { ink: true, dof: false, shadow: 2048, msaa: 0 }, // default hemat
};
const q = new URLSearchParams(location.search);
const variantName = VARIANTS[q.get('variant')] ? q.get('variant') : 'ink';
const V = VARIANTS[variantName];
window.variant = variantName;

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- ink / normal-depth contract (verbatim engine/main.js) ----------
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});

// ---------- sky (verbatim engine/main.js) ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunSize; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
sun.shadow.mapSize.set(V.shadow, V.shadow); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- Benih bersama + dunia bersama ----------
const benih = buildBenih(THREE, { bodyH: 1.4, view: 'depan', expression: 'penasaran', pose: 'berdiri' });
scene.add(benih);
const worldRoot = new THREE.Group();
const world = buildWorld(THREE, worldRoot);
scene.add(worldRoot);
const grad = toonGradient(THREE);
const dust = buildDust(THREE, scene, grad);
const leaves = buildLeaves(THREE, scene, grad);

// ---------- grup hero per shot (lazy, di-cache, ditukar saat cut) ----------
const shotCache = new Map(); // shotId -> { group, ticks } | null
let activeShotId = null;
let activeShotGroup = null;
function ensureShotGroup(shotId) {
  if (shotCache.has(shotId)) return shotCache.get(shotId);
  const builder = HERO_BUILDERS[shotId];
  const built = builder ? builder(THREE, grad) : null;
  shotCache.set(shotId, built);
  return built;
}
function switchShot(shotId) {
  if (shotId === activeShotId) return;
  if (activeShotGroup) scene.remove(activeShotGroup);
  activeShotGroup = null;
  const built = ensureShotGroup(shotId);
  if (built) { scene.add(built.group); activeShotGroup = built.group; }
  activeShotId = shotId;
}

const ambientCtx = { benih, clouds: world.clouds, dust, leaves, grass: world.grass, flowers: world.flowers, shotTicks: null, shotLf: 0, shotLen: 180 };

// Debug visual gestur (default SEMBUNYI — lihat engine/gestures.js).
const gestureDebug = new GestureDebug(THREE, scene);

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: V.msaa, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const inkU = { col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 1.6 }, fogCol: { value: new THREE.Color() },
  sat: { value: 1.0 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.18 }, flash: { value: 0 } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D col, nd; uniform vec2 res; uniform float px, sat, vig, flash; uniform vec3 fogCol, lift, gain; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<16;i++){ float a = float(i)*.785398 + (i>7 ? .39 : 0.); float k = i>7 ? .5 : 1.;
      vec2 o = vec2(cos(a), sin(a))*rr*k/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;            // character cards: never outlined by the world ink
      if (card) ds = 1e4;                        // sky
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.006, .02, (ds - d)/d));                           // depth jump, near side only
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9); // crease
    }
    return e * (1. - smoothstep(140., 520., d)*.8);
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb;
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }` }));
const dofU = { src: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 9.5 }, cinf: { value: 0 }, near: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
  float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  void main(){
    float c0 = coc(vUv);
    if (cinf < .5 || c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }` }));
dofScene.children[0].material.toneMapped = false;

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop); skyU.hor.value.set(L.skyHor); skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
  inkU.vig.value = L.vig ?? 0.18;
}
function placeSun(L, focus) {
  const az = rx(L.az), el = rx(L.el);
  tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  skyU.sunDir.value.copy(tmpV);
  sun.position.copy(focus).addScaledVector(tmpV, 80); sun.target.position.copy(focus);
  const ext = L.shadowExt || 25, sc = sun.shadow.camera;
  sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
}

const swapForNd = (on) => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip) { o.userData.vis0 = o.visible; o.visible = false; return; }
      if (o === sky || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
      o.material = o.userData.nd || ndMat;
    } else {
      o.material = o.userData.mat0; if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
    }
  });
};

// Statistik scene — hanya yang TERLIHAT (subtree visible=false dilewati),
// jadi angka ini = beban shot yang sedang aktif, bukan semua shot.
function sceneStats() {
  let meshes = 0, tris = 0;
  const walk = (o) => {
    if (!o.visible) return;
    if (o.isMesh) {
      meshes++;
      const geo = o.geometry;
      if (geo.index) tris += geo.index.count / 3;
      else if (geo.attributes.position) tris += geo.attributes.position.count / 3;
    }
    for (const c of o.children) walk(c);
  };
  walk(scene);
  return { meshes, tris: Math.round(tris), variant: variantName, shot: activeShotId };
}
window.__stats = sceneStats();
window.__gestureReport = {};

// --- state smoothing antar frame (transisi gestur tanpa pop) ---
// Sudut lengan + yaw di-lerp menuju nilai solver tiap frame (faktor 0,4
// -> konvergen ~8 frame). Selama hold, nilai solver hampir konstan
// (drift kamera pelan) sehingga sudut TERAPAK ~= sudut solver; error
// re-proyeksi di laporan berlaku untuk sudut solver.
const SMOOTH = 0.4;
let prevArm = { L: 0.5, R: -0.5 }; // posisi dasar berdiri
let prevYaw = 0;
const REST_ARM = { L: 0.5, R: -0.5 };

window.renderFrame = (f) => {
  const shot = shotAt(f);
  const lf = localF(f);
  if (!shot) throw new Error(`frame di luar TOTAL: ${f}`);
  const L = lightFor(f), C = camAt(f);
  applyLight(L);
  // --- tukar grup hero saat cut ---
  switchShot(shot.id);
  const built = ensureShotGroup(shot.id);
  ambientCtx.shotTicks = built ? built.ticks : null;
  ambientCtx.shotLf = lf;
  ambientCtx.shotLen = shot.b - shot.a + 1;
  // Kamera DULU (solver gestur butuh matriks kamera yang sudah final).
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  placeSun(L, new THREE.Vector3(...C.look));
  sky.position.copy(camera.position);

  // Posisi/skala Benih SEBELUM gestur (solver memakai posisi world).
  const B = benihAt(f);
  benih.position.x = B.pos[0]; benih.position.z = B.pos[2];
  benih.scale.setScalar(B.scale);
  // Reset model ke konfigurasi shot, lalu terapkan gestur level sistem.
  setView(benih, viewAt(f));
  setExpression(benih, expressionAt(f));
  setPose(benih, 'berdiri');
  benih.rotation.x = 0; benih.rotation.z = 0;
  const g = gestureAt(f);
  const target = new THREE.Vector3(...g.target);
  const report = applyGesture(THREE, benih, camera, {
    type: g.type, side: g.side, target, width: W, height: H,
  });
  report.shotId = shot.id;
  report.frame = f;
  report.debugOn = false;

  // --- haluskan yaw + sudut lengan menuju solusi solver ---
  const solvedYaw = benih.rotation.y;
  benih.rotation.y = prevYaw + (solvedYaw - prevYaw) * SMOOTH;
  prevYaw = benih.rotation.y;
  // Sudut lengan target: penunjuk = sudut solver; satunya santai
  // (point/look-at) atau menyambut ±1,0 (open-palm).
  let goalArm = { ...REST_ARM };
  if (g.type === 'point' && report.ok && report.angle != null) {
    goalArm[g.side] = report.angle;
  } else if (g.type === 'open-palm' && report.ok && report.angle != null) {
    goalArm[g.side] = report.angle;
    goalArm[g.side === 'R' ? 'L' : 'R'] = g.side === 'R' ? 1.0 : -1.0;
  }
  prevArm.L += (goalArm.L - prevArm.L) * SMOOTH;
  prevArm.R += (goalArm.R - prevArm.R) * SMOOTH;
  setArmAngle(benih, 'L', prevArm.L);
  setArmAngle(benih, 'R', prevArm.R);
  report.appliedAngleL = +prevArm.L.toFixed(4);
  report.appliedAngleR = +prevArm.R.toFixed(4);
  report.appliedYaw = +benih.rotation.y.toFixed(4);
  report.solvedYaw = +solvedYaw.toFixed(4);

  // Nod kecil (+=, setelah gestur) + ambient kontinu (bob/tilt/blink/
  // sway/awan/debu/daun/rumput/bunga + ticks hero — TANPA lengan).
  benih.rotation.x += nodAt(f);
  updateAmbient(f, ambientCtx);

  // Debug visual: TIDAK PERNAH show() di video ini — default MATI.
  gestureDebug.hide();
  report.debugVisibleAfter = gestureDebug.visible;
  window.__gestureReport[f] = report;
  window.__stats = sceneStats();

  // pass A: warna
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // pass B: normal + depth — jalan bila ink ATAU dof (perbaikan bug Step 0).
  const needNd = V.ink || V.dof;
  if (needNd) {
    const fog = scene.fog; scene.fog = null;
    const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
    swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
    scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  }
  if (V.ink) {
    // pass C: ink + grade
    inkU.px.value = 1.6; inkU.flash.value = window.DEBUG_E ? -1 : 0;
    renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
    dofU.src.value = rtInk.texture;
  } else {
    dofU.src.value = rtColor.texture;
  }
  // pass D: DoF — cinf 0 di kedua varian (DoF OFF), shader passthrough.
  dofU.focus.value = 9.5; dofU.cinf.value = V.dof ? 2.0 : 0; dofU.near.value = 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  return true;
};
window.TOTAL = TOTAL;
window.SHOT_ID = SHOT_ID;
window.ready = true;

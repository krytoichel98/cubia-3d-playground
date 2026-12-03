import * as THREE from 'three';

/* CUBIA ENGINE v5 — mobile · difficulty · coop · editor · music */

const DIFF = {
  easy:   { collect: 10, powers: 8, enemies: 4, enemySpd: 0.7, boss: false, label: 'Лёгкая' },
  normal: { collect: 12, powers: 6, enemies: 6, enemySpd: 1.0, boss: true,  label: 'Норма' },
  hard:   { collect: 16, powers: 5, enemies: 9, enemySpd: 1.35, boss: true, label: 'Сложная' },
};

let difficulty = 'normal';
let gameMode = 'solo'; // solo | coop
let editorMode = false;
let editTool = 'place';

const CFG = {
  worldSize: 52,
  playerSize: 0.72,
  moveSpeed: 9.4,
  sprintMult: 1.7,
  jumpForce: 12.2,
  doubleJumpForce: 10.2,
  gravity: -35,
  coyoteTime: 0.14,
  jumpBuffer: 0.15,
  airControl: 0.58,
  friction: 14,
  cameraDist: 6,
  cameraHeight: 2.5,
  cameraLerp: 10,
  magnetRadius: 7,
};

const C = {
  coral: 0xff6b6b, teal: 0x4ecdc4, sky: 0x45b7d1, mint: 0x96ceb4,
  cream: 0xffeaa7, purple: 0xa29bfe, pink: 0xfd79a8, gold: 0xffd700,
  grass: 0x3d8b4a, wall: 0x2c3e50, enemy: 0xff4757, boss: 0xc0392b,
  speed: 0x7efccf, jump: 0x74b9ff, magnet: 0xfd79a8, shield: 0xa29bfe,
  p2: 0x74b9ff,
};

let seed = Date.now() & 0xfffffff;
function rand() { seed = (seed * 16807 + 11) % 2147483647; return (seed - 1) / 2147483646; }
function rr(a, b) { return a + rand() * (b - a); }
function ri(a, b) { return Math.floor(rr(a, b + 1)); }

// textures
function canvas(s = 128) { const c = document.createElement('canvas'); c.width = c.height = s; return { c, x: c.getContext('2d') }; }
function toTex(c, rep = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  if (rep !== 1) t.repeat.set(rep, rep);
  return t;
}
function grassTex() {
  const { c, x } = canvas(128);
  x.fillStyle = '#2f7a3a'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const g = 35 + Math.random() * 50;
    x.fillStyle = `rgb(${25 + g * 0.25|0},${80 + g|0},${35 + g * 0.2|0})`;
    x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  return toTex(c, 16);
}
function blockTex(hex) {
  const { c, x } = canvas(64);
  const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 120; i++) {
    const d = (Math.random() - 0.5) * 30;
    x.fillStyle = `rgba(${Math.max(0, Math.min(255, r + d))|0},${Math.max(0, Math.min(255, g + d))|0},${Math.max(0, Math.min(255, b + d))|0},0.5)`;
    x.fillRect(Math.random() * 64, Math.random() * 64, 3, 3);
  }
  x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 3; x.strokeRect(2, 2, 60, 60);
  return toTex(c);
}
function wallTex() {
  const { c, x } = canvas(64);
  x.fillStyle = '#243447'; x.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 12) for (let xx = 0; xx < 64; xx += 24) {
    const ox = (y / 12) % 2 ? 12 : 0;
    x.fillStyle = '#2f4156'; x.fillRect(xx + ox, y, 22, 10);
  }
  return toTex(c, 4);
}
function goldTex() {
  const { c, x } = canvas(32);
  const g = x.createLinearGradient(0, 0, 32, 32);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(0.5, '#ffd700'); g.addColorStop(1, '#e17055');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  return toTex(c);
}
const TEX = { grass: grassTex(), wall: wallTex(), gold: goldTex(), blocks: new Map() };
function btex(h) { if (!TEX.blocks.has(h)) TEX.blocks.set(h, blockTex(h)); return TEX.blocks.get(h); }

// audio + music
const ACtx = window.AudioContext || window.webkitAudioContext;
let actx = null, musicOn = true, musicNodes = [];
function ensureAudio() { if (!actx) actx = new ACtx(); if (actx.state === 'suspended') actx.resume(); }
function tone(f, d, type = 'square', vol = 0.06, slide = 0) {
  if (!actx || !musicOn && type !== 'sine') { /* sfx always if actx */ }
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, actx.currentTime);
  if (slide) o.frequency.linearRampToValueAtTime(f + slide, actx.currentTime + d);
  g.gain.setValueAtTime(vol, actx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + d);
  o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + d);
}
const SFX = {
  jump: () => tone(230, 0.09, 'square', 0.05, 90),
  djump: () => tone(360, 0.08, 'square', 0.045, 120),
  collect: () => { tone(540, 0.05, 'sine', 0.08); setTimeout(() => tone(820, 0.09, 'sine', 0.06), 45); },
  power: () => { tone(460, 0.06, 'triangle', 0.08); setTimeout(() => tone(700, 0.1, 'triangle', 0.06), 50); },
  hit: () => tone(70, 0.2, 'sawtooth', 0.05, -40),
  land: () => tone(100, 0.04, 'triangle', 0.03),
  win: () => [523, 659, 784, 988].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'sine', 0.07), i * 75)),
};

function stopMusic() {
  musicNodes.forEach(n => { try { n.stop(); } catch (_) {} });
  musicNodes = [];
}
function startMusic() {
  stopMusic();
  if (!actx || !musicOn) return;
  const master = actx.createGain(); master.gain.value = 0.035; master.connect(actx.destination);
  const notes = [262, 294, 330, 349, 392, 440, 494, 523];
  const pattern = [0, 2, 4, 5, 4, 2, 0, 4, 5, 7, 5, 4, 2, 0, 2, 4];
  let step = 0;
  const beat = 0.28;
  function tick() {
    if (!musicOn || !actx) return;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'triangle';
    o.frequency.value = notes[pattern[step % pattern.length]];
    g.gain.setValueAtTime(0.001, actx.currentTime);
    g.gain.linearRampToValueAtTime(1, actx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + beat * 0.9);
    o.connect(g); g.connect(master);
    o.start(); o.stop(actx.currentTime + beat);
    musicNodes.push(o);
    step++;
    setTimeout(tick, beat * 1000);
  }
  tick();
}

document.getElementById('music-btn').addEventListener('click', () => {
  musicOn = !musicOn;
  document.getElementById('music-btn').textContent = musicOn ? '♪' : 'mute';
  ensureAudio();
  if (musicOn) startMusic(); else stopMusic();
});

// scene
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x8ec8f0, 40, 95);
{
  const sky = new THREE.Mesh(new THREE.SphereGeometry(85, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: new THREE.Color(0x4a90d9) }, bot: { value: new THREE.Color(0xd4ecff) } },
    vertexShader: `varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 top,bot;varying vec3 v;void main(){float h=smoothstep(-.25,.65,normalize(v).y);gl_FragColor=vec4(mix(bot,top,h),1.);}`,
  }));
  scene.add(sky);
}

const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 150);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.getElementById('game-container').appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xb0c4de, 0.4));
const sun = new THREE.DirectionalLight(0xfff3e0, 1.4);
sun.position.set(28, 50, 18); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1; sun.shadow.camera.far = 120;
sun.shadow.camera.left = sun.shadow.camera.bottom = -45;
sun.shadow.camera.right = sun.shadow.camera.top = 45;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0x87ceeb, 0x3a7d44, 0.3));

const worldGroup = new THREE.Group(); scene.add(worldGroup);
let solids = [], collects = [], powers = [], enemies = [], particles = [], customBlocks = [];

function clearWorld() {
  while (worldGroup.children.length) worldGroup.remove(worldGroup.children[0]);
  [...collects, ...powers, ...enemies].forEach(o => scene.remove(o.mesh));
  solids = []; collects = []; powers = []; enemies = []; customBlocks = [];
}

function addSolid(mesh) {
  worldGroup.add(mesh);
  mesh.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(mesh);
  solids.push({ min: b.min.clone(), max: b.max.clone(), mesh });
}

function makeBox(w, h, d, x, y, z, hex, custom = false) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ map: btex(hex), color: 0xffffff, roughness: 0.4, metalness: 0.08 })
  );
  mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.custom = custom; mesh.userData.hex = hex;
  addSolid(mesh);
  if (custom) customBlocks.push(mesh);
  return mesh;
}

const palette = [C.coral, C.teal, C.sky, C.mint, C.cream, C.purple, C.pink];

function generateWorld() {
  clearWorld();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(CFG.worldSize, CFG.worldSize),
    new THREE.MeshStandardMaterial({ map: TEX.grass, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; worldGroup.add(ground);

  const half = CFG.worldSize / 2, wh = 4.5;
  const wm = new THREE.MeshStandardMaterial({ map: TEX.wall, roughness: 0.85 });
  [[CFG.worldSize + 2, 1.4, 0, -half - 0.7], [CFG.worldSize + 2, 1.4, 0, half + 0.7],
   [1.4, CFG.worldSize + 2, -half - 0.7, 0], [1.4, CFG.worldSize + 2, half + 0.7, 0]].forEach(([w, d, x, z]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, wh, d), wm);
    m.position.set(x, wh / 2, z); m.castShadow = m.receiveShadow = true; addSolid(m);
  });

  makeBox(7, 0.4, 7, 0, 0.2, 0, 0x4a7040);
  for (let i = 0; i < 18; i++) {
    const s = 1.1 + rand() * 2; const x = rr(-half + 4, half - 4), z = rr(-half + 4, half - 4);
    if (Math.hypot(x, z) < 6) continue;
    makeBox(s, s, s, x, s / 2, z, palette[i % palette.length]);
  }
  for (let i = 0; i < 12; i++) {
    const w = 2 + rand() * 3, d = 1.5 + rand() * 2.5, h = 0.5 + rand() * 0.3;
    makeBox(w, h, d, rr(-half + 5, half - 5), 2 + rand() * 3.5, rr(-half + 5, half - 5), palette[(i + 2) % palette.length]);
  }
  for (let i = 0; i < 8; i++) {
    const x = rr(-half + 7, half - 7), z = rr(-half + 7, half - 7);
    if (Math.hypot(x, z) < 7) continue;
    const levels = 2 + ri(0, 3);
    for (let l = 0; l < levels; l++) makeBox(1.4 - l * 0.1, 0.55, 1.4 - l * 0.1, x, 1.3 + l * 1.25, z, palette[(i + l) % palette.length]);
  }

  spawnCollects(); spawnPowers(); spawnEnemies();
}

function spawnCollects() {
  collects.forEach(c => scene.remove(c.mesh)); collects = [];
  const n = DIFF[difficulty].collect;
  for (let i = 0; i < n; i++) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48),
      new THREE.MeshStandardMaterial({ map: TEX.gold, emissive: C.gold, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.5 }));
    mesh.castShadow = true;
    const high = rand() > 0.4;
    mesh.position.set(rr(-CFG.worldSize / 2 + 5, CFG.worldSize / 2 - 5), high ? 2.8 + rand() * 4 : 0.55 + rand() * 1.8, rr(-CFG.worldSize / 2 + 5, CFG.worldSize / 2 - 5));
    scene.add(mesh);
    collects.push({ mesh, baseY: mesh.position.y, phase: rand() * 6 });
  }
  document.getElementById('total').textContent = n;
}

const PTYPES = [
  { id: 'speed', color: C.speed, dur: 7 },
  { id: 'jump', color: C.jump, dur: 8 },
  { id: 'magnet', color: C.magnet, dur: 7 },
  { id: 'shield', color: C.shield, dur: 6 },
];

function spawnPowers() {
  powers.forEach(p => scene.remove(p.mesh)); powers = [];
  const n = DIFF[difficulty].powers;
  for (let i = 0; i < n; i++) {
    const type = PTYPES[i % PTYPES.length];
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.38),
      new THREE.MeshStandardMaterial({ color: type.color, emissive: type.color, emissiveIntensity: 0.55, roughness: 0.25, transparent: true, opacity: 0.9 }));
    mesh.position.set(rr(-CFG.worldSize / 2 + 6, CFG.worldSize / 2 - 6), 1.2 + rand() * 3.5, rr(-CFG.worldSize / 2 + 6, CFG.worldSize / 2 - 6));
    scene.add(mesh);
    powers.push({ mesh, type, baseY: mesh.position.y, phase: rand() * 6 });
  }
}

function spawnEnemies() {
  enemies.forEach(e => scene.remove(e.mesh)); enemies = [];
  const n = DIFF[difficulty].enemies;
  const spdMul = DIFF[difficulty].enemySpd;
  for (let i = 0; i < n; i++) {
    const isBoss = DIFF[difficulty].boss && i === 0;
    const size = isBoss ? 1.3 : 0.82;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size),
      new THREE.MeshStandardMaterial({ color: isBoss ? C.boss : C.enemy, emissive: isBoss ? 0x4a0000 : 0x551111, emissiveIntensity: 0.4, roughness: 0.35 }));
    mesh.castShadow = true;
    const x = rr(-CFG.worldSize / 2 + 9, CFG.worldSize / 2 - 9), z = rr(-CFG.worldSize / 2 + 9, CFG.worldSize / 2 - 9);
    mesh.position.set(x, size / 2 + 0.05, z);
    scene.add(mesh);
    enemies.push({
      mesh, isBoss, size,
      origin: new THREE.Vector3(x, size / 2 + 0.05, z),
      angle: rand() * 6, radius: isBoss ? 5 + rand() * 4 : 3 + rand() * 4,
      speed: (isBoss ? 0.85 : 0.7 + rand()) * spdMul, bounce: rand() * 6, chase: isBoss,
    });
  }
}

function burst(pos, color, n = 10) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
    m.position.copy(pos); scene.add(m);
    particles.push({ mesh: m, vel: new THREE.Vector3((rand() - 0.5) * 7, rand() * 5 + 2, (rand() - 0.5) * 7), life: 0.45 + rand() * 0.4 });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life -= dt;
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); continue; }
    p.vel.y -= 20 * dt; p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.material.opacity = Math.max(0, p.life * 1.5);
    p.mesh.scale.setScalar(Math.max(0.05, p.life * 1.4));
  }
}

// players
function createPlayer(color, isP2 = false) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.12 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(CFG.playerSize, CFG.playerSize, CFG.playerSize), mat);
  body.castShadow = true; g.add(body);
  const eyeM = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const pupilM = new THREE.MeshStandardMaterial({ color: 0x111111 });
  [-0.18, 0.18].forEach(ox => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.05), eyeM);
    eye.position.set(ox, 0.12, CFG.playerSize / 2 - 0.01); g.add(eye);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.06), pupilM);
    pupil.position.set(ox, 0.12, CFG.playerSize / 2 + 0.02); g.add(pupil);
  });
  const shield = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10),
    new THREE.MeshBasicMaterial({ color: C.shield, transparent: true, opacity: 0, wireframe: true }));
  g.add(shield);
  g.position.set(isP2 ? 2 : 0, CFG.playerSize / 2 + 0.5, isP2 ? 2 : 0);
  scene.add(g);
  return {
    group: g, body, mat, shield,
    vel: new THREE.Vector3(), onGround: false, jumps: 2, coyote: 0, jumpBuf: 0,
    invuln: 0, active: { speed: 0, jump: 0, magnet: 0, shield: 0 },
    look: { x: isP2 ? 0.4 : 0, y: 0.28 }, color,
  };
}

let p1 = createPlayer(0xff6b6b, false);
let p2 = null;

// input
const keys = {};
const joy = { x: 0, y: 0 };
let sprintTouch = false;
let lookTouchId = null, lookLast = null;

document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); p1.jumpBuf = CFG.jumpBuffer; }
  if (e.code === 'Numpad0' || e.code === 'ControlRight') { if (p2) p2.jumpBuf = CFG.jumpBuffer; }
});
document.addEventListener('keyup', e => { keys[e.code] = false; });

let pointerLocked = false;
renderer.domElement.addEventListener('click', () => {
  if (gameActive && !editorMode && !isMobile()) renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => { pointerLocked = document.pointerLockElement === renderer.domElement; });
document.addEventListener('mousemove', e => {
  if (!pointerLocked || !gameActive) return;
  p1.look.x -= e.movementX * 0.0022;
  p1.look.y = Math.max(-0.35, Math.min(1.15, p1.look.y - e.movementY * 0.002));
});

function isMobile() {
  return window.matchMedia('(max-width: 900px), (pointer: coarse)').matches;
}

// mobile joystick
const joyEl = document.getElementById('joystick'), knob = document.getElementById('knob');
function hJoy(cx, cy) {
  const r = joyEl.getBoundingClientRect();
  let dx = (cx - r.left - r.width / 2) / (r.width / 2);
  let dy = (cy - r.top - r.height / 2) / (r.height / 2);
  const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
  joy.x = dx; joy.y = -dy;
  knob.style.transform = `translate(calc(-50% + ${dx * 36}px), calc(-50% + ${dy * 36}px))`;
}
function bindTouch(el, onStart, onMove, onEnd) {
  el.addEventListener('touchstart', e => { e.preventDefault(); onStart(e); }, { passive: false });
  el.addEventListener('touchmove', e => { e.preventDefault(); onMove(e); }, { passive: false });
  el.addEventListener('touchend', e => { e.preventDefault(); onEnd(e); }, { passive: false });
  el.addEventListener('touchcancel', e => { onEnd(e); }, { passive: false });
}
bindTouch(joyEl,
  e => hJoy(e.touches[0].clientX, e.touches[0].clientY),
  e => hJoy(e.touches[0].clientX, e.touches[0].clientY),
  () => { joy.x = joy.y = 0; knob.style.transform = 'translate(-50%,-50%)'; }
);

document.getElementById('jump-btn').addEventListener('touchstart', e => { e.preventDefault(); p1.jumpBuf = CFG.jumpBuffer; }, { passive: false });
document.getElementById('sprint-btn').addEventListener('touchstart', e => { e.preventDefault(); sprintTouch = true; }, { passive: false });
document.getElementById('sprint-btn').addEventListener('touchend', () => { sprintTouch = false; });

// look zone (right side drag)
const lookZone = document.getElementById('look-zone');
bindTouch(lookZone,
  e => { const t = e.changedTouches[0]; lookTouchId = t.identifier; lookLast = { x: t.clientX, y: t.clientY }; },
  e => {
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouchId && lookLast) {
        p1.look.x -= (t.clientX - lookLast.x) * 0.005;
        p1.look.y = Math.max(-0.35, Math.min(1.15, p1.look.y - (t.clientY - lookLast.y) * 0.004));
        lookLast = { x: t.clientX, y: t.clientY };
      }
    }
  },
  e => {
    for (const t of e.changedTouches) if (t.identifier === lookTouchId) { lookTouchId = null; lookLast = null; }
  }
);

// editor click place
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', e => {
  if (!editorMode) return;
  const rect = renderer.domElement.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  if (editTool === 'remove') {
    const hits = raycaster.intersectObjects(customBlocks, false);
    if (hits.length) {
      const m = hits[0].object;
      worldGroup.remove(m);
      solids = solids.filter(s => s.mesh !== m);
      customBlocks = customBlocks.filter(b => b !== m);
    }
    return;
  }
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(plane, hit)) {
    const gx = Math.round(hit.x), gz = Math.round(hit.z);
    if (editTool === 'spawn') {
      p1.group.position.set(gx, CFG.playerSize / 2 + 0.5, gz);
    } else {
      makeBox(1.2, 1.2, 1.2, gx, 0.6, gz, palette[ri(0, palette.length - 1)], true);
    }
  }
});

// UI state
let gameActive = false, score = 0, points = 0, startTime = 0, combo = 0, comboTimer = 0;
const HS = 'cubia_v5_best';
function getBest() { const v = localStorage.getItem(HS); return v ? parseFloat(v) : null; }
function setBest(t) { const p = getBest(); if (p === null || t < p) { localStorage.setItem(HS, String(t)); return true; } return false; }
function refreshBest() {
  const b = getBest(); const t = b != null ? b.toFixed(1) + 's' : '—';
  document.getElementById('best-display').textContent = t;
  document.getElementById('menu-best').textContent = 'Лучшее время: ' + t;
}
refreshBest();

function updateModeBadge() {
  document.getElementById('mode-badge').textContent = `${DIFF[difficulty].label} · ${gameMode === 'coop' ? '2P' : '1P'}`;
}

document.querySelectorAll('#diff-row .chip').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#diff-row .chip').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    difficulty = btn.dataset.diff;
    updateModeBadge(); generateWorld();
  });
});
document.querySelectorAll('#mode-row .chip').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#mode-row .chip').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    gameMode = btn.dataset.mode;
    updateModeBadge();
  });
});
document.querySelectorAll('.color-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    p1.mat.color.setHex(parseInt(btn.dataset.color.replace('#', '0x')));
    p1.color = p1.mat.color.getHex();
  });
});
document.querySelectorAll('#editor-bar [data-edit]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#editor-bar [data-edit]').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    editTool = btn.dataset.edit;
  });
});

function enterEditor() {
  editorMode = true; gameActive = false;
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('game-over').classList.add('hidden');
  document.getElementById('editor-bar').classList.add('show');
  document.exitPointerLock?.();
  camera.position.set(12, 18, 12); camera.lookAt(0, 0, 0);
}
function exitEditor() {
  editorMode = false;
  document.getElementById('editor-bar').classList.remove('show');
  document.getElementById('start-screen').classList.remove('hidden');
}

document.getElementById('editor-btn').addEventListener('click', enterEditor);
document.getElementById('editor-exit').addEventListener('click', exitEditor);
document.getElementById('editor-play').addEventListener('click', () => { exitEditor(); startGame(); });

function ensureP2() {
  if (gameMode === 'coop' && !p2) {
    p2 = createPlayer(C.p2, true);
  } else if (gameMode !== 'coop' && p2) {
    scene.remove(p2.group); p2 = null;
  }
}

function startGame() {
  ensureAudio(); startMusic();
  ensureP2();
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('game-over').classList.add('hidden');
  score = 0; points = 0; combo = 0; comboTimer = 0;
  document.getElementById('score').textContent = '0';
  document.getElementById('points').textContent = '0';
  document.getElementById('combo').textContent = '';
  document.getElementById('power-status').textContent = '';
  [p1, p2].filter(Boolean).forEach((p, i) => {
    p.group.position.set(i * 2, CFG.playerSize / 2 + 0.7, i * 2);
    p.vel.set(0, 0, 0); p.jumps = 2; p.onGround = false; p.invuln = 0;
    Object.keys(p.active).forEach(k => p.active[k] = 0);
    p.shield.material.opacity = 0;
  });
  if (collects.length === 0) spawnCollects();
  startTime = performance.now();
  gameActive = true;
  if (!isMobile()) renderer.domElement.requestPointerLock();
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', () => { seed = Date.now() & 0xfffffff; generateWorld(); startGame(); });
document.getElementById('regen-btn').addEventListener('click', () => { seed = Date.now() & 0xfffffff; generateWorld(); });

function endGame() {
  gameActive = false; document.exitPointerLock?.(); SFX.win();
  const t = (performance.now() - startTime) / 1000;
  document.getElementById('final-time').textContent = t.toFixed(1);
  document.getElementById('final-points').textContent = points;
  const isNew = setBest(t); refreshBest();
  document.getElementById('record-msg').textContent = isNew ? '★ Новый рекорд!' : (getBest() != null ? `Рекорд: ${getBest().toFixed(1)}s` : '');
  document.getElementById('game-over').classList.remove('hidden');
}

function resolve(pos, vel, hs) {
  let grounded = false;
  const min = new THREE.Vector3(pos.x - hs, pos.y - hs, pos.z - hs);
  const max = new THREE.Vector3(pos.x + hs, pos.y + hs, pos.z + hs);
  for (const s of solids) {
    if (max.x <= s.min.x || min.x >= s.max.x || max.y <= s.min.y || min.y >= s.max.y || max.z <= s.min.z || min.z >= s.max.z) continue;
    const px = Math.min(max.x - s.min.x, s.max.x - min.x);
    const py = Math.min(max.y - s.min.y, s.max.y - min.y);
    const pz = Math.min(max.z - s.min.z, s.max.z - min.z);
    if (py <= px && py <= pz) {
      if (pos.y > (s.min.y + s.max.y) * 0.5) { pos.y = s.max.y + hs; if (vel.y < 0) { vel.y = 0; grounded = true; } }
      else { pos.y = s.min.y - hs; if (vel.y > 0) vel.y = 0; }
    } else if (px <= pz) {
      pos.x = pos.x > (s.min.x + s.max.x) * 0.5 ? s.max.x + hs : s.min.x - hs; vel.x = 0;
    } else {
      pos.z = pos.z > (s.min.z + s.max.z) * 0.5 ? s.max.z + hs : s.min.z - hs; vel.z = 0;
    }
    min.set(pos.x - hs, pos.y - hs, pos.z - hs); max.set(pos.x + hs, pos.y + hs, pos.z + hs);
  }
  if (pos.y < hs) { pos.y = hs; if (vel.y < 0) vel.y = 0; grounded = true; }
  const b = CFG.worldSize / 2 - hs - 0.6;
  pos.x = Math.max(-b, Math.min(b, pos.x)); pos.z = Math.max(-b, Math.min(b, pos.z));
  return grounded;
}

const playerHalf = CFG.playerSize / 2;
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3(), desiredCam = new THREE.Vector3();
const vignette = document.getElementById('damage-vignette');

function updatePlayer(p, dt, input) {
  for (const k of Object.keys(p.active)) if (p.active[k] > 0) p.active[k] = Math.max(0, p.active[k] - dt);
  if (p.invuln > 0) p.invuln -= dt;
  p.shield.material.opacity = p.active.shield > 0 ? 0.28 : 0;
  p.shield.rotation.y += dt * 2;
  p.body.visible = p.invuln <= 0 || Math.floor(p.invuln * 12) % 2 === 0;

  const fwd = new THREE.Vector3(-Math.sin(p.look.x), 0, -Math.cos(p.look.x));
  const right = new THREE.Vector3(Math.cos(p.look.x), 0, -Math.sin(p.look.x));
  let spd = CFG.moveSpeed * (input.sprint ? CFG.sprintMult : 1);
  if (p.active.speed > 0) spd *= 1.55;
  const ctrl = p.onGround ? 1 : CFG.airControl;
  const wish = new THREE.Vector3().addScaledVector(fwd, input.z).addScaledVector(right, input.x);
  if (wish.lengthSq() > 0) wish.normalize();
  p.vel.x += (wish.x * spd - p.vel.x) * Math.min(1, CFG.friction * ctrl * dt);
  p.vel.z += (wish.z * spd - p.vel.z) * Math.min(1, CFG.friction * ctrl * dt);
  p.vel.y += CFG.gravity * dt;

  if (p.onGround) { p.coyote = CFG.coyoteTime; p.jumps = 2; } else p.coyote -= dt;
  p.jumpBuf -= dt;
  const jMul = p.active.jump > 0 ? 1.35 : 1;
  if (p.jumpBuf > 0 && (p.coyote > 0 || p.jumps > 0)) {
    const dbl = !p.onGround && p.coyote <= 0;
    p.vel.y = (dbl ? CFG.doubleJumpForce : CFG.jumpForce) * jMul;
    p.jumps--; p.coyote = 0; p.jumpBuf = 0; p.onGround = false;
    if (dbl) SFX.djump(); else SFX.jump();
    p.body.scale.set(1.28, 0.68, 1.28);
  }

  p.group.position.x += p.vel.x * dt;
  p.group.position.y += p.vel.y * dt;
  p.group.position.z += p.vel.z * dt;
  const was = p.onGround;
  p.onGround = resolve(p.group.position, p.vel, playerHalf);
  if (p.onGround && !was) { SFX.land(); p.body.scale.set(1.2, 0.72, 1.2); }
  p.body.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.pow(0.008, dt));

  if (wish.lengthSq() > 0.01) {
    let diff = Math.atan2(wish.x, wish.z) - p.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.group.rotation.y += diff * Math.min(1, 14 * dt);
  }
}

function update(dt) {
  collects.forEach(c => {
    c.mesh.rotation.y += dt * 2.2;
    c.mesh.position.y = c.baseY + Math.sin(performance.now() * 0.003 + c.phase) * 0.18;
  });
  powers.forEach(p => {
    p.mesh.rotation.y += dt * 2.8;
    p.mesh.position.y = p.baseY + Math.sin(performance.now() * 0.004 + p.phase) * 0.22;
  });
  enemies.forEach(e => {
    if (e.chase && gameActive) {
      const target = p1.group.position;
      const toP = target.clone().sub(e.mesh.position); toP.y = 0;
      if (toP.length() < 16) {
        toP.normalize();
        e.mesh.position.x += toP.x * e.speed * 1.7 * dt;
        e.mesh.position.z += toP.z * e.speed * 1.7 * dt;
        e.mesh.rotation.y = Math.atan2(toP.x, toP.z);
      } else {
        e.angle += e.speed * 0.4 * dt;
        e.mesh.position.x = e.origin.x + Math.cos(e.angle) * e.radius;
        e.mesh.position.z = e.origin.z + Math.sin(e.angle) * e.radius;
      }
    } else {
      e.angle += e.speed * dt;
      e.mesh.position.x = e.origin.x + Math.cos(e.angle) * e.radius;
      e.mesh.position.z = e.origin.z + Math.sin(e.angle) * e.radius;
      e.mesh.rotation.y = -e.angle + Math.PI / 2;
    }
    e.bounce += dt * 3;
    e.mesh.position.y = e.size / 2 + 0.05 + Math.abs(Math.sin(e.bounce)) * 0.22;
  });
  updateParticles(dt);

  if (editorMode) {
    // orbit camera slowly
    const t = performance.now() * 0.00015;
    camera.position.set(Math.cos(t) * 22, 16, Math.sin(t) * 22);
    camera.lookAt(0, 1, 0);
    return;
  }

  if (!gameActive) return;

  // P1 input
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz++; if (keys.KeyS || keys.ArrowDown) iz--;
  if (keys.KeyA || keys.ArrowLeft) ix--; if (keys.KeyD || keys.ArrowRight) ix++;
  // on mobile arrows also used — ok; joy overrides add
  ix += joy.x; iz += joy.y;
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const sprint = keys.ShiftLeft || keys.ShiftRight || sprintTouch;
  updatePlayer(p1, dt, { x: ix, z: iz, sprint });

  // P2 (IJKL + numpad jump already) — use IJKL and right shift
  if (p2) {
    let x2 = 0, z2 = 0;
    if (keys.KeyI) z2++; if (keys.KeyK) z2--; if (keys.KeyJ) x2--; if (keys.KeyL) x2++;
    // face camera-relative using p2 look locked forward-ish: use world axes for simplicity
    // map to p2.look based camera shared — use same camera look for movement relative
    p2.look.x = p1.look.x; p2.look.y = p1.look.y;
    updatePlayer(p2, dt, { x: x2, z: z2, sprint: keys.ShiftRight });
  }

  // camera follow midpoint in coop
  const focus = p2
    ? p1.group.position.clone().add(p2.group.position).multiplyScalar(0.5)
    : p1.group.position;
  const off = new THREE.Vector3(
    Math.sin(p1.look.x) * CFG.cameraDist * Math.cos(p1.look.y),
    CFG.cameraHeight + Math.sin(p1.look.y) * CFG.cameraDist * 0.9,
    Math.cos(p1.look.x) * CFG.cameraDist * Math.cos(p1.look.y)
  );
  desiredCam.copy(focus).add(off);
  camera.position.lerp(desiredCam, 1 - Math.exp(-CFG.cameraLerp * dt));
  camTarget.copy(focus).add(new THREE.Vector3(0, 0.5, 0));
  camera.lookAt(camTarget);

  // powers UI from p1
  const parts = [];
  if (p1.active.speed > 0) parts.push(`Скор ${p1.active.speed.toFixed(0)}`);
  if (p1.active.jump > 0) parts.push(`Прыж ${p1.active.jump.toFixed(0)}`);
  if (p1.active.magnet > 0) parts.push(`Магн ${p1.active.magnet.toFixed(0)}`);
  if (p1.active.shield > 0) parts.push(`Щит ${p1.active.shield.toFixed(0)}`);
  document.getElementById('power-status').textContent = parts.join(' · ');
  if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }
  document.getElementById('combo').textContent = combo >= 2 ? `COMBO ×${combo}` : '';
  vignette.style.opacity = p1.invuln > 0.8 ? '0.65' : p1.invuln > 0 ? String(p1.invuln * 0.35) : '0';

  const players = [p1, p2].filter(Boolean);

  // magnet
  players.forEach(pl => {
    if (pl.active.magnet > 0) {
      collects.forEach(c => {
        if (pl.group.position.distanceTo(c.mesh.position) < CFG.magnetRadius)
          c.mesh.position.lerp(pl.group.position, 1 - Math.exp(-7 * dt));
      });
    }
  });

  // collect gold
  for (let i = collects.length - 1; i >= 0; i--) {
    const c = collects[i];
    for (const pl of players) {
      if (pl.group.position.distanceTo(c.mesh.position) < 1.2) {
        burst(c.mesh.position, C.gold, 12);
        scene.remove(c.mesh); collects.splice(i, 1);
        score++; combo++; comboTimer = 2.5;
        points += 100 * combo;
        document.getElementById('score').textContent = score;
        document.getElementById('points').textContent = points;
        SFX.collect(); pl.body.scale.set(1.35, 0.62, 1.35);
        if (score >= DIFF[difficulty].collect) endGame();
        break;
      }
    }
  }

  // powers
  for (let i = powers.length - 1; i >= 0; i--) {
    const pw = powers[i];
    for (const pl of players) {
      if (pl.group.position.distanceTo(pw.mesh.position) < 1.3) {
        burst(pw.mesh.position, pw.type.color, 14);
        scene.remove(pw.mesh); powers.splice(i, 1);
        pl.active[pw.type.id] = pw.type.dur;
        points += 50; document.getElementById('points').textContent = points;
        SFX.power();
        break;
      }
    }
  }

  // enemies
  for (const pl of players) {
    if (pl.invuln > 0 || pl.active.shield > 0) continue;
    for (const e of enemies) {
      if (pl.group.position.distanceTo(e.mesh.position) < e.size * 0.7 + 0.45) {
        SFX.hit(); pl.invuln = e.isBoss ? 1.7 : 1.25;
        const away = pl.group.position.clone().sub(e.mesh.position).normalize();
        pl.vel.x += away.x * (e.isBoss ? 16 : 12);
        pl.vel.z += away.z * (e.isBoss ? 16 : 12);
        pl.vel.y = 8;
        combo = 0;
        if (score > 0) {
          score--; document.getElementById('score').textContent = score;
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48),
            new THREE.MeshStandardMaterial({ map: TEX.gold, emissive: C.gold, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.5 }));
          mesh.position.copy(pl.group.position).add(new THREE.Vector3(rr(-3, 3), 2, rr(-3, 3)));
          scene.add(mesh);
          collects.push({ mesh, baseY: mesh.position.y, phase: rand() * 6 });
        }
        break;
      }
    }
  }

  document.getElementById('timer').textContent = ((performance.now() - startTime) / 1000).toFixed(1);
}

function animate() {
  requestAnimationFrame(animate);
  update(Math.min(clock.getDelta(), 0.05));
  renderer.render(scene, camera);
}

generateWorld();
animate();
updateModeBadge();

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// prevent page scroll on mobile
document.body.addEventListener('touchmove', e => { if (e.target.closest('#start-screen') || e.target.closest('#game-over')) return; e.preventDefault(); }, { passive: false });

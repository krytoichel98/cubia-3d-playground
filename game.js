import * as THREE from 'three';

/* ============================================================
   CUBIA ENGINE v4 ULTRA
   ============================================================ */

const CFG = {
  worldSize: 56,
  collectCount: 14,
  powerCount: 7,
  enemyCount: 7,
  playerSize: 0.74,
  moveSpeed: 9.5,
  sprintMult: 1.75,
  jumpForce: 12.5,
  doubleJumpForce: 10.5,
  gravity: -36,
  coyoteTime: 0.14,
  jumpBuffer: 0.15,
  airControl: 0.6,
  friction: 15,
  cameraDist: 6.2,
  cameraHeight: 2.6,
  cameraLerp: 10,
  magnetRadius: 7.5,
  trailEvery: 0.04,
};

const C = {
  coral: 0xff6b6b, teal: 0x4ecdc4, sky: 0x45b7d1, mint: 0x96ceb4,
  cream: 0xffeaa7, purple: 0xa29bfe, pink: 0xfd79a8, gold: 0xffd700,
  grass: 0x3d8b4a, wall: 0x2c3e50, enemy: 0xff4757, boss: 0xc0392b,
  speed: 0x7efccf, jump: 0x74b9ff, magnet: 0xfd79a8, shield: 0xa29bfe,
  skyTop: 0x4a90d9, skyBot: 0xd4ecff,
};

// ---------- RNG ----------
let seed = Date.now() & 0xfffffff;
function rand() { seed = (seed * 16807 + 11) % 2147483647; return (seed - 1) / 2147483646; }
function rr(a, b) { return a + rand() * (b - a); }
function ri(a, b) { return Math.floor(rr(a, b + 1)); }

// ---------- TEXTURES ----------
function canvas(s = 128) {
  const c = document.createElement('canvas'); c.width = c.height = s;
  return { c, x: c.getContext('2d') };
}
function toTex(c, rep = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  if (rep !== 1) t.repeat.set(rep, rep);
  return t;
}
function grassTex() {
  const { c, x } = canvas(256);
  x.fillStyle = '#2f7a3a'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const g = 35 + Math.random() * 55;
    x.fillStyle = `rgb(${25 + g * 0.25},${80 + g},${35 + g * 0.2})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }
  x.strokeStyle = 'rgba(15,50,20,0.2)'; x.lineWidth = 1;
  for (let i = 0; i < 256; i += 16) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke();
  }
  return toTex(c, 20);
}
function blockTex(hex) {
  const { c, x } = canvas(64);
  const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 180; i++) {
    const d = (Math.random() - 0.5) * 36;
    x.fillStyle = `rgba(${clamp(r + d)},${clamp(g + d)},${clamp(b + d)},0.5)`;
    x.fillRect(Math.random() * 64, Math.random() * 64, 3, 3);
  }
  x.strokeStyle = 'rgba(255,255,255,0.28)'; x.lineWidth = 3; x.strokeRect(2, 2, 60, 60);
  x.strokeStyle = 'rgba(0,0,0,0.28)'; x.lineWidth = 2; x.strokeRect(5, 5, 54, 54);
  const gr = x.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.22)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0)');
  gr.addColorStop(1, 'rgba(0,0,0,0.15)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return toTex(c);
}
function wallTex() {
  const { c, x } = canvas(128);
  x.fillStyle = '#243447'; x.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    for (let xx = 0; xx < 128; xx += 32) {
      const ox = (y / 16) % 2 === 0 ? 0 : 16;
      x.fillStyle = Math.random() > 0.5 ? '#2f4156' : '#243447';
      x.fillRect(xx + ox, y, 30, 14);
      x.strokeStyle = 'rgba(0,0,0,0.4)'; x.strokeRect(xx + ox, y, 30, 14);
    }
  }
  return toTex(c, 5);
}
function goldTex() {
  const { c, x } = canvas(64);
  const gr = x.createLinearGradient(0, 0, 64, 64);
  gr.addColorStop(0, '#fff3c4'); gr.addColorStop(0.35, '#ffd700');
  gr.addColorStop(0.7, '#f39c12'); gr.addColorStop(1, '#e17055');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(255,255,255,0.4)'; x.fillRect(6, 6, 22, 14);
  x.strokeStyle = 'rgba(255,255,255,0.45)'; x.lineWidth = 3; x.strokeRect(3, 3, 58, 58);
  return toTex(c);
}
function clamp(n) { return Math.max(0, Math.min(255, n | 0)); }

const TEX = { grass: grassTex(), wall: wallTex(), gold: goldTex(), blocks: new Map() };
function btex(h) { if (!TEX.blocks.has(h)) TEX.blocks.set(h, blockTex(h)); return TEX.blocks.get(h); }

// ---------- AUDIO ----------
const ACtx = window.AudioContext || window.webkitAudioContext;
let actx = null;
function ensureAudio() { if (!actx) actx = new ACtx(); if (actx.state === 'suspended') actx.resume(); }
function tone(f, d, type = 'square', vol = 0.07, slide = 0) {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, actx.currentTime);
  if (slide) o.frequency.linearRampToValueAtTime(f + slide, actx.currentTime + d);
  g.gain.setValueAtTime(vol, actx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + d);
  o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + d);
}
const SFX = {
  jump: () => tone(230, 0.1, 'square', 0.055, 100),
  djump: () => tone(360, 0.09, 'square', 0.05, 140),
  collect: () => { tone(540, 0.06, 'sine', 0.09); setTimeout(() => tone(820, 0.1, 'sine', 0.07), 50); },
  power: () => { tone(460, 0.07, 'triangle', 0.09); setTimeout(() => tone(700, 0.12, 'triangle', 0.07), 60); },
  hit: () => tone(70, 0.22, 'sawtooth', 0.06, -50),
  land: () => tone(100, 0.05, 'triangle', 0.035),
  combo: () => tone(900, 0.05, 'sine', 0.05),
  win: () => [523, 659, 784, 988, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'sine', 0.08), i * 80)),
};

// ---------- SCENE ----------
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x8ec8f0, 42, 100);

{
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      top: { value: new THREE.Color(C.skyTop) },
      bot: { value: new THREE.Color(C.skyBot) },
    },
    vertexShader: `varying vec3 v; void main(){ v=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top,bot; varying vec3 v; void main(){ float h=smoothstep(-0.25,0.65,normalize(v).y); gl_FragColor=vec4(mix(bot,top,h),1.); }`,
  }));
  scene.add(sky);
}

// Soft clouds (simple planes)
for (let i = 0; i < 12; i++) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(rr(2, 5), 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })
  );
  m.position.set(rr(-40, 40), rr(18, 32), rr(-40, 40));
  m.scale.y = 0.35;
  scene.add(m);
}

const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 160);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.getElementById('game-container').appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xb0c4de, 0.38));
const sun = new THREE.DirectionalLight(0xfff3e0, 1.5);
sun.position.set(30, 55, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1; sun.shadow.camera.far = 140;
sun.shadow.camera.left = sun.shadow.camera.bottom = -50;
sun.shadow.camera.right = sun.shadow.camera.top = 50;
sun.shadow.bias = -0.0004;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0x87ceeb, 0x3a7d44, 0.32));

// Accent lights
const accent1 = new THREE.PointLight(0xff6b6b, 0.4, 40); accent1.position.set(-15, 8, -10); scene.add(accent1);
const accent2 = new THREE.PointLight(0x4ecdc4, 0.35, 40); accent2.position.set(15, 8, 12); scene.add(accent2);

// ---------- WORLD ----------
const worldGroup = new THREE.Group(); scene.add(worldGroup);
let solids = [], collects = [], powers = [], enemies = [], particles = [], trails = [];

function clearWorld() {
  while (worldGroup.children.length) worldGroup.remove(worldGroup.children[0]);
  [...collects, ...powers, ...enemies].forEach(o => scene.remove(o.mesh));
  solids = []; collects = []; powers = []; enemies = [];
}

function addSolid(mesh) {
  worldGroup.add(mesh);
  mesh.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(mesh);
  solids.push({ min: b.min.clone(), max: b.max.clone() });
}

function box(w, h, d, x, y, z, hex, tex = null) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ map: tex || btex(hex), color: 0xffffff, roughness: 0.4, metalness: 0.1 })
  );
  mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true;
  addSolid(mesh); return mesh;
}

const palette = [C.coral, C.teal, C.sky, C.mint, C.cream, C.purple, C.pink];

function generateWorld() {
  clearWorld();

  // Ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(CFG.worldSize, CFG.worldSize),
    new THREE.MeshStandardMaterial({ map: TEX.grass, roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; worldGroup.add(ground);
  const grid = new THREE.GridHelper(CFG.worldSize, CFG.worldSize, 0x2a5a30, 0x2a5a30);
  grid.position.y = 0.02; grid.material.opacity = 0.22; grid.material.transparent = true; worldGroup.add(grid);

  // Walls
  const half = CFG.worldSize / 2, wh = 5;
  const wm = new THREE.MeshStandardMaterial({ map: TEX.wall, roughness: 0.85 });
  [[CFG.worldSize + 2, 1.5, 0, -half - 0.75], [CFG.worldSize + 2, 1.5, 0, half + 0.75],
   [1.5, CFG.worldSize + 2, -half - 0.75, 0], [1.5, CFG.worldSize + 2, half + 0.75, 0]].forEach(([w, d, x, z]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, wh, d), wm);
    m.position.set(x, wh / 2, z); m.castShadow = m.receiveShadow = true; addSolid(m);
  });

  // Plaza
  box(8, 0.4, 8, 0, 0.2, 0, 0x4a7040);
  // Decorative ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    box(0.7, 0.9, 0.7, Math.cos(a) * 5.5, 0.45, Math.sin(a) * 5.5, palette[i % palette.length]);
  }

  // Clusters of blocks
  for (let i = 0; i < 22; i++) {
    const s = 1.1 + rand() * 2.2;
    const x = rr(-half + 4, half - 4), z = rr(-half + 4, half - 4);
    if (Math.hypot(x, z) < 7) continue;
    box(s, s, s, x, s / 2, z, palette[i % palette.length]);
  }

  // Floating platforms
  for (let i = 0; i < 16; i++) {
    const w = 2 + rand() * 3.5, d = 1.6 + rand() * 3, h = 0.5 + rand() * 0.35;
    const x = rr(-half + 5, half - 5), z = rr(-half + 5, half - 5);
    const y = 2.2 + rand() * 4;
    box(w, h, d, x, y, z, palette[(i + 3) % palette.length]);
  }

  // Towers
  for (let i = 0; i < 10; i++) {
    const x = rr(-half + 7, half - 7), z = rr(-half + 7, half - 7);
    if (Math.hypot(x, z) < 8) continue;
    const levels = 2 + ri(0, 4);
    for (let l = 0; l < levels; l++) {
      const s = 1.55 - l * 0.1;
      box(s, 0.6, s, x + rr(-0.25, 0.25), 1.3 + l * 1.3, z + rr(-0.25, 0.25), palette[(i + l) % palette.length]);
    }
  }

  // Bridges
  for (let i = 0; i < 4; i++) {
    const x = rr(-18, 18), z = rr(-18, 18), len = 5 + rand() * 6;
    const ax = rand() > 0.5;
    box(ax ? len : 1.15, 0.45, ax ? 1.15 : len, x, 3.5 + rand() * 2, z, C.cream);
  }

  // Arch structures
  for (let i = 0; i < 3; i++) {
    const x = rr(-20, 20), z = rr(-20, 20);
    box(0.8, 3.2, 0.8, x - 1.6, 1.6, z, C.purple);
    box(0.8, 3.2, 0.8, x + 1.6, 1.6, z, C.purple);
    box(4, 0.6, 0.8, x, 3.4, z, C.pink);
  }

  spawnCollects();
  spawnPowers();
  spawnEnemies();
}

function spawnCollects() {
  collects.forEach(c => scene.remove(c.mesh)); collects = [];
  for (let i = 0; i < CFG.collectCount; i++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.5),
      new THREE.MeshStandardMaterial({
        map: TEX.gold, emissive: C.gold, emissiveIntensity: 0.5,
        roughness: 0.18, metalness: 0.6,
      })
    );
    mesh.castShadow = true;
    const high = rand() > 0.38;
    mesh.position.set(rr(-CFG.worldSize / 2 + 5, CFG.worldSize / 2 - 5), high ? 3 + rand() * 5 : 0.55 + rand() * 2, rr(-CFG.worldSize / 2 + 5, CFG.worldSize / 2 - 5));
    scene.add(mesh);
    // glow sprite-ish: point light
    const light = new THREE.PointLight(C.gold, 0.35, 5);
    mesh.add(light);
    collects.push({ mesh, baseY: mesh.position.y, phase: rand() * 6 });
  }
  document.getElementById('total').textContent = CFG.collectCount;
}

const PTYPES = [
  { id: 'speed', color: C.speed, dur: 7, label: 'Скорость' },
  { id: 'jump', color: C.jump, dur: 9, label: 'Прыжок' },
  { id: 'magnet', color: C.magnet, dur: 8, label: 'Магнит' },
  { id: 'shield', color: C.shield, dur: 6, label: 'Щит' },
];

function spawnPowers() {
  powers.forEach(p => scene.remove(p.mesh)); powers = [];
  for (let i = 0; i < CFG.powerCount; i++) {
    const type = PTYPES[i % PTYPES.length];
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.4),
      new THREE.MeshStandardMaterial({
        color: type.color, emissive: type.color, emissiveIntensity: 0.6,
        roughness: 0.2, metalness: 0.25, transparent: true, opacity: 0.9,
      })
    );
    mesh.castShadow = true;
    mesh.position.set(rr(-CFG.worldSize / 2 + 6, CFG.worldSize / 2 - 6), 1.3 + rand() * 4, rr(-CFG.worldSize / 2 + 6, CFG.worldSize / 2 - 6));
    const pl = new THREE.PointLight(type.color, 0.4, 6); mesh.add(pl);
    scene.add(mesh);
    powers.push({ mesh, type, baseY: mesh.position.y, phase: rand() * 6 });
  }
}

function spawnEnemies() {
  enemies.forEach(e => scene.remove(e.mesh)); enemies = [];
  for (let i = 0; i < CFG.enemyCount; i++) {
    const isBoss = i === 0;
    const size = isBoss ? 1.35 : 0.85;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshStandardMaterial({
        color: isBoss ? C.boss : C.enemy,
        emissive: isBoss ? 0x4a0000 : 0x551111,
        emissiveIntensity: isBoss ? 0.5 : 0.35,
        roughness: 0.3, metalness: 0.2,
      })
    );
    mesh.castShadow = true;
    const eyeM = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const pupilM = new THREE.MeshStandardMaterial({ color: isBoss ? 0xff0000 : 0x110000 });
    [-0.22, 0.22].forEach(ox => {
      const sc = isBoss ? 1.3 : 1;
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16 * sc, 0.16 * sc, 0.06), eyeM);
      eye.position.set(ox * sc, 0.15 * sc, size / 2 - 0.02); mesh.add(eye);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.08 * sc, 0.08 * sc, 0.07), pupilM);
      pupil.position.set(ox * sc, 0.15 * sc, size / 2 + 0.02); mesh.add(pupil);
    });
    if (isBoss) {
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(0.25, 0.4, 4),
        new THREE.MeshStandardMaterial({ color: C.gold, emissive: C.gold, emissiveIntensity: 0.4 })
      );
      crown.position.y = size / 2 + 0.25; mesh.add(crown);
    }
    const x = rr(-CFG.worldSize / 2 + 9, CFG.worldSize / 2 - 9);
    const z = rr(-CFG.worldSize / 2 + 9, CFG.worldSize / 2 - 9);
    mesh.position.set(x, size / 2 + 0.05, z);
    scene.add(mesh);
    enemies.push({
      mesh, isBoss, size,
      origin: new THREE.Vector3(x, size / 2 + 0.05, z),
      angle: rand() * Math.PI * 2,
      radius: isBoss ? 6 + rand() * 4 : 3 + rand() * 5,
      speed: isBoss ? 0.9 + rand() * 0.4 : 0.7 + rand() * 1.2,
      bounce: rand() * 6,
      chase: isBoss,
    });
  }
}

// ---------- PARTICLES / TRAILS ----------
function burst(pos, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.1, 0.1),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
    );
    m.position.copy(pos);
    scene.add(m);
    particles.push({
      mesh: m,
      vel: new THREE.Vector3((rand() - 0.5) * 8, rand() * 7 + 2, (rand() - 0.5) * 8),
      life: 0.5 + rand() * 0.5,
    });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life -= dt;
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); continue; }
    p.vel.y -= 22 * dt; p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.rotation.x += dt * 10; p.mesh.rotation.y += dt * 8;
    p.mesh.material.opacity = Math.max(0, p.life * 1.5);
    p.mesh.scale.setScalar(Math.max(0.05, p.life * 1.4));
  }
  for (let i = trails.length - 1; i >= 0; i--) {
    const t = trails[i]; t.life -= dt;
    if (t.life <= 0) { scene.remove(t.mesh); trails.splice(i, 1); continue; }
    t.mesh.material.opacity = t.life * 1.2;
    t.mesh.scale.multiplyScalar(0.96);
  }
}
function addTrail(pos, color) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.35, 0.35),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45 })
  );
  m.position.copy(pos); scene.add(m);
  trails.push({ mesh: m, life: 0.35 });
}

// ---------- PLAYER ----------
const player = new THREE.Group();
const bodyMat = new THREE.MeshStandardMaterial({ color: 0xff6b6b, roughness: 0.25, metalness: 0.15 });
const body = new THREE.Mesh(new THREE.BoxGeometry(CFG.playerSize, CFG.playerSize, CFG.playerSize), bodyMat);
body.castShadow = true; player.add(body);
const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
[-0.18, 0.18].forEach(ox => {
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.05), eyeMat);
  eye.position.set(ox, 0.12, CFG.playerSize / 2 - 0.01); player.add(eye);
  const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.06), pupilMat);
  pupil.position.set(ox, 0.12, CFG.playerSize / 2 + 0.02); player.add(pupil);
});
const footMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 });
[-0.22, 0.22].forEach(ox => {
  const f = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.28), footMat);
  f.position.set(ox, -CFG.playerSize / 2 - 0.04, 0.05); f.castShadow = true; player.add(f);
});
// shield visual
const shieldMesh = new THREE.Mesh(
  new THREE.SphereGeometry(0.7, 16, 12),
  new THREE.MeshBasicMaterial({ color: C.shield, transparent: true, opacity: 0, wireframe: true })
);
player.add(shieldMesh);
player.position.set(0, CFG.playerSize / 2 + 0.5, 0);
scene.add(player);
const playerHalf = CFG.playerSize / 2;

// ---------- STATE ----------
const velocity = new THREE.Vector3();
let onGround = false, jumpsLeft = 2, coyote = 0, jumpBuf = 0, wasGround = false;
let gameActive = false, score = 0, points = 0, startTime = 0, playerColor = 0xff6b6b;
let invuln = 0, combo = 0, comboTimer = 0, trailTimer = 0;
const active = { speed: 0, jump: 0, magnet: 0, shield: 0 };

const HS = 'cubia_v4_best';
function getBest() { const v = localStorage.getItem(HS); return v ? parseFloat(v) : null; }
function setBest(t) { const p = getBest(); if (p === null || t < p) { localStorage.setItem(HS, String(t)); return true; } return false; }
function refreshBest() {
  const b = getBest(); const t = b !== null ? b.toFixed(1) + 's' : '—';
  document.getElementById('best-display').textContent = t;
  document.getElementById('menu-best').textContent = 'Лучшее время: ' + t;
}
refreshBest();

// ---------- INPUT ----------
const keys = {};
const look = { x: 0, y: 0.28 };
let locked = false;
document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); jumpBuf = CFG.jumpBuffer; }
  if (e.code === 'KeyE' && !gameActive) regenerate();
});
document.addEventListener('keyup', e => { keys[e.code] = false; });
renderer.domElement.addEventListener('click', () => { if (gameActive) renderer.domElement.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  document.getElementById('crosshair').classList.toggle('on', locked);
});
document.addEventListener('mousemove', e => {
  if (!locked || !gameActive) return;
  look.x -= e.movementX * 0.0023;
  look.y = Math.max(-0.35, Math.min(1.15, look.y - e.movementY * 0.002));
});

const joy = { x: 0, y: 0 };
const joyEl = document.getElementById('joystick'), knob = document.getElementById('knob');
function hJoy(cx, cy) {
  const r = joyEl.getBoundingClientRect();
  let dx = (cx - r.left - r.width / 2) / (r.width / 2);
  let dy = (cy - r.top - r.height / 2) / (r.height / 2);
  const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
  joy.x = dx; joy.y = -dy;
  knob.style.transform = `translate(calc(-50% + ${dx * 34}px), calc(-50% + ${dy * 34}px))`;
}
joyEl.addEventListener('touchstart', e => { e.preventDefault(); hJoy(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
joyEl.addEventListener('touchmove', e => { e.preventDefault(); hJoy(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
joyEl.addEventListener('touchend', () => { joy.x = joy.y = 0; knob.style.transform = 'translate(-50%,-50%)'; });
document.getElementById('jump-btn').addEventListener('touchstart', e => { e.preventDefault(); jumpBuf = CFG.jumpBuffer; }, { passive: false });

// ---------- UI FLOW ----------
document.querySelectorAll('.color-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    playerColor = parseInt(btn.dataset.color.replace('#', '0x'));
    bodyMat.color.setHex(playerColor);
  });
});

function regenerate() { seed = (Date.now() ^ (Math.random() * 1e9)) & 0x7fffffff; generateWorld(); }

function startGame() {
  ensureAudio();
  document.getElementById('start-screen').style.display = 'none';
  document.getElementById('game-over').style.display = 'none';
  score = 0; points = 0; combo = 0; comboTimer = 0;
  Object.keys(active).forEach(k => active[k] = 0);
  invuln = 0;
  document.getElementById('score').textContent = '0';
  document.getElementById('points').textContent = '0';
  document.getElementById('combo').textContent = '';
  document.getElementById('power-status').textContent = '';
  player.position.set(0, playerHalf + 0.7, 0);
  velocity.set(0, 0, 0); look.x = 0; look.y = 0.3;
  jumpsLeft = 2; onGround = false;
  startTime = performance.now();
  gameActive = true;
  if (collects.length === 0) spawnCollects();
  if (powers.length < 3) spawnPowers();
  renderer.domElement.requestPointerLock();
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', () => { regenerate(); startGame(); });
document.getElementById('regen-btn').addEventListener('click', regenerate);

function endGame() {
  gameActive = false; document.exitPointerLock(); SFX.win();
  const t = (performance.now() - startTime) / 1000;
  document.getElementById('final-time').textContent = t.toFixed(1);
  document.getElementById('final-points').textContent = points;
  const isNew = setBest(t); refreshBest();
  document.getElementById('record-msg').textContent = isNew ? '★ Новый рекорд!' : (getBest() != null ? `Рекорд: ${getBest().toFixed(1)}s` : '');
  document.getElementById('final-stats').textContent = `Макс. комбо учтено в очках · ${CFG.collectCount} кубов`;
  document.getElementById('game-over').style.display = 'flex';
}

// ---------- COLLISION ----------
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
  const b = CFG.worldSize / 2 - hs - 0.7;
  pos.x = Math.max(-b, Math.min(b, pos.x)); pos.z = Math.max(-b, Math.min(b, pos.z));
  return grounded;
}

// ---------- UPDATE ----------
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3(), desiredCam = new THREE.Vector3();
const vignette = document.getElementById('damage-vignette');

function update(dt) {
  // ambient anim
  collects.forEach(c => {
    c.mesh.rotation.y += dt * 2.4; c.mesh.rotation.x += dt * 0.8;
    c.mesh.position.y = c.baseY + Math.sin(performance.now() * 0.003 + c.phase) * 0.2;
  });
  powers.forEach(p => {
    p.mesh.rotation.y += dt * 3; p.mesh.rotation.x += dt * 1.6;
    p.mesh.position.y = p.baseY + Math.sin(performance.now() * 0.004 + p.phase) * 0.25;
  });
  enemies.forEach(e => {
    if (e.chase && gameActive) {
      const toP = player.position.clone().sub(e.mesh.position);
      toP.y = 0;
      if (toP.length() < 18) {
        toP.normalize();
        e.mesh.position.x += toP.x * e.speed * 1.8 * dt;
        e.mesh.position.z += toP.z * e.speed * 1.8 * dt;
        e.mesh.rotation.y = Math.atan2(toP.x, toP.z);
      } else {
        e.angle += e.speed * 0.5 * dt;
        e.mesh.position.x = e.origin.x + Math.cos(e.angle) * e.radius;
        e.mesh.position.z = e.origin.z + Math.sin(e.angle) * e.radius;
      }
    } else {
      e.angle += e.speed * dt;
      e.mesh.position.x = e.origin.x + Math.cos(e.angle) * e.radius;
      e.mesh.position.z = e.origin.z + Math.sin(e.angle) * e.radius;
      e.mesh.rotation.y = -e.angle + Math.PI / 2;
    }
    e.bounce += dt * 3.2;
    e.mesh.position.y = e.size / 2 + 0.05 + Math.abs(Math.sin(e.bounce)) * (e.isBoss ? 0.35 : 0.22);
  });
  updateParticles(dt);

  if (!gameActive) return;

  for (const k of Object.keys(active)) if (active[k] > 0) active[k] = Math.max(0, active[k] - dt);
  if (invuln > 0) invuln -= dt;
  if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }

  const parts = [];
  if (active.speed > 0) parts.push(`Скор ${active.speed.toFixed(0)}s`);
  if (active.jump > 0) parts.push(`Прыж ${active.jump.toFixed(0)}s`);
  if (active.magnet > 0) parts.push(`Магн ${active.magnet.toFixed(0)}s`);
  if (active.shield > 0) parts.push(`Щит ${active.shield.toFixed(0)}s`);
  document.getElementById('power-status').textContent = parts.join(' · ');
  document.getElementById('combo').textContent = combo >= 2 ? `COMBO ×${combo}` : '';

  shieldMesh.material.opacity = active.shield > 0 ? 0.25 + Math.sin(performance.now() * 0.01) * 0.1 : 0;
  shieldMesh.rotation.y += dt * 2;
  body.visible = invuln <= 0 || Math.floor(invuln * 14) % 2 === 0;
  vignette.style.opacity = invuln > 1 ? '0.7' : invuln > 0 ? String(invuln * 0.4) : '0';

  // movement
  const fwd = new THREE.Vector3(-Math.sin(look.x), 0, -Math.cos(look.x));
  const right = new THREE.Vector3(Math.cos(look.x), 0, -Math.sin(look.x));
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz++; if (keys.KeyS || keys.ArrowDown) iz--;
  if (keys.KeyA || keys.ArrowLeft) ix--; if (keys.KeyD || keys.ArrowRight) ix++;
  ix += joy.x; iz += joy.y;
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }

  let spd = CFG.moveSpeed * ((keys.ShiftLeft || keys.ShiftRight) ? CFG.sprintMult : 1);
  if (active.speed > 0) spd *= 1.6;
  const ctrl = onGround ? 1 : CFG.airControl;
  const wish = new THREE.Vector3().addScaledVector(fwd, iz).addScaledVector(right, ix);
  if (wish.lengthSq() > 0) wish.normalize();
  velocity.x += (wish.x * spd - velocity.x) * Math.min(1, CFG.friction * ctrl * dt);
  velocity.z += (wish.z * spd - velocity.z) * Math.min(1, CFG.friction * ctrl * dt);
  velocity.y += CFG.gravity * dt;

  if (onGround) { coyote = CFG.coyoteTime; jumpsLeft = 2; } else coyote -= dt;
  jumpBuf -= dt;
  const jMul = active.jump > 0 ? 1.4 : 1;
  if (jumpBuf > 0 && (coyote > 0 || jumpsLeft > 0)) {
    const dbl = !onGround && coyote <= 0;
    velocity.y = (dbl ? CFG.doubleJumpForce : CFG.jumpForce) * jMul;
    jumpsLeft--; coyote = 0; jumpBuf = 0; onGround = false;
    if (dbl) SFX.djump(); else SFX.jump();
    body.scale.set(1.3, 0.65, 1.3);
    burst(player.position.clone().add(new THREE.Vector3(0, -0.3, 0)), 0xffffff, 6);
  }

  player.position.x += velocity.x * dt;
  player.position.y += velocity.y * dt;
  player.position.z += velocity.z * dt;

  wasGround = onGround;
  onGround = resolve(player.position, velocity, playerHalf);
  if (onGround && !wasGround && velocity.y <= 0.1) { SFX.land(); body.scale.set(1.25, 0.7, 1.25); }
  body.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.pow(0.006, dt));

  if (wish.lengthSq() > 0.01) {
    let diff = Math.atan2(wish.x, wish.z) - player.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.rotation.y += diff * Math.min(1, 14 * dt);
  }

  // trail when sprinting / speed
  trailTimer -= dt;
  if (trailTimer <= 0 && (keys.ShiftLeft || keys.ShiftRight || active.speed > 0) && (Math.abs(velocity.x) + Math.abs(velocity.z)) > 4) {
    trailTimer = CFG.trailEvery;
    addTrail(player.position.clone(), playerColor);
  }

  // camera
  const off = new THREE.Vector3(
    Math.sin(look.x) * CFG.cameraDist * Math.cos(look.y),
    CFG.cameraHeight + Math.sin(look.y) * CFG.cameraDist * 0.9,
    Math.cos(look.x) * CFG.cameraDist * Math.cos(look.y)
  );
  desiredCam.copy(player.position).add(off);
  camera.position.lerp(desiredCam, 1 - Math.exp(-CFG.cameraLerp * dt));
  camTarget.copy(player.position).add(new THREE.Vector3(0, 0.55, 0));
  camera.lookAt(camTarget);

  // magnet
  if (active.magnet > 0) {
    collects.forEach(c => {
      if (player.position.distanceTo(c.mesh.position) < CFG.magnetRadius)
        c.mesh.position.lerp(player.position, 1 - Math.exp(-7 * dt));
    });
  }

  // gold
  for (let i = collects.length - 1; i >= 0; i--) {
    const c = collects[i];
    if (player.position.distanceTo(c.mesh.position) < 1.25) {
      burst(c.mesh.position, C.gold, 16);
      scene.remove(c.mesh); collects.splice(i, 1);
      score++; combo++; comboTimer = 2.5;
      const bonus = 100 * combo;
      points += bonus;
      document.getElementById('score').textContent = score;
      document.getElementById('points').textContent = points;
      SFX.collect(); if (combo >= 2) SFX.combo();
      body.scale.set(1.4, 0.6, 1.4);
      if (score >= CFG.collectCount) endGame();
    }
  }

  // powers
  for (let i = powers.length - 1; i >= 0; i--) {
    const p = powers[i];
    if (player.position.distanceTo(p.mesh.position) < 1.35) {
      burst(p.mesh.position, p.type.color, 18);
      scene.remove(p.mesh); powers.splice(i, 1);
      active[p.type.id] = p.type.dur;
      points += 50; document.getElementById('points').textContent = points;
      SFX.power(); body.scale.set(1.45, 0.55, 1.45);
    }
  }

  // enemies
  if (invuln <= 0 && active.shield <= 0) {
    for (const e of enemies) {
      if (player.position.distanceTo(e.mesh.position) < (e.size * 0.7 + 0.5)) {
        SFX.hit(); invuln = e.isBoss ? 1.8 : 1.3;
        const away = player.position.clone().sub(e.mesh.position).normalize();
        velocity.x += away.x * (e.isBoss ? 18 : 14);
        velocity.z += away.z * (e.isBoss ? 18 : 14);
        velocity.y = e.isBoss ? 10 : 8;
        combo = 0; comboTimer = 0;
        points = Math.max(0, points - (e.isBoss ? 150 : 75));
        document.getElementById('points').textContent = points;
        if (score > 0) {
          score--; document.getElementById('score').textContent = score;
          const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 0.5, 0.5),
            new THREE.MeshStandardMaterial({ map: TEX.gold, emissive: C.gold, emissiveIntensity: 0.5, roughness: 0.18, metalness: 0.6 })
          );
          mesh.position.copy(player.position).add(new THREE.Vector3(rr(-3, 3), 2, rr(-3, 3)));
          mesh.castShadow = true; scene.add(mesh);
          collects.push({ mesh, baseY: mesh.position.y, phase: rand() * 6 });
        }
        burst(player.position, C.enemy, 10);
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

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

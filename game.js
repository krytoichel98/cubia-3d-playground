import * as THREE from 'three';

/* ============================================================
   CUBIA ENGINE v3
   procedural world · power-ups · enemies · highscore · textures
   ============================================================ */

const CFG = {
  worldSize: 52,
  collectCount: 12,
  powerCount: 5,
  enemyCount: 6,
  playerSize: 0.72,
  moveSpeed: 9.2,
  sprintMult: 1.7,
  jumpForce: 12,
  doubleJumpForce: 10,
  gravity: -34,
  coyoteTime: 0.13,
  jumpBuffer: 0.14,
  airControl: 0.58,
  friction: 14,
  cameraDist: 5.8,
  cameraHeight: 2.5,
  cameraLerp: 9,
  magnetRadius: 6,
};

const COLORS = {
  coral: 0xff6b6b, teal: 0x4ecdc4, sky: 0x45b7d1,
  mint: 0x96ceb4, cream: 0xffeaa7, purple: 0xa29bfe,
  pink: 0xfd79a8, gold: 0xffd700, grass: 0x3d8b4a,
  grassDark: 0x2a6b35, wall: 0x34495e, skyTop: 0x6eb5ff,
  skyBot: 0xc8e6ff, enemy: 0xff4757, speed: 0x7efccf,
  jump: 0x74b9ff, magnet: 0xfd79a8,
};

// ---------- SEEDED RNG ----------
let seed = Date.now() & 0xffff;
function rand() {
  seed = (seed * 16807 + 7) % 2147483647;
  return (seed - 1) / 2147483646;
}
function randRange(a, b) { return a + rand() * (b - a); }
function randInt(a, b) { return Math.floor(randRange(a, b + 1)); }

// ---------- PROCEDURAL TEXTURES ----------
function makeCanvas(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return { canvas: c, ctx: c.getContext('2d') };
}

function texFromCanvas(canvas, opts = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) t.repeat.set(opts.repeat, opts.repeat);
  return t;
}

function createGrassTexture() {
  const { canvas, ctx } = makeCanvas(128);
  ctx.fillStyle = '#3a7d44';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 800; i++) {
    const g = 40 + Math.random() * 50;
    ctx.fillStyle = `rgb(${30 + g * 0.3},${90 + g},${40 + g * 0.2})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  // subtle grid lines
  ctx.strokeStyle = 'rgba(20,60,25,0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 128; i += 16) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
  }
  return texFromCanvas(canvas, { repeat: 16 });
}

function createBlockTexture(baseHex, variation = 30) {
  const { canvas, ctx } = makeCanvas(64);
  const r = (baseHex >> 16) & 255, g = (baseHex >> 8) & 255, b = baseHex & 255;
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 64, 64);
  // noise
  for (let i = 0; i < 200; i++) {
    const d = (Math.random() - 0.5) * variation;
    ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, r + d))},${Math.max(0, Math.min(255, g + d))},${Math.max(0, Math.min(255, b + d))},0.55)`;
    ctx.fillRect(Math.random() * 64, Math.random() * 64, 3, 3);
  }
  // bevel border
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 60, 60);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, 54, 54);
  // plastic highlight
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.18)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return texFromCanvas(canvas);
}

function createWallTexture() {
  const { canvas, ctx } = makeCanvas(128);
  ctx.fillStyle = '#2c3e50';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 32) {
      const ox = (y / 16) % 2 === 0 ? 0 : 16;
      ctx.fillStyle = Math.random() > 0.5 ? '#34495e' : '#2c3e50';
      ctx.fillRect(x + ox, y, 30, 14);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.strokeRect(x + ox, y, 30, 14);
    }
  }
  return texFromCanvas(canvas, { repeat: 4 });
}

function createGoldTexture() {
  const { canvas, ctx } = makeCanvas(64);
  const grad = ctx.createLinearGradient(0, 0, 64, 64);
  grad.addColorStop(0, '#ffeaa7');
  grad.addColorStop(0.4, '#ffd700');
  grad.addColorStop(0.7, '#f39c12');
  grad.addColorStop(1, '#e17055');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(8, 8, 20, 12);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 56, 56);
  return texFromCanvas(canvas);
}

const TEX = {
  grass: createGrassTexture(),
  wall: createWallTexture(),
  gold: createGoldTexture(),
  blockCache: new Map(),
};

function getBlockTex(hex) {
  if (!TEX.blockCache.has(hex)) TEX.blockCache.set(hex, createBlockTexture(hex));
  return TEX.blockCache.get(hex);
}

// ---------- AUDIO ----------
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}
function playTone(freq, duration, type = 'square', vol = 0.08, slide = 0) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (slide) osc.frequency.linearRampToValueAtTime(freq + slide, audioCtx.currentTime + duration);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(); osc.stop(audioCtx.currentTime + duration);
}
const SFX = {
  jump: () => playTone(220, 0.11, 'square', 0.06, 90),
  doubleJump: () => playTone(340, 0.1, 'square', 0.055, 130),
  collect: () => { playTone(523, 0.07, 'sine', 0.09); setTimeout(() => playTone(784, 0.11, 'sine', 0.07), 55); },
  power: () => { playTone(440, 0.08, 'triangle', 0.09); setTimeout(() => playTone(660, 0.12, 'triangle', 0.07), 70); },
  hit: () => playTone(80, 0.2, 'sawtooth', 0.07, -40),
  land: () => playTone(95, 0.05, 'triangle', 0.04),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.18, 'sine', 0.09), i * 90)),
};

// ---------- SCENE ----------
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9fd3ff, 40, 95);

// Gradient sky via large sphere
{
  const skyGeo = new THREE.SphereGeometry(80, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      topColor: { value: new THREE.Color(COLORS.skyTop) },
      bottomColor: { value: new THREE.Color(COLORS.skyBot) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        vWorldPos = p.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = smoothstep(-0.3, 0.6, h);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));
}

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 150);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.getElementById('game-container').appendChild(renderer.domElement);

// Lights
scene.add(new THREE.AmbientLight(0xb8c8e0, 0.4));
const sun = new THREE.DirectionalLight(0xfff4e0, 1.4);
sun.position.set(28, 50, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 130;
sun.shadow.camera.left = -45;
sun.shadow.camera.right = 45;
sun.shadow.camera.top = 45;
sun.shadow.camera.bottom = -45;
sun.shadow.bias = -0.0004;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0x87ceeb, 0x3a7d44, 0.3));

// ---------- WORLD CONTAINERS ----------
const worldGroup = new THREE.Group();
scene.add(worldGroup);
let solidBoxes = [];
let platforms = [];
let collectibles = [];
let powers = [];
let enemies = [];
let particles = [];

function clearWorld() {
  while (worldGroup.children.length) {
    const c = worldGroup.children[0];
    worldGroup.remove(c);
    if (c.geometry) c.geometry.dispose();
  }
  solidBoxes = [];
  platforms = [];
  collectibles.forEach(c => scene.remove(c.mesh));
  powers.forEach(p => scene.remove(p.mesh));
  enemies.forEach(e => scene.remove(e.mesh));
  collectibles = [];
  powers = [];
  enemies = [];
}

function addSolid(mesh, store = true) {
  worldGroup.add(mesh);
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh);
  const entry = { min: box.min.clone(), max: box.max.clone(), mesh };
  solidBoxes.push(entry);
  if (store) platforms.push(mesh);
  return entry;
}

function makeBox(w, h, d, x, y, z, hex, tex = null) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const map = tex || getBlockTex(hex);
  const mat = new THREE.MeshStandardMaterial({
    map,
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.08,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  addSolid(mesh);
  return mesh;
}

function buildGround() {
  const geo = new THREE.PlaneGeometry(CFG.worldSize, CFG.worldSize);
  const mat = new THREE.MeshStandardMaterial({
    map: TEX.grass,
    roughness: 0.9,
    metalness: 0,
  });
  const ground = new THREE.Mesh(geo, mat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  const grid = new THREE.GridHelper(CFG.worldSize, CFG.worldSize, 0x2d5a27, 0x2d5a27);
  grid.position.y = 0.02;
  grid.material.opacity = 0.25;
  grid.material.transparent = true;
  worldGroup.add(grid);
}

function buildWalls() {
  const half = CFG.worldSize / 2;
  const h = 4.5;
  const wallMat = new THREE.MeshStandardMaterial({
    map: TEX.wall,
    roughness: 0.85,
    metalness: 0.05,
  });
  function wall(w, d, x, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addSolid(mesh, false);
  }
  wall(CFG.worldSize + 2, 1.4, 0, -half - 0.7);
  wall(CFG.worldSize + 2, 1.4, 0, half + 0.7);
  wall(1.4, CFG.worldSize + 2, -half - 0.7, 0);
  wall(1.4, CFG.worldSize + 2, half + 0.7, 0);
}

const palette = [COLORS.coral, COLORS.teal, COLORS.sky, COLORS.mint, COLORS.cream, COLORS.purple, COLORS.pink];

function generateWorld() {
  clearWorld();
  buildGround();
  buildWalls();

  // Central plaza
  makeBox(7, 0.45, 7, 0, 0.225, 0, 0x4a6741);

  // Low scattered blocks
  for (let i = 0; i < 20; i++) {
    const s = 1.1 + rand() * 2;
    const x = randRange(-CFG.worldSize / 2 + 4, CFG.worldSize / 2 - 4);
    const z = randRange(-CFG.worldSize / 2 + 4, CFG.worldSize / 2 - 4);
    if (Math.hypot(x, z) < 5) continue;
    makeBox(s, s, s, x, s / 2, z, palette[i % palette.length]);
  }

  // Mid platforms
  for (let i = 0; i < 14; i++) {
    const w = 2 + rand() * 3.5;
    const d = 1.8 + rand() * 2.8;
    const h = 0.55 + rand() * 0.35;
    const x = randRange(-CFG.worldSize / 2 + 5, CFG.worldSize / 2 - 5);
    const z = randRange(-CFG.worldSize / 2 + 5, CFG.worldSize / 2 - 5);
    const y = 2.0 + rand() * 3.2;
    makeBox(w, h, d, x, y, z, palette[(i + 2) % palette.length]);
  }

  // Towers / stepping stones
  for (let i = 0; i < 9; i++) {
    const x = randRange(-CFG.worldSize / 2 + 6, CFG.worldSize / 2 - 6);
    const z = randRange(-CFG.worldSize / 2 + 6, CFG.worldSize / 2 - 6);
    if (Math.hypot(x, z) < 6) continue;
    const levels = 2 + randInt(0, 3);
    for (let l = 0; l < levels; l++) {
      const s = 1.5 - l * 0.12;
      makeBox(s, 0.65, s, x + randRange(-0.3, 0.3), 1.4 + l * 1.35, z + randRange(-0.3, 0.3), palette[(i + l) % palette.length]);
    }
  }

  // Bridge-like structures
  for (let i = 0; i < 3; i++) {
    const x = randRange(-15, 15);
    const z = randRange(-15, 15);
    const len = 4 + rand() * 5;
    const axis = rand() > 0.5;
    makeBox(axis ? len : 1.2, 0.5, axis ? 1.2 : len, x, 3.2 + rand() * 1.5, z, COLORS.cream);
  }

  spawnCollectibles();
  spawnPowers();
  spawnEnemies();
}

// ---------- COLLECTIBLES ----------
function spawnCollectibles() {
  collectibles.forEach(c => scene.remove(c.mesh));
  collectibles = [];
  for (let i = 0; i < CFG.collectCount; i++) {
    const mat = new THREE.MeshStandardMaterial({
      map: TEX.gold,
      emissive: COLORS.gold,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.55,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), mat);
    mesh.castShadow = true;
    const high = rand() > 0.4;
    mesh.position.set(
      randRange(-CFG.worldSize / 2 + 5, CFG.worldSize / 2 - 5),
      high ? 2.8 + rand() * 4.5 : 0.55 + rand() * 1.8,
      randRange(-CFG.worldSize / 2 + 5, CFG.worldSize / 2 - 5)
    );
    scene.add(mesh);
    collectibles.push({ mesh, baseY: mesh.position.y, phase: rand() * Math.PI * 2 });
  }
  document.getElementById('total').textContent = CFG.collectCount;
}

// ---------- POWER-UPS ----------
const POWER_TYPES = [
  { id: 'speed', color: COLORS.speed, duration: 6, label: 'Скорость!' },
  { id: 'jump', color: COLORS.jump, duration: 8, label: 'Супер-прыжок!' },
  { id: 'magnet', color: COLORS.magnet, duration: 7, label: 'Магнит!' },
];

function spawnPowers() {
  powers.forEach(p => scene.remove(p.mesh));
  powers = [];
  for (let i = 0; i < CFG.powerCount; i++) {
    const type = POWER_TYPES[i % POWER_TYPES.length];
    const mat = new THREE.MeshStandardMaterial({
      color: type.color,
      emissive: type.color,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.2,
      transparent: true,
      opacity: 0.92,
    });
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), mat);
    mesh.castShadow = true;
    mesh.position.set(
      randRange(-CFG.worldSize / 2 + 6, CFG.worldSize / 2 - 6),
      1.2 + rand() * 3.5,
      randRange(-CFG.worldSize / 2 + 6, CFG.worldSize / 2 - 6)
    );
    scene.add(mesh);
    powers.push({ mesh, type, baseY: mesh.position.y, phase: rand() * 6 });
  }
}

// ---------- ENEMIES ----------
function spawnEnemies() {
  enemies.forEach(e => scene.remove(e.mesh));
  enemies = [];
  for (let i = 0; i < CFG.enemyCount; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: COLORS.enemy,
      emissive: 0x661111,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.15,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), mat);
    mesh.castShadow = true;
    // eyes
    const eyeM = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const pupilM = new THREE.MeshStandardMaterial({ color: 0x110000 });
    [-0.2, 0.2].forEach(ox => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.06), eyeM);
      eye.position.set(ox, 0.15, 0.42);
      mesh.add(eye);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.07), pupilM);
      pupil.position.set(ox, 0.15, 0.46);
      mesh.add(pupil);
    });

    const x = randRange(-CFG.worldSize / 2 + 8, CFG.worldSize / 2 - 8);
    const z = randRange(-CFG.worldSize / 2 + 8, CFG.worldSize / 2 - 8);
    mesh.position.set(x, 0.55, z);
    scene.add(mesh);

    enemies.push({
      mesh,
      origin: new THREE.Vector3(x, 0.55, z),
      angle: rand() * Math.PI * 2,
      radius: 3 + rand() * 5,
      speed: 0.6 + rand() * 1.1,
      bounce: rand() * Math.PI * 2,
    });
  }
}

// ---------- PARTICLES ----------
function spawnParticles(pos, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.1, 0.1),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
    );
    m.position.copy(pos);
    scene.add(m);
    particles.push({
      mesh: m,
      vel: new THREE.Vector3((rand() - 0.5) * 7, rand() * 6 + 2, (rand() - 0.5) * 7),
      life: 0.5 + rand() * 0.45,
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); continue; }
    p.vel.y -= 20 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.rotation.x += dt * 9;
    p.mesh.rotation.y += dt * 7;
    p.mesh.material.opacity = Math.max(0, p.life * 1.6);
    p.mesh.scale.setScalar(Math.max(0.05, p.life * 1.5));
  }
}

// ---------- PLAYER ----------
const player = new THREE.Group();
const bodyMat = new THREE.MeshStandardMaterial({ color: 0xff6b6b, roughness: 0.28, metalness: 0.12 });
const body = new THREE.Mesh(new THREE.BoxGeometry(CFG.playerSize, CFG.playerSize, CFG.playerSize), bodyMat);
body.castShadow = true;
player.add(body);

const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
[-0.18, 0.18].forEach(ox => {
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.05), eyeMat);
  eye.position.set(ox, 0.12, CFG.playerSize / 2 - 0.01);
  player.add(eye);
  const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.06), pupilMat);
  pupil.position.set(ox, 0.12, CFG.playerSize / 2 + 0.02);
  player.add(pupil);
});
const footMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.55 });
[-0.22, 0.22].forEach(ox => {
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.28), footMat);
  foot.position.set(ox, -CFG.playerSize / 2 - 0.04, 0.05);
  foot.castShadow = true;
  player.add(foot);
});
player.position.set(0, CFG.playerSize / 2 + 0.5, 0);
scene.add(player);
const playerHalf = CFG.playerSize / 2;

// ---------- PHYSICS / STATE ----------
const velocity = new THREE.Vector3();
let onGround = false;
let jumpsLeft = 2;
let coyoteTimer = 0;
let jumpBufferTimer = 0;
let wasOnGround = false;
let gameActive = false;
let score = 0;
let startTime = 0;
let playerColor = 0xff6b6b;
let invulnTimer = 0;

// Active power-ups
const activePowers = { speed: 0, jump: 0, magnet: 0 };

// High score
const HS_KEY = 'cubia_best_time';
function getBest() {
  const v = localStorage.getItem(HS_KEY);
  return v ? parseFloat(v) : null;
}
function setBest(t) {
  const prev = getBest();
  if (prev === null || t < prev) {
    localStorage.setItem(HS_KEY, String(t));
    return true;
  }
  return false;
}
function refreshBestUI() {
  const b = getBest();
  const text = b !== null ? b.toFixed(1) + 's' : '—';
  document.getElementById('best-display').textContent = text;
  document.getElementById('menu-best').textContent = 'Лучшее время: ' + text;
}
refreshBestUI();

// ---------- CONTROLS ----------
const keys = {};
const mouseLook = { x: 0, y: 0.28 };
let pointerLocked = false;

document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); jumpBufferTimer = CFG.jumpBuffer; }
  if (e.code === 'KeyE' && !gameActive) regenerate();
});
document.addEventListener('keyup', e => { keys[e.code] = false; });

renderer.domElement.addEventListener('click', () => {
  if (gameActive) renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === renderer.domElement;
});
document.addEventListener('mousemove', e => {
  if (!pointerLocked || !gameActive) return;
  mouseLook.x -= e.movementX * 0.0022;
  mouseLook.y -= e.movementY * 0.002;
  mouseLook.y = Math.max(-0.35, Math.min(1.15, mouseLook.y));
});

// Mobile
const joy = { x: 0, y: 0, active: false };
const joyEl = document.getElementById('joystick');
const knob = document.getElementById('knob');
function handleJoy(cx, cy) {
  const rect = joyEl.getBoundingClientRect();
  const mx = rect.left + rect.width / 2, my = rect.top + rect.height / 2;
  let dx = (cx - mx) / (rect.width / 2), dy = (cy - my) / (rect.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  joy.x = dx; joy.y = -dy;
  knob.style.transform = `translate(calc(-50% + ${dx * 34}px), calc(-50% + ${dy * 34}px))`;
}
joyEl.addEventListener('touchstart', e => { e.preventDefault(); joy.active = true; handleJoy(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
joyEl.addEventListener('touchmove', e => { e.preventDefault(); if (joy.active) handleJoy(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
joyEl.addEventListener('touchend', () => { joy.active = false; joy.x = 0; joy.y = 0; knob.style.transform = 'translate(-50%, -50%)'; });
document.getElementById('jump-btn').addEventListener('touchstart', e => { e.preventDefault(); jumpBufferTimer = CFG.jumpBuffer; }, { passive: false });

// ---------- UI / GAME FLOW ----------
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over');
const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');
const powerStatus = document.getElementById('power-status');

document.querySelectorAll('.color-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    playerColor = parseInt(btn.dataset.color.replace('#', '0x'));
    bodyMat.color.setHex(playerColor);
  });
});

function regenerate() {
  seed = (Date.now() ^ (Math.random() * 1e9)) & 0x7fffffff;
  generateWorld();
}

function startGame() {
  ensureAudio();
  startScreen.style.display = 'none';
  gameOverScreen.style.display = 'none';
  score = 0;
  scoreEl.textContent = '0';
  activePowers.speed = activePowers.jump = activePowers.magnet = 0;
  invulnTimer = 0;
  powerStatus.textContent = '';
  player.position.set(0, CFG.playerSize / 2 + 0.7, 0);
  velocity.set(0, 0, 0);
  mouseLook.x = 0; mouseLook.y = 0.3;
  jumpsLeft = 2;
  onGround = false;
  startTime = performance.now();
  gameActive = true;
  // respawn pickups if empty from previous run
  if (collectibles.length === 0) spawnCollectibles();
  if (powers.length < 2) spawnPowers();
  renderer.domElement.requestPointerLock();
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', () => { regenerate(); startGame(); });
document.getElementById('regen-btn').addEventListener('click', regenerate);

function endGame() {
  gameActive = false;
  document.exitPointerLock();
  SFX.win();
  const t = (performance.now() - startTime) / 1000;
  document.getElementById('final-time').textContent = t.toFixed(1);
  const isNew = setBest(t);
  refreshBestUI();
  document.getElementById('record-msg').textContent = isNew ? 'Новый рекорд!' : (getBest() !== null ? `Рекорд: ${getBest().toFixed(1)}s` : '');
  gameOverScreen.style.display = 'flex';
}

// ---------- COLLISION ----------
function resolveAABB(pos, vel, halfSize) {
  let grounded = false;
  const min = new THREE.Vector3(pos.x - halfSize, pos.y - halfSize, pos.z - halfSize);
  const max = new THREE.Vector3(pos.x + halfSize, pos.y + halfSize, pos.z + halfSize);

  for (const s of solidBoxes) {
    if (max.x <= s.min.x || min.x >= s.max.x ||
        max.y <= s.min.y || min.y >= s.max.y ||
        max.z <= s.min.z || min.z >= s.max.z) continue;

    const penX = Math.min(max.x - s.min.x, s.max.x - min.x);
    const penY = Math.min(max.y - s.min.y, s.max.y - min.y);
    const penZ = Math.min(max.z - s.min.z, s.max.z - min.z);

    if (penY <= penX && penY <= penZ) {
      if (pos.y > (s.min.y + s.max.y) * 0.5) {
        pos.y = s.max.y + halfSize;
        if (vel.y < 0) { vel.y = 0; grounded = true; }
      } else {
        pos.y = s.min.y - halfSize;
        if (vel.y > 0) vel.y = 0;
      }
    } else if (penX <= penZ) {
      pos.x = pos.x > (s.min.x + s.max.x) * 0.5 ? s.max.x + halfSize : s.min.x - halfSize;
      vel.x = 0;
    } else {
      pos.z = pos.z > (s.min.z + s.max.z) * 0.5 ? s.max.z + halfSize : s.min.z - halfSize;
      vel.z = 0;
    }
    min.set(pos.x - halfSize, pos.y - halfSize, pos.z - halfSize);
    max.set(pos.x + halfSize, pos.y + halfSize, pos.z + halfSize);
  }

  if (pos.y < halfSize) {
    pos.y = halfSize;
    if (vel.y < 0) vel.y = 0;
    grounded = true;
  }
  const bound = CFG.worldSize / 2 - halfSize - 0.6;
  pos.x = Math.max(-bound, Math.min(bound, pos.x));
  pos.z = Math.max(-bound, Math.min(bound, pos.z));
  return grounded;
}

// ---------- UPDATE ----------
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();
const desiredCam = new THREE.Vector3();

function updatePowerUI() {
  const parts = [];
  if (activePowers.speed > 0) parts.push(`Скорость ${activePowers.speed.toFixed(1)}s`);
  if (activePowers.jump > 0) parts.push(`Прыжок ${activePowers.jump.toFixed(1)}s`);
  if (activePowers.magnet > 0) parts.push(`Магнит ${activePowers.magnet.toFixed(1)}s`);
  powerStatus.textContent = parts.join(' · ');
}

function update(dt) {
  // Animate pickups always
  collectibles.forEach(c => {
    c.mesh.rotation.y += dt * 2.2;
    c.mesh.rotation.x += dt * 0.7;
    c.mesh.position.y = c.baseY + Math.sin(performance.now() * 0.003 + c.phase) * 0.18;
  });
  powers.forEach(p => {
    p.mesh.rotation.y += dt * 2.8;
    p.mesh.rotation.x += dt * 1.4;
    p.mesh.position.y = p.baseY + Math.sin(performance.now() * 0.004 + p.phase) * 0.22;
  });
  enemies.forEach(e => {
    e.angle += e.speed * dt;
    e.bounce += dt * 3;
    e.mesh.position.x = e.origin.x + Math.cos(e.angle) * e.radius;
    e.mesh.position.z = e.origin.z + Math.sin(e.angle) * e.radius;
    e.mesh.position.y = 0.55 + Math.abs(Math.sin(e.bounce)) * 0.25;
    e.mesh.rotation.y = -e.angle + Math.PI / 2;
  });
  updateParticles(dt);

  if (!gameActive) return;

  // Timers
  for (const k of Object.keys(activePowers)) {
    if (activePowers[k] > 0) activePowers[k] = Math.max(0, activePowers[k] - dt);
  }
  if (invulnTimer > 0) invulnTimer -= dt;
  updatePowerUI();

  // Blink when invulnerable
  body.visible = invulnTimer <= 0 || Math.floor(invulnTimer * 12) % 2 === 0;

  // Input
  const forward = new THREE.Vector3(-Math.sin(mouseLook.x), 0, -Math.cos(mouseLook.x));
  const right = new THREE.Vector3(Math.cos(mouseLook.x), 0, -Math.sin(mouseLook.x));
  let inputX = 0, inputZ = 0;
  if (keys['KeyW'] || keys['ArrowUp']) inputZ += 1;
  if (keys['KeyS'] || keys['ArrowDown']) inputZ -= 1;
  if (keys['KeyA'] || keys['ArrowLeft']) inputX -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) inputX += 1;
  inputX += joy.x; inputZ += joy.y;
  const inputLen = Math.hypot(inputX, inputZ);
  if (inputLen > 1) { inputX /= inputLen; inputZ /= inputLen; }

  const sprinting = keys['ShiftLeft'] || keys['ShiftRight'];
  let speed = CFG.moveSpeed * (sprinting ? CFG.sprintMult : 1);
  if (activePowers.speed > 0) speed *= 1.55;
  const control = onGround ? 1 : CFG.airControl;

  const wish = new THREE.Vector3();
  wish.addScaledVector(forward, inputZ);
  wish.addScaledVector(right, inputX);
  if (wish.lengthSq() > 0) wish.normalize();

  velocity.x += (wish.x * speed - velocity.x) * Math.min(1, CFG.friction * control * dt);
  velocity.z += (wish.z * speed - velocity.z) * Math.min(1, CFG.friction * control * dt);
  velocity.y += CFG.gravity * dt;

  if (onGround) { coyoteTimer = CFG.coyoteTime; jumpsLeft = 2; }
  else coyoteTimer -= dt;
  jumpBufferTimer -= dt;

  const jumpMult = activePowers.jump > 0 ? 1.35 : 1;
  if (jumpBufferTimer > 0) {
    if (coyoteTimer > 0 || jumpsLeft > 0) {
      const isDouble = !onGround && coyoteTimer <= 0;
      velocity.y = (isDouble ? CFG.doubleJumpForce : CFG.jumpForce) * jumpMult;
      jumpsLeft -= 1;
      coyoteTimer = 0;
      jumpBufferTimer = 0;
      onGround = false;
      if (isDouble) SFX.doubleJump(); else SFX.jump();
      body.scale.set(1.28, 0.68, 1.28);
    }
  }

  player.position.x += velocity.x * dt;
  player.position.y += velocity.y * dt;
  player.position.z += velocity.z * dt;

  wasOnGround = onGround;
  onGround = resolveAABB(player.position, velocity, playerHalf);
  if (onGround && !wasOnGround && velocity.y <= 0.1) {
    SFX.land();
    body.scale.set(1.22, 0.72, 1.22);
  }
  body.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.pow(0.008, dt));

  if (wish.lengthSq() > 0.01) {
    const targetRot = Math.atan2(wish.x, wish.z);
    let diff = targetRot - player.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.rotation.y += diff * Math.min(1, 14 * dt);
  }

  // Camera
  const camOffset = new THREE.Vector3(
    Math.sin(mouseLook.x) * CFG.cameraDist * Math.cos(mouseLook.y),
    CFG.cameraHeight + Math.sin(mouseLook.y) * CFG.cameraDist * 0.9,
    Math.cos(mouseLook.x) * CFG.cameraDist * Math.cos(mouseLook.y)
  );
  desiredCam.copy(player.position).add(camOffset);
  camera.position.lerp(desiredCam, 1 - Math.exp(-CFG.cameraLerp * dt));
  camTarget.copy(player.position).add(new THREE.Vector3(0, 0.55, 0));
  camera.lookAt(camTarget);

  // Magnet
  if (activePowers.magnet > 0) {
    collectibles.forEach(c => {
      const d = player.position.distanceTo(c.mesh.position);
      if (d < CFG.magnetRadius) {
        c.mesh.position.lerp(player.position, 1 - Math.exp(-6 * dt));
      }
    });
  }

  // Collect gold
  for (let i = collectibles.length - 1; i >= 0; i--) {
    const c = collectibles[i];
    if (player.position.distanceTo(c.mesh.position) < 1.2) {
      spawnParticles(c.mesh.position, COLORS.gold, 14);
      scene.remove(c.mesh);
      collectibles.splice(i, 1);
      score++;
      scoreEl.textContent = score;
      SFX.collect();
      body.scale.set(1.35, 0.65, 1.35);
      if (score >= CFG.collectCount) endGame();
    }
  }

  // Collect powers
  for (let i = powers.length - 1; i >= 0; i--) {
    const p = powers[i];
    if (player.position.distanceTo(p.mesh.position) < 1.3) {
      spawnParticles(p.mesh.position, p.type.color, 16);
      scene.remove(p.mesh);
      powers.splice(i, 1);
      activePowers[p.type.id] = p.type.duration;
      SFX.power();
      body.scale.set(1.4, 0.6, 1.4);
    }
  }

  // Enemy contact
  if (invulnTimer <= 0) {
    for (const e of enemies) {
      if (player.position.distanceTo(e.mesh.position) < 1.15) {
        SFX.hit();
        invulnTimer = 1.4;
        // knockback
        const away = player.position.clone().sub(e.mesh.position).normalize();
        velocity.x += away.x * 14;
        velocity.z += away.z * 14;
        velocity.y = 8;
        // penalty: drop one cube if any collected (respawn near player)
        if (score > 0 && collectibles.length < CFG.collectCount) {
          score--;
          scoreEl.textContent = score;
          const mat = new THREE.MeshStandardMaterial({
            map: TEX.gold, emissive: COLORS.gold, emissiveIntensity: 0.45,
            roughness: 0.2, metalness: 0.55,
          });
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), mat);
          mesh.position.copy(player.position).add(new THREE.Vector3((rand() - 0.5) * 4, 1.5, (rand() - 0.5) * 4));
          mesh.castShadow = true;
          scene.add(mesh);
          collectibles.push({ mesh, baseY: mesh.position.y, phase: rand() * 6 });
        }
        break;
      }
    }
  }

  timerEl.textContent = ((performance.now() - startTime) / 1000).toFixed(1);
}

// ---------- LOOP ----------
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
}

// Boot
generateWorld();
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

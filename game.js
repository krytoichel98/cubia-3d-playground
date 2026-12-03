import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

/* ============================================================
   CUBIA ENGINE v2 — lightweight 3D game engine for cube worlds
   ============================================================ */

// ---------- CONFIG ----------
const CFG = {
  worldSize: 48,
  collectCount: 12,
  playerSize: 0.7,
  moveSpeed: 9,
  sprintMult: 1.65,
  jumpForce: 11.5,
  doubleJumpForce: 9.5,
  gravity: -32,
  coyoteTime: 0.12,
  jumpBuffer: 0.12,
  airControl: 0.55,
  friction: 12,
  cameraDist: 5.5,
  cameraHeight: 2.4,
  cameraLerp: 8,
};

const COLORS = {
  coral: 0xff6b6b, teal: 0x4ecdc4, sky: 0x45b7d1,
  mint: 0x96ceb4, cream: 0xffeaa7, purple: 0xa29bfe,
  pink: 0xfd79a8, gold: 0xffd700, grass: 0x3a7d44,
  grassDark: 0x2d5a27, wall: 0x2c3e50, skyBlue: 0x87ceeb,
};

// ---------- AUDIO (Web Audio API) ----------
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
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

const SFX = {
  jump: () => playTone(220, 0.12, 'square', 0.07, 80),
  doubleJump: () => playTone(330, 0.1, 'square', 0.06, 120),
  collect: () => { playTone(523, 0.08, 'sine', 0.1); setTimeout(() => playTone(784, 0.12, 'sine', 0.08), 60); },
  win: () => {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.2, 'sine', 0.1), i * 100));
  },
  land: () => playTone(90, 0.06, 'triangle', 0.05),
};

// ---------- SCENE ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.skyBlue);
scene.fog = new THREE.Fog(COLORS.skyBlue, 35, 90);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 120);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById('game-container').appendChild(renderer.domElement);

// Lighting
const ambient = new THREE.AmbientLight(0xb0c4de, 0.45);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xfff8e7, 1.35);
sun.position.set(25, 45, 15);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 120;
sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40;
sun.shadow.camera.bottom = -40;
sun.shadow.bias = -0.0005;
scene.add(sun);

const hemi = new THREE.HemisphereLight(0x87ceeb, 0x3a7d44, 0.25);
scene.add(hemi);

// ---------- WORLD ----------
const solidBoxes = []; // { min, max, mesh } for AABB

function addSolid(mesh) {
  scene.add(mesh);
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh);
  solidBoxes.push({ min: box.min.clone(), max: box.max.clone(), mesh });
}

// Ground
{
  const geo = new THREE.PlaneGeometry(CFG.worldSize, CFG.worldSize);
  const mat = new THREE.MeshStandardMaterial({ color: COLORS.grass, roughness: 0.85, metalness: 0 });
  const ground = new THREE.Mesh(geo, mat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  // Ground is special — handled by y <= halfHeight
}

// Grid (subtle)
const grid = new THREE.GridHelper(CFG.worldSize, CFG.worldSize, 0x2d5a27, 0x2d5a27);
grid.position.y = 0.015;
grid.material.opacity = 0.35;
grid.material.transparent = true;
scene.add(grid);

function makeBox(w, h, d, x, y, z, color, roughness = 0.45) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  addSolid(mesh);
  return mesh;
}

// Border walls
const half = CFG.worldSize / 2;
const wallH = 4;
makeBox(CFG.worldSize + 2, wallH, 1.2, 0, wallH / 2, -half - 0.6, COLORS.wall, 0.9);
makeBox(CFG.worldSize + 2, wallH, 1.2, 0, wallH / 2,  half + 0.6, COLORS.wall, 0.9);
makeBox(1.2, wallH, CFG.worldSize + 2, -half - 0.6, wallH / 2, 0, COLORS.wall, 0.9);
makeBox(1.2, wallH, CFG.worldSize + 2,  half + 0.6, wallH / 2, 0, COLORS.wall, 0.9);

// Interesting platforms — layered & clustered
const palette = [COLORS.coral, COLORS.teal, COLORS.sky, COLORS.mint, COLORS.cream, COLORS.purple, COLORS.pink];

function randomPlatforms() {
  // Low scattered blocks
  for (let i = 0; i < 18; i++) {
    const s = 1.2 + Math.random() * 1.8;
    const x = (Math.random() - 0.5) * (CFG.worldSize - 8);
    const z = (Math.random() - 0.5) * (CFG.worldSize - 8);
    const y = s / 2;
    makeBox(s, s, s, x, y, z, palette[i % palette.length]);
  }
  // Mid height platforms
  for (let i = 0; i < 12; i++) {
    const w = 2 + Math.random() * 3;
    const d = 2 + Math.random() * 2.5;
    const h = 0.6 + Math.random() * 0.4;
    const x = (Math.random() - 0.5) * (CFG.worldSize - 10);
    const z = (Math.random() - 0.5) * (CFG.worldSize - 10);
    const y = 2.2 + Math.random() * 2.5;
    makeBox(w, h, d, x, y, z, palette[(i + 3) % palette.length], 0.35);
  }
  // High towers / stepping stones
  for (let i = 0; i < 8; i++) {
    const x = (Math.random() - 0.5) * (CFG.worldSize - 12);
    const z = (Math.random() - 0.5) * (CFG.worldSize - 12);
    const levels = 2 + Math.floor(Math.random() * 3);
    for (let l = 0; l < levels; l++) {
      const s = 1.4 - l * 0.15;
      makeBox(s, 0.7, s, x, 1.5 + l * 1.4, z, palette[(i + l) % palette.length]);
    }
  }
  // Central plaza
  makeBox(6, 0.5, 6, 0, 0.25, 0, 0x4a6741, 0.7);
}
randomPlatforms();

// ---------- PLAYER ----------
const player = new THREE.Group();
const bodyMat = new THREE.MeshStandardMaterial({ color: 0xff6b6b, roughness: 0.28, metalness: 0.1 });
const body = new THREE.Mesh(new THREE.BoxGeometry(CFG.playerSize, CFG.playerSize, CFG.playerSize), bodyMat);
body.castShadow = true;
player.add(body);

// Eyes + pupils
const eyeGeo = new THREE.BoxGeometry(0.14, 0.14, 0.05);
const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
[-0.18, 0.18].forEach(ox => {
  const eye = new THREE.Mesh(eyeGeo, eyeMat);
  eye.position.set(ox, 0.12, CFG.playerSize / 2 - 0.01);
  player.add(eye);
  const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.06), pupilMat);
  pupil.position.set(ox, 0.12, CFG.playerSize / 2 + 0.02);
  player.add(pupil);
});

// Small feet for charm
const footMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 });
[-0.22, 0.22].forEach(ox => {
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.28), footMat);
  foot.position.set(ox, -CFG.playerSize / 2 - 0.04, 0.05);
  foot.castShadow = true;
  player.add(foot);
});

player.position.set(0, CFG.playerSize / 2 + 0.5, 0);
scene.add(player);

const playerHalf = CFG.playerSize / 2;

// ---------- PHYSICS STATE ----------
const velocity = new THREE.Vector3();
let onGround = false;
let jumpsLeft = 2;
let coyoteTimer = 0;
let jumpBufferTimer = 0;
let wasOnGround = false;

// ---------- COLLECTIBLES ----------
const collectibles = [];
const collectGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);

function spawnCollectibles() {
  collectibles.forEach(c => scene.remove(c.mesh));
  collectibles.length = 0;

  for (let i = 0; i < CFG.collectCount; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: COLORS.gold,
      emissive: COLORS.gold,
      emissiveIntensity: 0.55,
      roughness: 0.15,
      metalness: 0.4,
    });
    const mesh = new THREE.Mesh(collectGeo, mat);
    mesh.castShadow = true;

    // Prefer higher places sometimes
    const high = Math.random() > 0.45;
    mesh.position.set(
      (Math.random() - 0.5) * (CFG.worldSize - 10),
      high ? 2.5 + Math.random() * 4 : 0.6 + Math.random() * 1.5,
      (Math.random() - 0.5) * (CFG.worldSize - 10)
    );
    scene.add(mesh);
    collectibles.push({ mesh, baseY: mesh.position.y, phase: Math.random() * Math.PI * 2 });
  }
  document.getElementById('total').textContent = CFG.collectCount;
}

// ---------- PARTICLES ----------
const particles = [];
function spawnParticles(pos, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(pos);
    scene.add(m);
    particles.push({
      mesh: m,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 6,
        Math.random() * 5 + 2,
        (Math.random() - 0.5) * 6
      ),
      life: 0.6 + Math.random() * 0.4,
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
      continue;
    }
    p.vel.y -= 18 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.rotation.x += dt * 8;
    p.mesh.rotation.y += dt * 6;
    p.mesh.material.opacity = Math.max(0, p.life * 1.5);
    p.mesh.scale.setScalar(Math.max(0.1, p.life * 1.4));
  }
}

// ---------- CONTROLS ----------
const keys = {};
const mouseLook = { x: 0, y: 0.25 }; // yaw, pitch
let pointerLocked = false;

document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') {
    e.preventDefault();
    jumpBufferTimer = CFG.jumpBuffer;
  }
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
  mouseLook.y = Math.max(-0.4, Math.min(1.2, mouseLook.y));
});

// Mobile joystick
const joy = { x: 0, y: 0, active: false };
const joyEl = document.getElementById('joystick');
const knob = document.getElementById('knob');
const jumpBtn = document.getElementById('jump-btn');

function handleJoy(clientX, clientY) {
  const rect = joyEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = (clientX - cx) / (rect.width / 2);
  let dy = (clientY - cy) / (rect.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  joy.x = dx;
  joy.y = -dy;
  knob.style.transform = `translate(calc(-50% + ${dx * 35}px), calc(-50% + ${dy * 35}px))`;
}

joyEl.addEventListener('touchstart', e => { e.preventDefault(); joy.active = true; handleJoy(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
joyEl.addEventListener('touchmove', e => { e.preventDefault(); if (joy.active) handleJoy(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
joyEl.addEventListener('touchend', () => { joy.active = false; joy.x = 0; joy.y = 0; knob.style.transform = 'translate(-50%, -50%)'; });

jumpBtn.addEventListener('touchstart', e => {
  e.preventDefault();
  jumpBufferTimer = CFG.jumpBuffer;
}, { passive: false });

// ---------- GAME STATE ----------
let gameActive = false;
let score = 0;
let startTime = 0;
let playerColor = 0xff6b6b;

const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over');
const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');

document.querySelectorAll('.color-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    playerColor = parseInt(btn.dataset.color.replace('#', '0x'));
    bodyMat.color.setHex(playerColor);
  });
});

function startGame() {
  ensureAudio();
  startScreen.style.display = 'none';
  gameOverScreen.style.display = 'none';
  score = 0;
  scoreEl.textContent = '0';
  spawnCollectibles();
  player.position.set(0, CFG.playerSize / 2 + 0.6, 0);
  velocity.set(0, 0, 0);
  mouseLook.x = 0;
  mouseLook.y = 0.3;
  jumpsLeft = 2;
  onGround = false;
  startTime = performance.now();
  gameActive = true;
  renderer.domElement.requestPointerLock();
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

function endGame() {
  gameActive = false;
  document.exitPointerLock();
  SFX.win();
  const t = ((performance.now() - startTime) / 1000).toFixed(1);
  document.getElementById('final-time').textContent = t;
  gameOverScreen.style.display = 'flex';
}

// ---------- COLLISION HELPERS ----------
function resolveAABB(pos, vel, halfSize) {
  // Returns corrected position and whether on ground
  let grounded = false;
  const min = new THREE.Vector3(pos.x - halfSize, pos.y - halfSize, pos.z - halfSize);
  const max = new THREE.Vector3(pos.x + halfSize, pos.y + halfSize, pos.z + halfSize);

  for (const s of solidBoxes) {
    if (max.x <= s.min.x || min.x >= s.max.x ||
        max.y <= s.min.y || min.y >= s.max.y ||
        max.z <= s.min.z || min.z >= s.max.z) continue;

    // Penetration depths
    const penX = Math.min(max.x - s.min.x, s.max.x - min.x);
    const penY = Math.min(max.y - s.min.y, s.max.y - min.y);
    const penZ = Math.min(max.z - s.min.z, s.max.z - min.z);

    // Resolve smallest axis
    if (penY <= penX && penY <= penZ) {
      if (pos.y > (s.min.y + s.max.y) / 2) {
        // Landing on top
        pos.y = s.max.y + halfSize;
        if (vel.y < 0) {
          vel.y = 0;
          grounded = true;
        }
      } else {
        // Hit ceiling
        pos.y = s.min.y - halfSize;
        if (vel.y > 0) vel.y = 0;
      }
    } else if (penX <= penZ) {
      if (pos.x > (s.min.x + s.max.x) / 2) pos.x = s.max.x + halfSize;
      else pos.x = s.min.x - halfSize;
      vel.x = 0;
    } else {
      if (pos.z > (s.min.z + s.max.z) / 2) pos.z = s.max.z + halfSize;
      else pos.z = s.min.z - halfSize;
      vel.z = 0;
    }

    // Update min/max after correction
    min.set(pos.x - halfSize, pos.y - halfSize, pos.z - halfSize);
    max.set(pos.x + halfSize, pos.y + halfSize, pos.z + halfSize);
  }

  // Floor
  if (pos.y < halfSize) {
    pos.y = halfSize;
    if (vel.y < 0) vel.y = 0;
    grounded = true;
  }

  // World bounds
  const bound = CFG.worldSize / 2 - halfSize - 0.5;
  pos.x = Math.max(-bound, Math.min(bound, pos.x));
  pos.z = Math.max(-bound, Math.min(bound, pos.z));

  return grounded;
}

// ---------- UPDATE ----------
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();
const desiredCam = new THREE.Vector3();

function update(dt) {
  if (!gameActive) {
    // Idle spin of collectibles even on menu
    collectibles.forEach((c, i) => {
      c.mesh.rotation.y += dt * 1.5;
      c.mesh.position.y = c.baseY + Math.sin(performance.now() * 0.002 + c.phase) * 0.15;
    });
    updateParticles(dt);
    return;
  }

  // --- Input ---
  const forward = new THREE.Vector3(-Math.sin(mouseLook.x), 0, -Math.cos(mouseLook.x));
  const right = new THREE.Vector3(Math.cos(mouseLook.x), 0, -Math.sin(mouseLook.x));

  let inputX = 0, inputZ = 0;
  if (keys['KeyW'] || keys['ArrowUp']) inputZ += 1;
  if (keys['KeyS'] || keys['ArrowDown']) inputZ -= 1;
  if (keys['KeyA'] || keys['ArrowLeft']) inputX -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) inputX += 1;
  // Mobile
  inputX += joy.x;
  inputZ += joy.y;

  const inputLen = Math.hypot(inputX, inputZ);
  if (inputLen > 1) { inputX /= inputLen; inputZ /= inputLen; }

  const sprinting = keys['ShiftLeft'] || keys['ShiftRight'];
  const speed = CFG.moveSpeed * (sprinting ? CFG.sprintMult : 1);
  const control = onGround ? 1 : CFG.airControl;

  const wish = new THREE.Vector3();
  wish.addScaledVector(forward, inputZ);
  wish.addScaledVector(right, inputX);
  if (wish.lengthSq() > 0) wish.normalize();

  // Horizontal velocity with acceleration / friction feel
  const targetVelX = wish.x * speed;
  const targetVelZ = wish.z * speed;
  const accel = onGround ? CFG.friction : CFG.friction * 0.4;
  velocity.x += (targetVelX - velocity.x) * Math.min(1, accel * control * dt);
  velocity.z += (targetVelZ - velocity.z) * Math.min(1, accel * control * dt);

  // Gravity
  velocity.y += CFG.gravity * dt;

  // Coyote + jump buffer
  if (onGround) {
    coyoteTimer = CFG.coyoteTime;
    jumpsLeft = 2;
  } else {
    coyoteTimer -= dt;
  }
  jumpBufferTimer -= dt;

  if (jumpBufferTimer > 0) {
    if (coyoteTimer > 0 || (jumpsLeft > 0 && !onGround)) {
      const isDouble = !onGround && coyoteTimer <= 0;
      velocity.y = isDouble ? CFG.doubleJumpForce : CFG.jumpForce;
      jumpsLeft = isDouble ? jumpsLeft - 1 : jumpsLeft - 1;
      coyoteTimer = 0;
      jumpBufferTimer = 0;
      onGround = false;
      if (isDouble) SFX.doubleJump();
      else SFX.jump();
      // Squash stretch
      body.scale.set(1.25, 0.7, 1.25);
    }
  }

  // Integrate
  player.position.x += velocity.x * dt;
  player.position.y += velocity.y * dt;
  player.position.z += velocity.z * dt;

  // Collide
  wasOnGround = onGround;
  onGround = resolveAABB(player.position, velocity, playerHalf);

  if (onGround && !wasOnGround && velocity.y <= 0.1) {
    SFX.land();
    body.scale.set(1.2, 0.75, 1.2);
  }

  // Recover scale
  body.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.pow(0.01, dt));

  // Face movement direction
  if (wish.lengthSq() > 0.01) {
    const targetRot = Math.atan2(wish.x, wish.z);
    let diff = targetRot - player.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.rotation.y += diff * Math.min(1, 12 * dt);
  }

  // Camera — third person orbit
  const camOffset = new THREE.Vector3(
    Math.sin(mouseLook.x) * CFG.cameraDist * Math.cos(mouseLook.y),
    CFG.cameraHeight + Math.sin(mouseLook.y) * CFG.cameraDist * 0.9,
    Math.cos(mouseLook.x) * CFG.cameraDist * Math.cos(mouseLook.y)
  );
  desiredCam.copy(player.position).add(camOffset);
  camera.position.lerp(desiredCam, 1 - Math.exp(-CFG.cameraLerp * dt));

  camTarget.copy(player.position).add(new THREE.Vector3(0, 0.6, 0));
  camera.lookAt(camTarget);

  // Collectibles
  for (let i = collectibles.length - 1; i >= 0; i--) {
    const c = collectibles[i];
    c.mesh.rotation.y += dt * 2.2;
    c.mesh.rotation.x += dt * 0.8;
    c.mesh.position.y = c.baseY + Math.sin(performance.now() * 0.003 + c.phase) * 0.18;

    if (player.position.distanceTo(c.mesh.position) < 1.15) {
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

  updateParticles(dt);

  // Timer
  timerEl.textContent = ((performance.now() - startTime) / 1000).toFixed(1);
}

// ---------- LOOP ----------
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
}
animate();

// Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Spawn a few collectibles on load so the world isn't empty on start screen
spawnCollectibles();

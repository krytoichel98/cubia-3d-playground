import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

// === CONFIG ===
const WORLD_SIZE = 40;
const BLOCK_SIZE = 1;
const COLLECTIBLES_COUNT = 10;

// Colors matching CUBIA palette
const COLORS = {
  coral: 0xff6b6b,
  teal: 0x4ecdc4,
  sky: 0x45b7d1,
  mint: 0x96ceb4,
  cream: 0xffeaa7,
  navy: 0x1a1a2e,
  gold: 0xffd700
};

let playerColor = 0xff6b6b;
let score = 0;
let startTime = 0;
let gameActive = false;

// === SCENE SETUP ===
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 30, 80);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('game-container').appendChild(renderer.domElement);

// Lights
const ambient = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xfff5e6, 1.2);
sun.position.set(20, 40, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 100;
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
scene.add(sun);

// === WORLD ===
const groundGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE);
const groundMat = new THREE.MeshStandardMaterial({ color: 0x3a7d44, roughness: 0.8 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Grid helper for chunky look
const grid = new THREE.GridHelper(WORLD_SIZE, WORLD_SIZE, 0x2d5a27, 0x2d5a27);
grid.position.y = 0.01;
scene.add(grid);

// Platforms and obstacles
const platforms = [];
function createBlock(x, y, z, color, size = 1) {
  const geo = new THREE.BoxGeometry(size, size, size);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.4 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y + size / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  platforms.push(mesh);
  return mesh;
}

// Random platforms
for (let i = 0; i < 25; i++) {
  const x = (Math.random() - 0.5) * (WORLD_SIZE - 4);
  const z = (Math.random() - 0.5) * (WORLD_SIZE - 4);
  const y = Math.floor(Math.random() * 3);
  const colors = [COLORS.coral, COLORS.teal, COLORS.sky, COLORS.mint, COLORS.cream];
  createBlock(x, y, z, colors[Math.floor(Math.random() * colors.length)], 1 + Math.random() * 1.5);
}

// Border walls
const wallMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.9 });
function createWall(w, h, d, x, y, z) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, wallMat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  platforms.push(mesh);
}
createWall(WORLD_SIZE + 2, 3, 1, 0, 1.5, -WORLD_SIZE / 2 - 0.5);
createWall(WORLD_SIZE + 2, 3, 1, 0, 1.5, WORLD_SIZE / 2 + 0.5);
createWall(1, 3, WORLD_SIZE + 2, -WORLD_SIZE / 2 - 0.5, 1.5, 0);
createWall(1, 3, WORLD_SIZE + 2, WORLD_SIZE / 2 + 0.5, 1.5, 0);

// === PLAYER (chunky cube character) ===
const player = new THREE.Group();
const bodyGeo = new THREE.BoxGeometry(0.8, 0.8, 0.8);
const bodyMat = new THREE.MeshStandardMaterial({ color: playerColor, roughness: 0.3 });
const body = new THREE.Mesh(bodyGeo, bodyMat);
body.castShadow = true;
player.add(body);

// Eyes
const eyeGeo = new THREE.BoxGeometry(0.15, 0.15, 0.05);
const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
[-0.2, 0.2].forEach(ox => {
  const eye = new THREE.Mesh(eyeGeo, eyeMat);
  eye.position.set(ox, 0.15, 0.4);
  player.add(eye);
  const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), pupilMat);
  pupil.position.set(ox, 0.15, 0.43);
  player.add(pupil);
});

player.position.set(0, 1, 0);
scene.add(player);

// === COLLECTIBLES ===
const collectibles = [];
const collectGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
const collectMat = new THREE.MeshStandardMaterial({
  color: COLORS.gold,
  emissive: COLORS.gold,
  emissiveIntensity: 0.4,
  roughness: 0.2
});

function spawnCollectibles() {
  for (const c of collectibles) scene.remove(c);
  collectibles.length = 0;
  for (let i = 0; i < COLLECTIBLES_COUNT; i++) {
    const mesh = new THREE.Mesh(collectGeo, collectMat.clone());
    mesh.position.set(
      (Math.random() - 0.5) * (WORLD_SIZE - 6),
      0.5 + Math.random() * 3,
      (Math.random() - 0.5) * (WORLD_SIZE - 6)
    );
    mesh.castShadow = true;
    scene.add(mesh);
    collectibles.push(mesh);
  }
  document.getElementById('total').textContent = COLLECTIBLES_COUNT;
}

// === CONTROLS ===
const controls = new PointerLockControls(camera, document.body);
const keys = {};
let velocity = new THREE.Vector3();
let onGround = false;
const speed = 8;
const jumpForce = 10;
const gravity = -25;

document.addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Space') e.preventDefault(); });
document.addEventListener('keyup', e => { keys[e.code] = false; });

// === UI ===
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');

document.querySelectorAll('.color-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    playerColor = parseInt(btn.dataset.color.replace('#', '0x'));
    body.material.color.setHex(playerColor);
  });
});

function startGame() {
  startScreen.style.display = 'none';
  gameOverScreen.style.display = 'none';
  score = 0;
  scoreEl.textContent = '0';
  spawnCollectibles();
  player.position.set(0, 1, 0);
  velocity.set(0, 0, 0);
  camera.position.set(0, 2, 5);
  controls.lock();
  startTime = performance.now();
  gameActive = true;
}

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

controls.addEventListener('lock', () => {
  if (!gameActive) startGame();
});

controls.addEventListener('unlock', () => {
  if (gameActive && score < COLLECTIBLES_COUNT) {
    // pause logic could go here
  }
});

// === PHYSICS & UPDATE ===
const clock = new THREE.Clock();
const playerBox = new THREE.Box3();
const platformBox = new THREE.Box3();

function updatePlayer(dt) {
  if (!gameActive) return;

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

  const move = new THREE.Vector3();
  if (keys['KeyW'] || keys['ArrowUp']) move.add(forward);
  if (keys['KeyS'] || keys['ArrowDown']) move.sub(forward);
  if (keys['KeyA'] || keys['ArrowLeft']) move.sub(right);
  if (keys['KeyD'] || keys['ArrowRight']) move.add(right);
  if (move.length() > 0) move.normalize().multiplyScalar(speed * dt);

  // Horizontal move
  player.position.x += move.x;
  player.position.z += move.z;

  // Gravity & jump
  velocity.y += gravity * dt;
  if ((keys['Space'] || keys['KeyW'] && onGround) && onGround) {
    velocity.y = jumpForce;
    onGround = false;
  }
  player.position.y += velocity.y * dt;

  // Ground collision
  onGround = false;
  if (player.position.y <= 0.4) {
    player.position.y = 0.4;
    velocity.y = 0;
    onGround = true;
  }

  // Simple platform collision
  playerBox.setFromObject(player);
  for (const p of platforms) {
    platformBox.setFromObject(p);
    if (playerBox.intersectsBox(platformBox)) {
      const playerBottom = player.position.y - 0.4;
      const platformTop = p.position.y + 0.5 * (p.geometry.parameters?.height || 1);
      if (velocity.y <= 0 && playerBottom < platformTop + 0.2 && playerBottom > platformTop - 0.5) {
        player.position.y = platformTop + 0.4;
        velocity.y = 0;
        onGround = true;
      }
    }
  }

  // Keep in bounds
  const half = WORLD_SIZE / 2 - 1;
  player.position.x = Math.max(-half, Math.min(half, player.position.x));
  player.position.z = Math.max(-half, Math.min(half, player.position.z));

  // Camera follow (third person-ish with pointer lock)
  const camOffset = new THREE.Vector3(0, 2.5, 4);
  camOffset.applyQuaternion(camera.quaternion);
  // Soft follow
  const targetCam = player.position.clone().add(new THREE.Vector3(0, 1.5, 0));
  camera.position.lerp(targetCam.clone().add(
    new THREE.Vector3(0, 0, 0).setFromMatrixColumn(camera.matrix, 2).multiplyScalar(4)
  ), 0.1);
  // Better: keep pointer lock feel but offset above player
  camera.position.y = player.position.y + 1.8;

  // Collectibles
  for (let i = collectibles.length - 1; i >= 0; i--) {
    const c = collectibles[i];
    c.rotation.y += dt * 2;
    c.rotation.x += dt * 1.5;
    c.position.y += Math.sin(performance.now() * 0.003 + i) * 0.002;

    if (player.position.distanceTo(c.position) < 1.2) {
      scene.remove(c);
      collectibles.splice(i, 1);
      score++;
      scoreEl.textContent = score;
      // Pop effect
      body.scale.set(1.3, 0.7, 1.3);
      setTimeout(() => body.scale.set(1, 1, 1), 100);

      if (score >= COLLECTIBLES_COUNT) {
        endGame();
      }
    }
  }

  // Timer
  const elapsed = ((performance.now() - startTime) / 1000).toFixed(1);
  timerEl.textContent = elapsed;
}

function endGame() {
  gameActive = false;
  controls.unlock();
  const finalTime = ((performance.now() - startTime) / 1000).toFixed(1);
  document.getElementById('final-time').textContent = finalTime;
  gameOverScreen.style.display = 'flex';
}

// === ANIMATE ===
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  updatePlayer(dt);
  renderer.render(scene, camera);
}
animate();

// Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Click to start pointer lock
renderer.domElement.addEventListener('click', () => {
  if (gameActive && !controls.isLocked) controls.lock();
});

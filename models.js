import * as THREE from 'three';

/* ============================================================
   CUBIA MODEL FACTORY — detailed chunky plastic characters
   ============================================================ */

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.32,
    metalness: opts.metalness ?? 0.12,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    flatShading: true,
  });
}

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Hero cube character with head, limbs, backpack, expression */
export function buildHero(color = 0xff6b6b) {
  const root = new THREE.Group();
  const bodyMat = mat(color, { roughness: 0.28, metalness: 0.15 });
  const dark = mat(0x1a1a22, { roughness: 0.5 });
  const light = mat(0xffffff, { roughness: 0.4 });
  const accent = mat(0xffeaa7, { roughness: 0.35 });

  // torso
  const torso = box(0.72, 0.62, 0.52, bodyMat, 0, 0.15, 0);
  root.add(torso);

  // head
  const head = box(0.58, 0.52, 0.52, bodyMat, 0, 0.68, 0.02);
  root.add(head);

  // ears / antenna stubs
  root.add(box(0.12, 0.18, 0.12, bodyMat, -0.28, 0.92, 0));
  root.add(box(0.12, 0.18, 0.12, bodyMat, 0.28, 0.92, 0));
  root.add(box(0.08, 0.14, 0.08, accent, -0.28, 1.05, 0));
  root.add(box(0.08, 0.14, 0.08, accent, 0.28, 1.05, 0));

  // eyes (big friendly)
  const eyeL = box(0.16, 0.18, 0.06, light, -0.14, 0.72, 0.28);
  const eyeR = box(0.16, 0.18, 0.06, light, 0.14, 0.72, 0.28);
  root.add(eyeL, eyeR);
  const pupilL = box(0.09, 0.11, 0.05, dark, -0.14, 0.71, 0.32);
  const pupilR = box(0.09, 0.11, 0.05, dark, 0.14, 0.71, 0.32);
  root.add(pupilL, pupilR);
  // eye shine
  root.add(box(0.04, 0.04, 0.04, light, -0.12, 0.76, 0.34));
  root.add(box(0.04, 0.04, 0.04, light, 0.16, 0.76, 0.34));

  // smile
  root.add(box(0.22, 0.05, 0.04, dark, 0, 0.55, 0.28));
  root.add(box(0.05, 0.06, 0.04, dark, -0.12, 0.57, 0.28));
  root.add(box(0.05, 0.06, 0.04, dark, 0.12, 0.57, 0.28));

  // arms
  const armL = box(0.2, 0.42, 0.22, bodyMat, -0.48, 0.12, 0);
  const armR = box(0.2, 0.42, 0.22, bodyMat, 0.48, 0.12, 0);
  root.add(armL, armR);
  // hands
  root.add(box(0.22, 0.18, 0.24, bodyMat, -0.48, -0.12, 0.02));
  root.add(box(0.22, 0.18, 0.24, bodyMat, 0.48, -0.12, 0.02));

  // legs
  const legL = box(0.24, 0.32, 0.28, bodyMat, -0.18, -0.32, 0);
  const legR = box(0.24, 0.32, 0.28, bodyMat, 0.18, -0.32, 0);
  root.add(legL, legR);
  // boots
  root.add(box(0.26, 0.14, 0.34, dark, -0.18, -0.52, 0.04));
  root.add(box(0.26, 0.14, 0.34, dark, 0.18, -0.52, 0.04));

  // backpack
  root.add(box(0.48, 0.4, 0.2, accent, 0, 0.2, -0.34));
  root.add(box(0.16, 0.12, 0.08, dark, 0, 0.32, -0.42));

  // belt
  root.add(box(0.74, 0.08, 0.54, dark, 0, -0.12, 0));
  root.add(box(0.12, 0.1, 0.08, accent, 0, -0.12, 0.28));

  // hit proxy (invisible) for scale squash — torso reference
  const proxy = box(0.72, 0.9, 0.52, mat(color, { roughness: 1 }), 0, 0.1, 0);
  proxy.visible = false;
  root.add(proxy);

  // shield bubble
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xa29bfe, transparent: true, opacity: 0, wireframe: true })
  );
  root.add(shield);

  root.userData.parts = { torso, head, armL, armR, legL, legR, pupilL, pupilR, proxy };
  return { root, bodyMat, shield, proxy, parts: root.userData.parts };
}

/** Angry cube enemy / boss */
export function buildEnemy(isBoss = false) {
  const root = new THREE.Group();
  const scale = isBoss ? 1.45 : 1;
  const col = isBoss ? 0xc0392b : 0xff4757;
  const bodyMat = mat(col, { roughness: 0.3, metalness: 0.18, emissive: isBoss ? 0x4a0000 : 0x330000, emissiveIntensity: 0.35 });
  const dark = mat(0x140808, { roughness: 0.5 });
  const eyeW = mat(0xffeeee, { roughness: 0.4 });
  const pupil = mat(isBoss ? 0xff0000 : 0x220000, { roughness: 0.3, emissive: isBoss ? 0xff0000 : 0x000000, emissiveIntensity: isBoss ? 0.6 : 0 });
  const horn = mat(0x2d3436, { roughness: 0.45 });

  // body
  root.add(box(0.85 * scale, 0.75 * scale, 0.7 * scale, bodyMat, 0, 0.1 * scale, 0));
  // head block
  root.add(box(0.7 * scale, 0.55 * scale, 0.65 * scale, bodyMat, 0, 0.7 * scale, 0.05 * scale));

  // angry brows
  root.add(box(0.22 * scale, 0.06 * scale, 0.06 * scale, dark, -0.18 * scale, 0.88 * scale, 0.36 * scale));
  root.add(box(0.22 * scale, 0.06 * scale, 0.06 * scale, dark, 0.18 * scale, 0.88 * scale, 0.36 * scale));
  // tilt brows via rotation
  root.children[root.children.length - 2].rotation.z = 0.35;
  root.children[root.children.length - 1].rotation.z = -0.35;

  // eyes
  root.add(box(0.18 * scale, 0.2 * scale, 0.06 * scale, eyeW, -0.16 * scale, 0.72 * scale, 0.36 * scale));
  root.add(box(0.18 * scale, 0.2 * scale, 0.06 * scale, eyeW, 0.16 * scale, 0.72 * scale, 0.36 * scale));
  root.add(box(0.1 * scale, 0.12 * scale, 0.05 * scale, pupil, -0.16 * scale, 0.7 * scale, 0.4 * scale));
  root.add(box(0.1 * scale, 0.12 * scale, 0.05 * scale, pupil, 0.16 * scale, 0.7 * scale, 0.4 * scale));

  // fangs
  root.add(box(0.08 * scale, 0.14 * scale, 0.06 * scale, eyeW, -0.1 * scale, 0.48 * scale, 0.38 * scale));
  root.add(box(0.08 * scale, 0.14 * scale, 0.06 * scale, eyeW, 0.1 * scale, 0.48 * scale, 0.38 * scale));

  // horns
  const hL = box(0.12 * scale, 0.28 * scale, 0.12 * scale, horn, -0.28 * scale, 1.05 * scale, -0.05 * scale);
  const hR = box(0.12 * scale, 0.28 * scale, 0.12 * scale, horn, 0.28 * scale, 1.05 * scale, -0.05 * scale);
  hL.rotation.z = 0.4; hR.rotation.z = -0.4;
  root.add(hL, hR);

  // arms
  root.add(box(0.22 * scale, 0.45 * scale, 0.22 * scale, bodyMat, -0.55 * scale, 0.05 * scale, 0));
  root.add(box(0.22 * scale, 0.45 * scale, 0.22 * scale, bodyMat, 0.55 * scale, 0.05 * scale, 0));
  // claws
  root.add(box(0.26 * scale, 0.16 * scale, 0.28 * scale, dark, -0.55 * scale, -0.22 * scale, 0.06 * scale));
  root.add(box(0.26 * scale, 0.16 * scale, 0.28 * scale, dark, 0.55 * scale, -0.22 * scale, 0.06 * scale));

  // legs
  root.add(box(0.28 * scale, 0.28 * scale, 0.3 * scale, bodyMat, -0.22 * scale, -0.4 * scale, 0));
  root.add(box(0.28 * scale, 0.28 * scale, 0.3 * scale, bodyMat, 0.22 * scale, -0.4 * scale, 0));

  if (isBoss) {
    // crown
    const gold = mat(0xffd700, { roughness: 0.25, metalness: 0.6, emissive: 0xffd700, emissiveIntensity: 0.35 });
    root.add(box(0.5 * scale, 0.12 * scale, 0.5 * scale, gold, 0, 1.12 * scale, 0));
    for (let i = -1; i <= 1; i++) {
      const spike = box(0.1 * scale, 0.22 * scale, 0.1 * scale, gold, i * 0.18 * scale, 1.28 * scale, 0);
      root.add(spike);
    }
    // shoulder pads
    root.add(box(0.3 * scale, 0.2 * scale, 0.3 * scale, dark, -0.55 * scale, 0.35 * scale, 0));
    root.add(box(0.3 * scale, 0.2 * scale, 0.3 * scale, dark, 0.55 * scale, 0.35 * scale, 0));
  }

  const hitSize = 0.85 * scale;
  return { root, hitSize };
}

/** Spinning gold crystal collectible */
export function buildGem() {
  const root = new THREE.Group();
  const gold = mat(0xffd700, { roughness: 0.15, metalness: 0.65, emissive: 0xffaa00, emissiveIntensity: 0.45 });
  const core = mat(0xfff3c4, { roughness: 0.1, metalness: 0.4, emissive: 0xffeaa7, emissiveIntensity: 0.5 });

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), gold);
  crystal.castShadow = true;
  root.add(crystal);

  const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), core);
  root.add(inner);

  // ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.035, 6, 16),
    mat(0xffeaa7, { roughness: 0.2, metalness: 0.5, emissive: 0xffd700, emissiveIntensity: 0.3 })
  );
  ring.rotation.x = Math.PI / 2;
  root.add(ring);

  const light = new THREE.PointLight(0xffd700, 0.5, 5);
  root.add(light);

  root.userData.crystal = crystal;
  root.userData.ring = ring;
  return root;
}

/** Power-up: floating crystal with icon face */
export function buildPower(color, id) {
  const root = new THREE.Group();
  const m = mat(color, { roughness: 0.2, metalness: 0.3, emissive: color, emissiveIntensity: 0.55 });
  const dark = mat(0x111111);

  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), m);
  body.castShadow = true;
  root.add(body);

  // small emblem cubes depending on type
  if (id === 'speed') {
    root.add(box(0.2, 0.06, 0.06, dark, 0, 0, 0.2));
    root.add(box(0.06, 0.06, 0.16, dark, 0.08, 0, 0.12));
  } else if (id === 'jump') {
    root.add(box(0.06, 0.2, 0.06, dark, 0, 0.05, 0.2));
    root.add(box(0.14, 0.06, 0.06, dark, 0, -0.05, 0.2));
  } else if (id === 'magnet') {
    root.add(box(0.16, 0.06, 0.06, dark, 0, 0.06, 0.2));
    root.add(box(0.06, 0.14, 0.06, dark, -0.05, 0, 0.2));
    root.add(box(0.06, 0.14, 0.06, dark, 0.05, 0, 0.2));
  } else {
    // shield
    root.add(box(0.18, 0.2, 0.05, dark, 0, 0, 0.2));
  }

  const light = new THREE.PointLight(color, 0.45, 5);
  root.add(light);
  root.userData.body = body;
  return root;
}

/** Low-poly tree decoration */
export function buildTree(x, z) {
  const root = new THREE.Group();
  const trunk = mat(0x6d4c41, { roughness: 0.8 });
  const leaf = mat(0x27ae60, { roughness: 0.55 });
  const leaf2 = mat(0x2ecc71, { roughness: 0.5 });

  root.add(box(0.28, 0.7, 0.28, trunk, 0, 0.35, 0));
  root.add(box(0.9, 0.45, 0.9, leaf, 0, 0.95, 0));
  root.add(box(0.7, 0.4, 0.7, leaf2, 0, 1.3, 0));
  root.add(box(0.45, 0.35, 0.45, leaf, 0, 1.6, 0));
  root.position.set(x, 0, z);
  return root;
}

/** Rock cluster */
export function buildRock(x, z) {
  const root = new THREE.Group();
  const stone = mat(0x7f8c8d, { roughness: 0.9, metalness: 0.05 });
  const stone2 = mat(0x95a5a6, { roughness: 0.85 });
  root.add(box(0.8 + Math.random() * 0.5, 0.4 + Math.random() * 0.3, 0.7, stone, 0, 0.25, 0));
  root.add(box(0.4, 0.3, 0.4, stone2, 0.35, 0.2, 0.2));
  root.position.set(x, 0, z);
  root.rotation.y = Math.random() * Math.PI;
  return root;
}

/** Flower / candy prop */
export function buildFlower(x, z, color) {
  const root = new THREE.Group();
  const stem = mat(0x2ecc71);
  const petal = mat(color, { roughness: 0.4 });
  root.add(box(0.08, 0.35, 0.08, stem, 0, 0.18, 0));
  root.add(box(0.22, 0.12, 0.22, petal, 0, 0.4, 0));
  root.add(box(0.1, 0.1, 0.1, mat(0xffeaa7), 0, 0.48, 0));
  root.position.set(x, 0, z);
  return root;
}

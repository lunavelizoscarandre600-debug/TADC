import * as THREE from "three";

export const WEAPON_CATALOG = {
  pistol: {
    id: "pistol",
    name: "Pistola del Circo",
    cooldown: 0.28,
    range: 42,
    hasScope: false,
    color: 0xffd166
  },
  smg: {
    id: "smg",
    name: "Ráfaga Rápida",
    cooldown: 0.11,
    range: 34,
    hasScope: false,
    color: 0x00bbf9
  },
  sniper: {
    id: "sniper",
    name: "Francotirador",
    cooldown: 0.95,
    range: 110,
    hasScope: true,
    color: 0xff006e
  }
};

export function createWeaponModel(weaponId) {
  const cfg = WEAPON_CATALOG[weaponId] || WEAPON_CATALOG.pistol;
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x22223b, roughness: 0.5 });

  if (weaponId === "sniper") {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.28), darkMat);
    stock.position.set(0, -0.02, 0.14);

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.45), bodyMat);
    receiver.position.set(0, 0, -0.1);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 10), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.52);

    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 12), darkMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.09, -0.14);

    group.add(stock, receiver, barrel, scope);
  } else if (weaponId === "smg") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.38), bodyMat);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.22), darkMat);
    barrel.position.set(0, 0.02, -0.28);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.08), darkMat);
    mag.position.set(0, -0.15, -0.04);
    mag.rotation.x = 0.2;

    group.add(body, barrel, mag);
  } else {
    // Pistola
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.32), bodyMat);
    slide.position.set(0, 0.03, -0.08);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.09), darkMat);
    grip.position.set(0, -0.07, 0.03);
    grip.rotation.x = -0.25;

    group.add(slide, grip);
  }

  return group;
}

export class WeaponSystem {
  constructor(scene) {
    this.scene = scene;
    this.worldPickups = []; // { id, type, mesh, position }
    this.tracers = []; // { line, life }
    this.lastShotTime = 0;

    this._spawnInitialWeapons();
  }

  _spawnInitialWeapons() {
    const spawns = [
      { id: "w_1", type: "pistol", x: -4, z: 0 },
      { id: "w_2", type: "smg", x: 4, z: -2 },
      { id: "w_3", type: "sniper", x: 0, z: -9 },
      { id: "w_4", type: "pistol", x: 5, z: 4 },
      { id: "w_5", type: "smg", x: -5, z: 5 },
      { id: "w_6", type: "sniper", x: 0, z: 9 }
    ];

    for (const s of spawns) {
      this.spawnPickup(s.id, s.type, { x: s.x, y: 0.45, z: s.z });
    }
  }

  spawnPickup(id, type, position) {
    const mesh = createWeaponModel(type);
    mesh.scale.setScalar(1.6);
    mesh.position.set(position.x, position.y, position.z);
    this.scene.add(mesh);

    this.worldPickups.push({
      id,
      type,
      mesh,
      position: { x: position.x, y: position.y, z: position.z }
    });
  }

  removePickup(pickupId) {
    const idx = this.worldPickups.findIndex((p) => p.id === pickupId);
    if (idx !== -1) {
      this.scene.remove(this.worldPickups[idx].mesh);
      this.worldPickups.splice(idx, 1);
    }
  }

  findNearestPickup(playerPos, maxDist = 2.6) {
    let best = null;
    let bestDist = maxDist;

    for (const p of this.worldPickups) {
      const dx = p.position.x - playerPos.x;
      const dz = p.position.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < bestDist) {
        bestDist = dist;
        best = p;
      }
    }
    return best;
  }

  canShoot(weaponId) {
    const cfg = WEAPON_CATALOG[weaponId];
    if (!cfg) return false;
    const now = performance.now() / 1000;
    return now - this.lastShotTime >= cfg.cooldown;
  }

  markShot() {
    this.lastShotTime = performance.now() / 1000;
  }

  spawnTracer(startVec, endVec, color = 0xffd166) {
    const points = [startVec.clone(), endVec.clone()];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({ color });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.09 });
  }

  update(dt, elapsedTime) {
    for (const p of this.worldPickups) {
      p.mesh.rotation.y += dt * 1.8;
      p.mesh.position.y = p.position.y + Math.sin(elapsedTime * 3 + p.position.x) * 0.08;
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        t.line.material.dispose();
        this.tracers.splice(i, 1);
      }
    }
  }
}
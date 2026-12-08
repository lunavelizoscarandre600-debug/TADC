import * as THREE from "three";

export const WEAPON_CATALOG = {
  pistol: {
    key: "pistol",
    name: "Pistola de Feria",
    damage: 1,
    cooldown: 0.42,
    range: 45,
    pellets: 1,
    spread: 0.015,
    hasScope: false,
    color: 0xffbe0b
  },
  shotgun: {
    key: "shotgun",
    name: "Escopeta de Confeti",
    damage: 1,
    cooldown: 0.85,
    range: 22,
    pellets: 5,
    spread: 0.09,
    hasScope: false,
    color: 0xff006e
  },
  sniper: {
    key: "sniper",
    name: "Rifle Telescópico",
    damage: 2,
    cooldown: 1.15,
    range: 85,
    pellets: 1,
    spread: 0.002,
    hasScope: true,
    color: 0x00bbf9
  },
  blaster: {
    key: "blaster",
    name: "Lanzador Digital",
    damage: 1,
    cooldown: 0.25,
    range: 40,
    pellets: 1,
    spread: 0.03,
    hasScope: false,
    color: 0x06d6a0
  }
};

export function createWeaponMesh(weaponKey) {
  const cfg = WEAPON_CATALOG[weaponKey] || WEAPON_CATALOG.pistol;
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: cfg.color,
    roughness: 0.35,
    metalness: 0.25
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x22223b,
    roughness: 0.5
  });

  if (weaponKey === "sniper") {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.95), bodyMat);
    barrel.position.set(0, 0.02, -0.2);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 12), darkMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.1, -0.12);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.12), darkMat);
    grip.position.set(0, -0.09, 0.12);
    group.add(barrel, scope, grip);
  } else if (weaponKey === "shotgun") {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.72), bodyMat);
    barrel.position.set(0, 0.02, -0.14);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.22), darkMat);
    pump.position.set(0, -0.03, -0.2);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.13), darkMat);
    grip.position.set(0, -0.09, 0.12);
    group.add(barrel, pump, grip);
  } else if (weaponKey === "blaster") {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.55, 14), bodyMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.02, -0.1);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 18), darkMat);
    ring.position.set(0, 0.02, -0.25);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.11), darkMat);
    grip.position.set(0, -0.09, 0.08);
    group.add(core, ring, grip);
  } else {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.42), bodyMat);
    slide.position.set(0, 0.03, -0.08);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.1), darkMat);
    grip.position.set(0, -0.07, 0.06);
    group.add(slide, grip);
  }

  return group;
}

export class WeaponSystem {
  constructor(scene) {
    this.scene = scene;
    this.pickups = [];
    this.tracers = [];
    this._spawnInitialPickups();
  }

  _spawnInitialPickups() {
    const spawns = [
      { key: "pistol", x: -4.5, z: 3.5 },
      { key: "shotgun", x: 4.5, z: 3.5 },
      { key: "sniper", x: 0, z: -8.5 },
      { key: "blaster", x: 0, z: 8.5 }
    ];

    for (const s of spawns) {
      this.spawnPickup(s.key, s.x, s.z);
    }
  }

  spawnPickup(weaponKey, x, z) {
    const mesh = createWeaponMesh(weaponKey);
    mesh.position.set(x, 0.85, z);
    mesh.scale.setScalar(1.35);
    this.scene.add(mesh);

    this.pickups.push({
      id: `${weaponKey}_${Math.random().toString(36).slice(2, 7)}`,
      key: weaponKey,
      mesh,
      pos: new THREE.Vector3(x, 0.85, z),
      active: true,
      respawnTimer: 0
    });
  }

  findNearestPickup(playerPos, maxDist = 2.4) {
    let best = null;
    let bestDist = maxDist;

    for (const item of this.pickups) {
      if (!item.active) continue;
      const dx = item.pos.x - playerPos.x;
      const dz = item.pos.z - playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d <= bestDist) {
        bestDist = d;
        best = item;
      }
    }

    return best;
  }

  collectPickup(pickupId) {
    const item = this.pickups.find((p) => p.id === pickupId);
    if (!item || !item.active) return null;

    item.active = false;
    item.mesh.visible = false;
    item.respawnTimer = 6;
    return item.key;
  }

  spawnTracer(origin, endPoint, color = 0xffbe0b) {
    const points = [
      new THREE.Vector3(origin.x, origin.y, origin.z),
      new THREE.Vector3(endPoint.x, endPoint.y, endPoint.z)
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({ color });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);

    this.tracers.push({ line, life: 0.14 });
  }

  update(dt, elapsedTime) {
    for (const item of this.pickups) {
      if (item.active) {
        item.mesh.rotation.y += dt * 1.8;
        item.mesh.position.y = 0.85 + Math.sin(elapsedTime * 3 + item.pos.x) * 0.12;
      } else {
        item.respawnTimer -= dt;
        if (item.respawnTimer <= 0) {
          item.active = true;
          item.mesh.visible = true;
        }
      }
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
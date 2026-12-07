import * as THREE from "three";

export const CHARACTER_CONFIGS = {
  pomni: {
    name: "Pomni",
    primary: 0xe63946,
    secondary: 0x2563eb,
    accent: 0xffd166
  },
  jax: {
    name: "Jax",
    primary: 0x9b5de5,
    secondary: 0xffd166,
    accent: 0x4cc9f0
  },
  ragatha: {
    name: "Ragatha",
    primary: 0xf15bb5,
    secondary: 0x3a86ff,
    accent: 0xe63946
  },
  gangle: {
    name: "Gangle",
    primary: 0xff4d6d,
    secondary: 0xffffff,
    accent: 0xffbe0b
  },
  kinger: {
    name: "Kinger",
    primary: 0xffd166,
    secondary: 0x5c4d7d,
    accent: 0xffffff
  },
  zooble: {
    name: "Zooble",
    primary: 0x00bbf9,
    secondary: 0xff006e,
    accent: 0x06d6a0
  }
};

function createNameSprite(text, team = null) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");

  let bg = "rgba(18, 8, 42, 0.78)";
  if (team === "A") bg = "rgba(230, 57, 70, 0.88)";
  if (team === "B") bg = "rgba(37, 99, 235, 0.88)";

  ctx.fillStyle = bg;
  ctx.fillRect(10, 10, 236, 44);

  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 236, 44);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text.slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.6, 0.4, 1);
  return sprite;
}

export function buildCharacterMesh(charKey, playerName, team = null) {
  const cfg = CHARACTER_CONFIGS[charKey] || CHARACTER_CONFIGS.pomni;
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: cfg.primary, roughness: 0.5 });
  const limbMat = new THREE.MeshStandardMaterial({ color: cfg.secondary, roughness: 0.6 });
  const accentMat = new THREE.MeshStandardMaterial({ color: cfg.accent, roughness: 0.4 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.75, 0.36), bodyMat);
  torso.position.y = 0.95;
  torso.castShadow = true;
  root.add(torso);

  // Cabeza (con rasgos distintivos simples por personaje)
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), accentMat);
  head.position.y = 1.62;
  head.castShadow = true;
  root.add(head);

  if (charKey === "pomni") {
    const hat = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.28, 12),
      new THREE.MeshStandardMaterial({ color: cfg.primary })
    );
    hat.position.set(0, 1.98, 0);
    root.add(hat);
  } else if (charKey === "jax") {
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.55, 0.11), bodyMat);
    earL.position.set(-0.16, 2.1, 0);
    const earR = earL.clone();
    earR.position.x = 0.16;
    root.add(earL, earR);
  } else if (charKey === "kinger") {
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), accentMat);
    crown.position.set(0, 2.0, 0);
    root.add(crown);
  }

  // Ojos simples
  const eyeGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.12, 1.65, 0.29);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.12;
  root.add(eyeL, eyeR);

  // Piernas
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.58, 0.24), limbMat);
  leftLeg.position.set(-0.17, 0.29, 0);
  leftLeg.castShadow = true;

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.58, 0.24), limbMat);
  rightLeg.position.set(0.17, 0.29, 0);
  rightLeg.castShadow = true;
  root.add(leftLeg, rightLeg);

  // Brazos + punto de arma
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.18), limbMat);
  leftArm.position.set(-0.42, 0.98, 0.08);
  leftArm.rotation.x = -0.35;

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.18), limbMat);
  rightArm.position.set(0.42, 0.98, 0.16);
  rightArm.rotation.x = -0.65;

  const weaponHolder = new THREE.Group();
  weaponHolder.position.set(0, -0.25, 0.18);
  rightArm.add(weaponHolder);

  root.add(leftArm, rightArm);

  // Etiqueta de nombre
  const label = createNameSprite(playerName, team);
  label.position.set(0, 2.38, 0);
  root.add(label);

  return {
    root,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weaponHolder,
    label
  };
}

export class AvatarManager {
  constructor(scene) {
    this.scene = scene;
    this.remoteAvatars = new Map(); // playerId -> { data, rig, walkPhase }
    this.caineGroup = null;
    this._buildCaine();
  }

  _buildCaine() {
    const group = new THREE.Group();

    // Cabeza de dentadura blanca con ojos flotantes
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.65, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
    );
    head.position.y = 2.1;

    // Sombrero de copa rojo
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.08, 20),
      new THREE.MeshStandardMaterial({ color: 0xd90429 })
    );
    brim.position.y = 2.45;

    const topHat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.42, 0.55, 20),
      new THREE.MeshStandardMaterial({ color: 0xd90429 })
    );
    topHat.position.y = 2.75;

    // Traje rojo de maestro de ceremonias
    const suit = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 1.1, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xe63946 })
    );
    suit.position.y = 1.2;

    // Ojos asimétricos
    const eyeL = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x00bbf9 })
    );
    eyeL.position.set(-0.16, 2.15, 0.34);

    const eyeR = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x06d6a0 })
    );
    eyeR.position.set(0.18, 2.18, 0.34);

    group.add(head, brim, topHat, suit, eyeL, eyeR);
    group.visible = false;
    group.position.set(0, 0.5, -6);

    this.scene.add(group);
    this.caineGroup = group;
  }

  setCaineVisible(visible, pos = { x: 0, y: 0.5, z: -6 }) {
    if (!this.caineGroup) return;
    this.caineGroup.visible = Boolean(visible);
    if (visible) {
      this.caineGroup.position.set(pos.x, pos.y, pos.z);
    }
  }

  syncRemotePlayers(playersObj, localPlayerId) {
    const activeIds = new Set();

    for (const [id, pData] of Object.entries(playersObj || {})) {
      if (id === localPlayerId) continue;
      if (!pData || pData.online === false) continue;

      activeIds.add(id);

      let entry = this.remoteAvatars.get(id);
      if (!entry) {
        const rig = buildCharacterMesh(pData.character, pData.name, pData.team);
        this.scene.add(rig.root);
        entry = {
          rig,
          targetPos: new THREE.Vector3(pData.pos?.x ?? 0, (pData.pos?.y ?? 1.7) - 1.7, pData.pos?.z ?? 12),
          targetYaw: pData.rot?.yaw ?? 0,
          sitting: Boolean(pData.sitting),
          charKey: pData.character,
          name: pData.name,
          team: pData.team
        };
        this.remoteAvatars.set(id, entry);
      } else if (entry.charKey !== pData.character || entry.team !== pData.team || entry.name !== pData.name) {
        this.scene.remove(entry.rig.root);
        const rig = buildCharacterMesh(pData.character, pData.name, pData.team);
        this.scene.add(rig.root);
        entry.rig = rig;
        entry.charKey = pData.character;
        entry.team = pData.team;
        entry.name = pData.name;
      }

      entry.targetPos.set(
        pData.pos?.x ?? 0,
        (pData.pos?.y ?? 1.7) - 1.7,
        pData.pos?.z ?? 12
      );
      entry.targetYaw = pData.rot?.yaw ?? 0;
      entry.sitting = Boolean(pData.sitting);
    }

    for (const [id, entry] of this.remoteAvatars.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.rig.root);
        this.remoteAvatars.delete(id);
      }
    }
  }

  update(dt, elapsedTime) {
    if (this.caineGroup && this.caineGroup.visible) {
      this.caineGroup.position.y = 0.5 + Math.sin(elapsedTime * 3.5) * 0.25;
      this.caineGroup.rotation.y += dt * 1.1;
    }

    for (const entry of this.remoteAvatars.values()) {
      const prevPos = entry.rig.root.position.clone();
      entry.rig.root.position.lerp(entry.targetPos, Math.min(1, dt * 14));
      entry.rig.root.rotation.y = entry.targetYaw;

      const movedDist = entry.rig.root.position.distanceTo(prevPos);
      if (entry.sitting) {
        entry.rig.root.position.y -= 0.35;
        entry.rig.leftLeg.rotation.x = -Math.PI / 2;
        entry.rig.rightLeg.rotation.x = -Math.PI / 2;
      } else if (movedDist > 0.003) {
        const swing = Math.sin(elapsedTime * 12) * 0.65;
        entry.rig.leftLeg.rotation.x = swing;
        entry.rig.rightLeg.rotation.x = -swing;
      } else {
        entry.rig.leftLeg.rotation.x = 0;
        entry.rig.rightLeg.rotation.x = 0;
      }
    }
  }
}
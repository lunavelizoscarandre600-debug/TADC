import * as THREE from "three";

export const CHARACTER_CONFIGS = {
  pomni: {
    label: "Pomni",
    primary: 0xd90429,
    secondary: 0x1d4ed8,
    accent: 0xffd166
  },
  jax: {
    label: "Jax",
    primary: 0x8338ec,
    secondary: 0xffbe0b,
    accent: 0xff006e
  },
  ragatha: {
    label: "Ragatha",
    primary: 0xff4d8d,
    secondary: 0x00bbf9,
    accent: 0xd90429
  },
  gangle: {
    label: "Gangle",
    primary: 0xff2a55,
    secondary: 0xffffff,
    accent: 0xffbe0b
  },
  kinger: {
    label: "Kinger",
    primary: 0x7209b7,
    secondary: 0xffd166,
    accent: 0xffffff
  },
  zooble: {
    label: "Zooble",
    primary: 0x00bbf9,
    secondary: 0xf15bb5,
    accent: 0xfee440
  }
};

function createNameTagSprite(text, team = null) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 80;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "rgba(18, 8, 38, 0.78)";
  ctx.beginPath();
  ctx.roundRect(10, 14, 300, 52, 20);
  ctx.fill();

  if (team === "A") {
    ctx.strokeStyle = "#ff4d6d";
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (team === "B") {
    ctx.strokeStyle = "#4cc9f0";
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 160, 41);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 0.6, 1);
  return sprite;
}

export class AvatarManager {
  constructor(scene) {
    this.scene = scene;
    this.remoteAvatars = new Map();
    this.caineGroup = this._createCaine();
    this.caineGroup.visible = false;
    this.scene.add(this.caineGroup);
  }

  _buildCharacterMesh(characterKey, playerName, team) {
    const cfg = CHARACTER_CONFIGS[characterKey] || CHARACTER_CONFIGS.pomni;
    const root = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: cfg.primary,
      roughness: 0.45
    });
    const limbMat = new THREE.MeshStandardMaterial({
      color: cfg.secondary,
      roughness: 0.5
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff1e6,
      roughness: 0.4
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: cfg.accent,
      roughness: 0.35
    });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.55, 8, 14), bodyMat);
    torso.position.y = 0.95;
    torso.castShadow = true;
    root.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), headMat);
    head.position.y = 1.68;
    head.castShadow = true;
    root.add(head);

    if (characterKey === "jax") {
      const earGeo = new THREE.CapsuleGeometry(0.06, 0.42, 6, 10);
      const earL = new THREE.Mesh(earGeo, bodyMat);
      earL.position.set(-0.11, 2.15, 0);
      const earR = new THREE.Mesh(earGeo, bodyMat);
      earR.position.set(0.11, 2.15, 0);
      root.add(earL, earR);
    } else if (characterKey === "pomni") {
      const hatConeL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 10), bodyMat);
      hatConeL.position.set(-0.22, 1.95, 0);
      hatConeL.rotation.z = 0.55;
      const hatConeR = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 10), limbMat);
      hatConeR.position.set(0.22, 1.95, 0);
      hatConeR.rotation.z = -0.55;
      root.add(hatConeL, hatConeR);
    } else if (characterKey === "kinger") {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.18, 8), accentMat);
      crown.position.y = 2.02;
      root.add(crown);
    } else if (characterKey === "zooble") {
      const ant = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.1, 0.1), accentMat);
      ant.position.set(0.12, 1.98, 0);
      ant.rotation.z = 0.4;
      root.add(ant);
    }

    const armGeo = new THREE.CapsuleGeometry(0.08, 0.45, 6, 10);
    const leftArm = new THREE.Mesh(armGeo, limbMat);
    leftArm.position.set(-0.44, 0.98, 0);
    leftArm.rotation.z = 0.18;

    const rightArm = new THREE.Mesh(armGeo, limbMat);
    rightArm.position.set(0.44, 0.98, 0);
    rightArm.rotation.z = -0.18;

    const legGeo = new THREE.CapsuleGeometry(0.09, 0.45, 6, 10);
    const leftLeg = new THREE.Mesh(legGeo, limbMat);
    leftLeg.position.set(-0.15, 0.36, 0);

    const rightLeg = new THREE.Mesh(legGeo, limbMat);
    rightLeg.position.set(0.15, 0.36, 0);

    root.add(leftArm, rightArm, leftLeg, rightLeg);

    const label = createNameTagSprite(`${playerName} (${cfg.label})`, team);
    label.position.set(0, 2.55, 0);
    root.add(label);

    return {
      root,
      label,
      leftLeg,
      rightLeg,
      torso,
      head,
      team,
      name: playerName,
      character: characterKey
    };
  }

  _createCaine() {
    const group = new THREE.Group();

    const suitMat = new THREE.MeshStandardMaterial({ color: 0xd90429, roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.35 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.1, 14), suitMat);
    body.position.y = 1.1;
    group.add(body);

    const jawUpper = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.09, 10, 20, Math.PI),
      suitMat
    );
    jawUpper.position.set(0, 1.98, 0);
    group.add(jawUpper);

    const jawLower = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.09, 10, 20, Math.PI),
      suitMat
    );
    jawLower.rotation.z = Math.PI;
    jawLower.position.set(0, 1.92, 0);
    group.add(jawLower);

    const eyeGeo = new THREE.SphereGeometry(0.11, 14, 14);
    const eyeL = new THREE.Mesh(eyeGeo, whiteMat);
    eyeL.position.set(-0.11, 1.98, 0.05);
    const eyeR = new THREE.Mesh(eyeGeo, whiteMat);
    eyeR.position.set(0.11, 1.98, 0.05);
    group.add(eyeL, eyeR);

    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 16), hatMat);
    hatBrim.position.y = 2.34;
    const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.36, 16), hatMat);
    hatTop.position.y = 2.53;
    group.add(hatBrim, hatTop);

    const tag = createNameTagSprite("🎩 CAINE", null);
    tag.position.set(0, 3.05, 0);
    group.add(tag);

    group.position.set(0, 0.4, -6);
    return group;
  }

  setCaineVisible(visible, position = null) {
    this.caineGroup.visible = Boolean(visible);
    if (position) {
      this.caineGroup.position.set(position.x, position.y ?? 0.4, position.z);
    }
  }

  syncPlayers(playersMap, localPlayerId) {
    const activeIds = new Set();

    for (const [id, data] of Object.entries(playersMap || {})) {
      if (id === localPlayerId) continue;
      if (!data || data.online === false) continue;

      activeIds.add(id);
      let entry = this.remoteAvatars.get(id);

      if (!entry || entry.character !== data.character || entry.team !== data.team) {
        if (entry) {
          this.scene.remove(entry.root);
        }
        entry = this._buildCharacterMesh(
          data.character || "pomni",
          data.name || "Jugador",
          data.team || null
        );
        this.scene.add(entry.root);
        this.remoteAvatars.set(id, entry);
      }

      const targetX = data.pos?.x ?? 0;
      const targetY = data.pos?.y ?? 0;
      const targetZ = data.pos?.z ?? 0;

      entry.targetPos = new THREE.Vector3(targetX, targetY, targetZ);
      entry.targetYaw = data.yaw ?? 0;
      entry.isSitting = Boolean(data.isSitting);
    }

    for (const [id, entry] of this.remoteAvatars.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.root);
        this.remoteAvatars.delete(id);
      }
    }
  }

  update(dt, elapsedTime) {
    if (this.caineGroup.visible) {
      this.caineGroup.position.y = 0.55 + Math.sin(elapsedTime * 3.2) * 0.22;
      this.caineGroup.rotation.y += dt * 0.8;
    }

    for (const entry of this.remoteAvatars.values()) {
      if (entry.targetPos) {
        const dist = entry.root.position.distanceTo(entry.targetPos);
        entry.root.position.lerp(entry.targetPos, Math.min(1, dt * 12));

        if (entry.isSitting) {
          entry.root.position.y = 0.28;
          entry.leftLeg.rotation.x = -Math.PI / 2.2;
          entry.rightLeg.rotation.x = -Math.PI / 2.2;
        } else if (dist > 0.03) {
          const swing = Math.sin(elapsedTime * 11) * 0.45;
          entry.leftLeg.rotation.x = swing;
          entry.rightLeg.rotation.x = -swing;
        } else {
          entry.leftLeg.rotation.x = 0;
          entry.rightLeg.rotation.x = 0;
        }
      }

      if (typeof entry.targetYaw === "number") {
        entry.root.rotation.y = entry.targetYaw;
      }
    }
  }
}
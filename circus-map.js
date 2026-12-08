import * as THREE from "three";
import { CircusDecorations } from "./decorations.js";
import { ToyCubes } from "./toy-cubes.js";

function createCheckerTexture(repeatX = 24, repeatY = 24) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  const half = 64;
  ctx.fillStyle = "#f8f9fa";
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = "#14141c";
  ctx.fillRect(0, 0, half, half);
  ctx.fillRect(half, half, half, half);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTentWallStripeTexture(repeatX = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#d61a32";
  ctx.fillRect(0, 0, 128, 256);

  ctx.fillStyle = "#f2b21c";
  ctx.fillRect(128, 0, 128, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createConeRadialTexture(stripes = 24) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  const stripeW = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#d61a32" : "#f2b21c";
    ctx.fillRect(i * stripeW, 0, stripeW + 0.5, canvas.height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStageCurtainTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  const folds = 12;
  const foldW = 256 / folds;
  for (let i = 0; i < folds; i++) {
    const x = i * foldW;
    const grad = ctx.createLinearGradient(x, 0, x + foldW, 0);
    grad.addColorStop(0, "#590410");
    grad.addColorStop(0.5, "#c9142b");
    grad.addColorStop(1, "#4a030d");
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, foldW, 256);
  }

  ctx.fillStyle = "#f4b41a";
  ctx.fillRect(0, 168, 256, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CircusMap {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.colliders = [];
    this.animatedProps = [];

    this.loserCornerCenter = new THREE.Vector3(80, 0, 0);
    this.loserCornerSeatPos = new THREE.Vector3(80, 0.55, -3.6);

    this._buildMainTent();
    this._buildStageAndDecor();
    this._buildLoserCorner();

    this.decorations = new CircusDecorations(this.scene, this.group);
    this.toyCubes = new ToyCubes(this.scene, this.group);
  }

  _addColliderBox(minX, maxX, minZ, maxZ) {
    this.colliders.push({ minX, maxX, minZ, maxZ });
  }

  _buildMainTent() {
    const floorSize = 68;
    const floorGeo = new THREE.PlaneGeometry(floorSize, floorSize);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: createCheckerTexture(22, 22),
      roughness: 0.45,
      metalness: 0.08
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.group.add(floor);

    const wallHeight = 23.0;
    const ceilingRadius = 34.2;
    const ceilingHeight = 6.5;

    const ceilingGeo = new THREE.CylinderGeometry(
      0.08,
      ceilingRadius,
      ceilingHeight,
      48,
      1,
      true
    );
    const ceilingMat = new THREE.MeshBasicMaterial({
      map: createConeRadialTexture(24),
      side: THREE.BackSide
    });
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.position.set(0, wallHeight + ceilingHeight / 2, 0);
    this.group.add(ceiling);

    const wallTex = createTentWallStripeTexture(1);
    const wallMat = new THREE.MeshBasicMaterial({
      map: wallTex,
      side: THREE.DoubleSide
    });

    const segments = 24;
    const radius = 33.5;
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const nextAngle = ((i + 1) / segments) * Math.PI * 2;
      const midAngle = (angle + nextAngle) / 2;

      const segWidth = 2 * radius * Math.sin(Math.PI / segments) + 0.35;
      const wallGeo = new THREE.BoxGeometry(segWidth, wallHeight, 1.1);
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(
        Math.cos(midAngle) * radius,
        wallHeight / 2,
        Math.sin(midAngle) * radius
      );
      wall.rotation.y = -midAngle + Math.PI / 2;
      wall.receiveShadow = true;
      this.group.add(wall);
    }

    const blockColors = [
      0xe63946, 0xffbe0b, 0x06d6a0, 0x118ab2, 0x9b5de5, 0xff4d8d
    ];
    const trimCount = 36;
    for (let i = 0; i < trimCount; i++) {
      const a = (i / trimCount) * Math.PI * 2;
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.9, 1.3),
        new THREE.MeshStandardMaterial({
          color: blockColors[i % blockColors.length],
          roughness: 0.5
        })
      );
      block.position.set(
        Math.cos(a) * (radius - 0.1),
        wallHeight + 0.15,
        Math.sin(a) * (radius - 0.1)
      );
      block.rotation.y = -a + Math.PI / 2;
      this.group.add(block);
    }

    const cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0x7cc6fe,
      roughness: 0.55
    });
    const puffOffsets = [
      [0, 0, 0, 1.25],
      [-0.9, -0.15, 0.1, 0.85],
      [0.95, -0.1, -0.1, 0.9],
      [0.2, 0.55, 0.15, 0.8],
      [-0.4, 0.4, -0.1, 0.7]
    ];
    for (const [px, py, pz, r] of puffOffsets) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), cloudMat);
      puff.position.set(px, py, pz);
      cloudGroup.add(puff);
    }
    cloudGroup.position.set(0, 14.5, -11);
    this.group.add(cloudGroup);
    this.animatedProps.push(cloudGroup);
  }

  _buildStageAndDecor() {
    const stageGroup = new THREE.Group();
    stageGroup.position.set(0, 0, -18.5);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.7 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x6f4518, roughness: 0.72 });
    const trimBrownMat = new THREE.MeshStandardMaterial({ color: 0x7f4f24, roughness: 0.65 });
    const curtainMat = new THREE.MeshStandardMaterial({
      map: createStageCurtainTexture(),
      roughness: 0.75
    });
    const backCurtainMat = new THREE.MeshStandardMaterial({
      color: 0x7a0818,
      roughness: 0.8
    });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c5, roughness: 0.6 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.35 });

    const platform = new THREE.Mesh(new THREE.BoxGeometry(16.8, 1.4, 9.5), woodMat);
    platform.position.set(0, 0.7, -1.75);
    platform.castShadow = true;
    platform.receiveShadow = true;
    stageGroup.add(platform);

    for (let pz = -5.5; pz <= 2.2; pz += 1.55) {
      const plankTrim = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.04, 0.14), darkWoodMat);
      plankTrim.position.set(0, 1.41, pz);
      plankTrim.receiveShadow = true;
      stageGroup.add(plankTrim);
    }

    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.25, 0.4), darkWoodMat);
    frontLip.position.set(0, 1.32, 3.05);
    frontLip.castShadow = true;
    stageGroup.add(frontLip);

    for (let lx = -6.5; lx <= 6.5; lx += 2.6) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.45), goldMat);
      lamp.position.set(lx, 1.52, 2.75);
      stageGroup.add(lamp);
    }

    for (let s = 0; s < 2; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, 0.9), woodMat);
      step.position.set(-4.5, 0.225 + s * 0.45, 3.45 - s * 0.45);
      step.castShadow = true;
      step.receiveShadow = true;
      stageGroup.add(step);
    }

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16.6, 8.6, 0.9), darkWoodMat);
    backWall.position.set(0, 4.3, -6.3);
    backWall.receiveShadow = true;
    stageGroup.add(backWall);

    const backCurtain = new THREE.Mesh(new THREE.BoxGeometry(15.2, 6.8, 0.55), backCurtainMat);
    backCurtain.position.set(0, 4.8, -5.75);
    stageGroup.add(backCurtain);

    for (const side of [-1, 1]) {
      const sideCurtainFront = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.6, 2.2), curtainMat);
      sideCurtainFront.position.set(side * 6.4, 4.7, -0.3);
      sideCurtainFront.castShadow = true;

      const sideCurtainMid = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.6, 2.2), curtainMat);
      sideCurtainMid.position.set(side * 6.2, 4.7, -2.5);
      sideCurtainMid.castShadow = true;

      const sideCurtainBack = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.6, 2.2), curtainMat);
      sideCurtainBack.position.set(side * 6.0, 4.7, -4.6);
      sideCurtainBack.castShadow = true;

      stageGroup.add(sideCurtainFront, sideCurtainMid, sideCurtainBack);
    }

    const foldCount = 14;
    const totalCurtainW = 11.4;
    const foldW = totalCurtainW / foldCount;
    for (let i = 0; i < foldCount; i++) {
      const x = -totalCurtainW / 2 + foldW * (i + 0.5);
      const zDepth = 0.6 + Math.sin(i * 0.9) * 0.18;
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(foldW * 0.96, 6.2, zDepth),
        curtainMat
      );
      slat.position.set(x, 4.55, -1.6);
      slat.castShadow = true;
      stageGroup.add(slat);
    }

    const valance = new THREE.Mesh(new THREE.BoxGeometry(15.8, 1.4, 1.7), curtainMat);
    valance.position.set(0, 7.05, -1.35);
    valance.castShadow = true;
    const valanceGold = new THREE.Mesh(new THREE.BoxGeometry(15.9, 0.16, 1.76), goldMat);
    valanceGold.position.set(0, 6.35, -1.35);
    stageGroup.add(valance, valanceGold);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(16.4, 1.0, 5.6), trimBrownMat);
    topBar.position.set(0, 8.2, -3.2);
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(1.05, 7.2, 1.6), trimBrownMat);
    leftPost.position.set(-7.65, 4.6, -1.25);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(1.05, 7.2, 1.6), trimBrownMat);
    rightPost.position.set(7.65, 4.6, -1.25);
    topBar.castShadow = leftPost.castShadow = rightPost.castShadow = true;
    stageGroup.add(topBar, leftPost, rightPost);

    for (const px of [-9.8, 9.8]) {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.45, 2.0), pillarMat);
      plinth.position.set(px, 0.225, 0.6);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.55, 1.65), pillarMat);
      base.position.set(px, 0.725, 0.6);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.18, 7.2, 1.18), pillarMat);
      shaft.position.set(px, 4.6, 0.6);
      const capLower = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.4, 1.65), pillarMat);
      capLower.position.set(px, 8.4, 0.6);
      const capUpper = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.45, 2.05), pillarMat);
      capUpper.position.set(px, 8.82, 0.6);

      plinth.castShadow = base.castShadow = shaft.castShadow = capLower.castShadow = capUpper.castShadow = true;
      stageGroup.add(plinth, base, shaft, capLower, capUpper);
    }

    this.group.add(stageGroup);

    this._addColliderBox(-8.6, 8.6, -26.0, -25.0);
    this._addColliderBox(-8.6, -7.8, -25.0, -15.5);
    this._addColliderBox(7.8, 8.6, -25.0, -15.5);
    this._addColliderBox(-10.9, -8.8, -18.4, -17.4);
    this._addColliderBox(8.8, 10.9, -18.4, -17.4);

    const coverBlocks = [
      { x: -6.5, z: 2.5, w: 2.2, h: 1.6, d: 2.2, color: 0xe63946 },
      { x: 6.5, z: 2.5, w: 2.2, h: 1.6, d: 2.2, color: 0x06d6a0 },
      { x: -5.5, z: -8.5, w: 2.4, h: 1.8, d: 2.0, color: 0xffbe0b },
      { x: 5.5, z: -8.5, w: 2.4, h: 1.8, d: 2.0, color: 0x8338ec }
    ];

    for (const b of coverBlocks) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, b.d),
        new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.5 })
      );
      mesh.position.set(b.x, b.h / 2, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);

      this._addColliderBox(
        b.x - b.w / 2,
        b.x + b.w / 2,
        b.z - b.d / 2,
        b.z + b.d / 2
      );
    }
  }

  _buildLoserCorner() {
    const cx = this.loserCornerCenter.x;
    const cz = this.loserCornerCenter.z;
    const size = 14;

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(size, 0.4, size),
      new THREE.MeshStandardMaterial({ color: 0x3d345b, roughness: 0.8 })
    );
    floor.position.set(cx, -0.2, cz);
    floor.receiveShadow = true;
    this.group.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x5c4d7d, roughness: 0.7 });
    const wallHeight = 5;
    const thickness = 0.6;

    const walls = [
      { x: cx, z: cz - size / 2, w: size, d: thickness },
      { x: cx, z: cz + size / 2, w: size, d: thickness },
      { x: cx - size / 2, z: cz, w: thickness, d: size },
      { x: cx + size / 2, z: cz, w: thickness, d: size }
    ];

    for (const w of walls) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w.w, wallHeight, w.d),
        wallMat
      );
      mesh.position.set(w.x, wallHeight / 2, w.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    const benchMat = new THREE.MeshStandardMaterial({ color: 0xef476f, roughness: 0.5 });
    const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(8, 0.35, 1.2), benchMat);
    benchSeat.position.set(cx, 0.75, cz - 4.4);
    benchSeat.castShadow = true;
    this.group.add(benchSeat);

    const benchBack = new THREE.Mesh(new THREE.BoxGeometry(8, 1.1, 0.25), benchMat);
    benchBack.position.set(cx, 1.3, cz - 4.9);
    benchBack.castShadow = true;
    this.group.add(benchBack);

    const legGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.75, 10);
    for (const lx of [-3.5, 3.5]) {
      for (const lz of [-3.95, -4.85]) {
        const leg = new THREE.Mesh(legGeo, benchMat);
        leg.position.set(cx + lx, 0.375, cz + lz);
        this.group.add(leg);
      }
    }
  }

  getFloorHeight(x, z, inLoserCorner = false) {
    if (inLoserCorner) {
      return 0;
    }

    if (x >= -6.3 && x <= -2.7 && z >= -15.55 && z <= -14.6) {
      const t = (z - -14.6) / (-15.55 - -14.6);
      return Math.max(0, Math.min(1.4, t * 1.4));
    }

    if (x >= -8.4 && x <= 8.4 && z >= -25.0 && z <= -15.5) {
      return 1.4;
    }

    return 0;
  }

  resolveMovement(currentPos, nextPos, radius = 0.55, inLoserCorner = false) {
    const resolved = { x: nextPos.x, y: nextPos.y, z: nextPos.z };

    if (inLoserCorner) {
      const cx = this.loserCornerCenter.x;
      const cz = this.loserCornerCenter.z;
      const half = 7 - radius - 0.35;
      resolved.x = Math.max(cx - half, Math.min(cx + half, resolved.x));
      resolved.z = Math.max(cz - half, Math.min(cz + half, resolved.z));
      return resolved;
    }

    const maxBound = 32.2 - radius;
    resolved.x = Math.max(-maxBound, Math.min(maxBound, resolved.x));
    resolved.z = Math.max(-maxBound, Math.min(maxBound, resolved.z));

    for (const box of this.colliders) {
      const closestX = Math.max(box.minX, Math.min(resolved.x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(resolved.z, box.maxZ));
      const dx = resolved.x - closestX;
      const dz = resolved.z - closestZ;
      const dSq = dx * dx + dz * dz;

      if (dSq < radius * radius) {
        const d = Math.sqrt(dSq);
        if (d > 0.0001) {
          const overlap = radius - d;
          resolved.x += (dx / d) * overlap;
          resolved.z += (dz / d) * overlap;
        } else {
          resolved.z += radius;
        }
      }
    }

    return resolved;
  }

  update(dt) {
    for (const prop of this.animatedProps) {
      prop.position.x = Math.sin(performance.now() * 0.0006) * 1.4;
      prop.position.y = 14.5 + Math.cos(performance.now() * 0.0015) * 0.2;
    }

    this.decorations?.update(dt, performance.now() * 0.001);
  }
}
import * as THREE from "three";

function createStripeTexture(colorA = "#e63946", colorB = "#ffb703", stripes = 8, repeatX = 2, repeatY = 3) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  const bandH = canvas.height / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, i * bandH, canvas.width, bandH + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCanopyConeTexture(slices = 20) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  const w = canvas.width / slices;
  for (let i = 0; i < slices; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#d61a32" : "#fff9ec";
    ctx.fillRect(i * w, 0, w + 1, canvas.height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRainbowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  const colors = ["#ff2a55", "#ff9f1c", "#ffbe0b", "#06d6a0", "#00bbf9", "#8338ec"];
  const w = canvas.width / colors.length;
  colors.forEach((c, idx) => {
    ctx.fillStyle = c;
    ctx.fillRect(idx * w, 0, w + 1, canvas.height);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDieTexture(pips) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#f8f9fa";
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = "#d0d5dd";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 122, 122);

  ctx.fillStyle = "#14141c";
  const coords = {
    1: [[64, 64]],
    2: [[34, 34], [94, 94]],
    3: [[32, 32], [64, 64], [96, 96]],
    4: [[34, 34], [94, 34], [34, 94], [94, 94]],
    5: [[34, 34], [94, 34], [64, 64], [34, 94], [94, 94]],
    6: [[34, 30], [94, 30], [34, 64], [94, 64], [34, 98], [94, 98]]
  };

  for (const [px, py] of coords[pips] || coords[1]) {
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPillowTexture(baseHex) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(64, 64, 15, 64, 64, 85);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.35)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0.18)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 118, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CircusDecorations {
  constructor(scene, parentGroup = null) {
    this.scene = scene;
    this.group = new THREE.Group();
    if (parentGroup) {
      parentGroup.add(this.group);
    } else {
      this.scene.add(this.group);
    }

    this.rotatingProps = [];
    this.floatingProps = [];

    this._buildSingleSpiralTowerFarFromStage();
    this._buildPillowFort();
    this._buildOverheadPipingNetwork();
    this._buildRainbowWallsAndRails();
    this._buildColorfulBlockClusters();
    this._buildGiantTotemAndRings();
    this._buildDicePlantsAndBubbles();
    this._buildArchedCurvedPortals();
  }

  _mat(color, roughness = 0.48, metalness = 0.05) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness });
  }

  // Posición fija acordada: lejos del escenario (x: 16.5, z: 16.5)
  _buildSingleSpiralTowerFarFromStage() {
    const cfg = { x: 16.5, z: 16.5, scale: 1.0 };

    const canopyTex = createCanopyConeTexture(20);
    const canopyMat = new THREE.MeshStandardMaterial({
      map: canopyTex,
      roughness: 0.5
    });

    const tower = new THREE.Group();
    tower.position.set(cfg.x, 0, cfg.z);
    tower.scale.setScalar(cfg.scale);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.85, 13.8, 18),
      this._mat(0xffbe0b, 0.45)
    );
    pole.position.y = 6.9;
    pole.castShadow = true;
    tower.add(pole);

    const stepMat = this._mat(0xd9162f, 0.5);
    const railMat = this._mat(0xffbe0b, 0.4);
    const stepCount = 30;

    for (let i = 0; i < stepCount; i++) {
      const t = i / stepCount;
      const angle = t * Math.PI * 5.5;
      const y = 0.5 + t * 12.6;
      const radius = 1.75;

      const step = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 0.2, 0.68),
        stepMat
      );
      step.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      step.rotation.y = -angle + Math.PI / 2;
      step.castShadow = true;
      step.receiveShadow = true;
      tower.add(step);

      if (i % 3 === 0) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8),
          railMat
        );
        post.position.set(
          Math.cos(angle) * (radius + 0.72),
          y + 0.42,
          Math.sin(angle) * (radius + 0.72)
        );
        tower.add(post);
      }
    }

    const railPoints = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const angle = t * Math.PI * 5.5;
      const y = 1.25 + t * 12.4;
      railPoints.push(
        new THREE.Vector3(Math.cos(angle) * 2.45, y, Math.sin(angle) * 2.45)
      );
    }
    const handRail = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPoints), 64, 0.11, 8, false),
      railMat
    );
    tower.add(handRail);

    const topPlatform = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.0, 0.55, 24),
      this._mat(0xffbe0b, 0.45)
    );
    topPlatform.position.y = 13.8;
    topPlatform.castShadow = true;
    tower.add(topPlatform);

    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(3.1, 3.1, 2.2, 24, 1, true),
      canopyMat
    );
    drum.material.side = THREE.DoubleSide;
    drum.position.y = 15.1;
    tower.add(drum);

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(3.45, 3.2, 24),
      canopyMat
    );
    cone.position.y = 17.8;
    cone.castShadow = true;
    tower.add(cone);

    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 1.8, 12),
      this._mat(0xd9162f, 0.4)
    );
    spire.position.y = 20.1;
    tower.add(spire);

    this.group.add(tower);
  }

  // Fuerte de almohadas en la misma zona (z: 4.5), pero un poco más al costado (x: -6.5)
  _buildPillowFort() {
    const fort = new THREE.Group();
    fort.position.set(-6.5, 0, 4.5);
    fort.rotation.y = 0.25;

    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.06, 2.4),
      this._mat(0xc92a2a, 0.75)
    );
    mat.position.set(-0.6, 0.03, 2.1);
    mat.receiveShadow = true;
    fort.add(mat);

    const caveInner = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.1, 3.0),
      this._mat(0x18141c, 0.9)
    );
    caveInner.position.set(0, 1.05, -0.35);
    fort.add(caveInner);

    const pillowColors = [
      "#a8e6cf",
      "#ffd3b6",
      "#d8b4fe",
      "#fef08a",
      "#bae6fd",
      "#fbcfe8"
    ];

    const pillowMats = pillowColors.map(
      (hex) =>
        new THREE.MeshStandardMaterial({
          map: createPillowTexture(hex),
          roughness: 0.75,
          metalness: 0.02
        })
    );

    const makePillow = (x, y, z, rx, ry, rz, sx, sy, sz, matIdx) => {
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.34, 1.05),
        pillowMats[matIdx % pillowMats.length]
      );
      p.position.set(x, y, z);
      p.rotation.set(rx, ry, rz);
      p.scale.set(sx, sy, sz);
      p.castShadow = true;
      p.receiveShadow = true;
      fort.add(p);
    };

    makePillow(-1.95, 0.52, 0.85, 0.15, 0.45, 0.95, 1.0, 1.1, 1.0, 0);
    makePillow(-1.65, 0.55, 1.15, 0.2, 0.6, 0.55, 0.95, 1.0, 0.95, 1);
    makePillow(1.85, 0.52, 0.95, -0.15, -0.5, -0.85, 1.05, 1.1, 1.0, 4);
    makePillow(1.45, 0.55, 1.25, 0.1, -0.35, 0.4, 0.95, 1.0, 0.9, 2);

    for (let i = 0; i < 4; i++) {
      const z = -1.3 + i * 0.65;
      makePillow(-2.05, 1.15 + (i % 2) * 0.25, z, 0.25, 0.15, 1.15, 1.0, 1.1, 1.0, i + 1);
      makePillow(2.05, 1.15 + ((i + 1) % 2) * 0.25, z, -0.2, -0.2, -1.1, 1.0, 1.1, 1.0, i + 2);
    }

    for (let j = -1; j <= 1; j++) {
      makePillow(j * 1.15, 1.25, -1.85, 1.25, j * 0.2, 0.1, 1.1, 1.15, 1.0, j + 4);
      makePillow(j * 1.1, 2.05, -1.65, 1.05, -j * 0.25, 0.2, 1.05, 1.1, 1.0, j + 1);
    }

    makePillow(-1.05, 2.42, -0.35, 0.18, 0.3, 0.28, 1.15, 1.1, 1.1, 0);
    makePillow(0.15, 2.52, -0.45, -0.12, -0.2, -0.15, 1.2, 1.15, 1.1, 3);
    makePillow(1.15, 2.4, -0.3, 0.22, 0.4, -0.32, 1.1, 1.05, 1.05, 2);
    makePillow(-0.45, 2.32, 0.55, 0.35, 0.15, 0.22, 1.1, 1.0, 1.0, 1);
    makePillow(0.65, 2.28, 0.6, 0.3, -0.25, -0.2, 1.05, 1.0, 1.0, 5);

    this.group.add(fort);
  }

  _buildOverheadPipingNetwork() {
    const pipeSpecs = [
      {
        color: 0xd9162f,
        radius: 0.55,
        pts: [
          [-24, 9.5, -14],
          [-12, 10.8, -11],
          [0, 11.4, -9],
          [12, 10.2, -12],
          [24, 9.2, -15]
        ]
      },
      {
        color: 0x1d6fe8,
        radius: 0.48,
        pts: [
          [-22, 7.8, 4],
          [-10, 8.6, -2],
          [2, 9.4, -6],
          [14, 8.4, -4],
          [23, 7.5, 5]
        ]
      },
      {
        color: 0x06b87c,
        radius: 0.45,
        pts: [
          [-24, 8.2, 16],
          [-10, 9.6, 14],
          [4, 10.2, 12],
          [18, 9.0, 15],
          [26, 8.0, 10]
        ]
      },
      {
        color: 0xf4b41a,
        radius: 0.5,
        pts: [
          [12, 5.5, -12],
          [15, 8.5, -9],
          [10, 10.8, -5],
          [2, 10.5, -1],
          [-9, 9.2, 3],
          [-16, 8.8, 12]
        ]
      }
    ];

    const jointMat = this._mat(0x2b2d42, 0.35, 0.25);

    for (const p of pipeSpecs) {
      const curve = new THREE.CatmullRomCurve3(
        p.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))
      );
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 56, p.radius, 14, false),
        this._mat(p.color, 0.45)
      );
      tube.castShadow = true;
      this.group.add(tube);

      for (const t of [0.15, 0.38, 0.62, 0.85]) {
        const pos = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t);
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(p.radius * 1.18, p.radius * 1.18, 0.35, 14),
          jointMat
        );
        collar.position.copy(pos);
        collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent.normalize());
        this.group.add(collar);
      }
    }

    const hubCubes = [
      { x: 9.5, y: 9.8, z: -7.5, s: 2.3, c: 0x2ec44d },
      { x: -6.5, y: 8.9, z: -5.5, s: 1.9, c: 0x3a86ff },
      { x: 4.5, y: 11.2, z: -10.5, s: 1.7, c: 0xff2a55 },
      { x: -3.5, y: 9.8, z: 13.0, s: 2.1, c: 0xffbe0b },
      { x: 11.5, y: 9.2, z: 12.5, s: 1.8, c: 0x8338ec }
    ];
    for (const hc of hubCubes) {
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(hc.s, hc.s, hc.s),
        this._mat(hc.c, 0.4)
      );
      cube.position.set(hc.x, hc.y, hc.z);
      cube.rotation.set(0.25, 0.4, -0.15);
      cube.castShadow = true;
      this.group.add(cube);
    }
  }

  _buildRainbowWallsAndRails() {
    const rainbowMat = new THREE.MeshStandardMaterial({
      map: createRainbowTexture(),
      roughness: 0.45
    });

    for (const yBase of [11.5, 15.5]) {
      const pts = [];
      const count = 28;
      for (let i = 0; i <= count; i++) {
        const a = (i / count) * Math.PI * 2;
        const r = 32.2;
        const waveY = yBase + Math.sin(a * 6) * 0.75;
        pts.push(new THREE.Vector3(Math.cos(a) * r, waveY, Math.sin(a) * r));
      }
      const rail = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.52, 10, true),
        rainbowMat
      );
      this.group.add(rail);
    }

    const waveMat = this._mat(0x1d35a8, 0.55);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const tooth = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 1.1, 0.5),
        waveMat
      );
      tooth.position.set(
        Math.cos(a) * 32.5,
        8.6 + Math.sin(i * 1.3) * 0.45,
        Math.sin(a) * 32.5
      );
      tooth.rotation.y = -a + Math.PI / 2;
      this.group.add(tooth);
    }
  }

  _buildColorfulBlockClusters() {
    const blocks = [
      { x: -16.5, y: 1.4, z: -14.0, w: 3.2, h: 2.8, d: 3.2, c: 0xe63946 },
      { x: -16.5, y: 4.1, z: -14.0, w: 2.8, h: 2.6, d: 2.8, c: 0xffbe0b },
      { x: -16.5, y: 6.5, z: -14.0, w: 2.4, h: 2.2, d: 2.4, c: 0x06d6a0 },
      { x: -19.8, y: 1.2, z: -11.5, w: 2.6, h: 2.4, d: 2.6, c: 0x3a86ff },
      { x: -19.8, y: 3.5, z: -11.5, w: 2.2, h: 2.2, d: 2.2, c: 0xff4d8d },
      { x: 17.5, y: 1.5, z: -14.5, w: 3.4, h: 3.0, d: 3.4, c: 0x8338ec },
      { x: 17.5, y: 4.3, z: -14.5, w: 2.9, h: 2.6, d: 2.9, c: 0xff9f1c },
      { x: 20.8, y: 1.3, z: -11.5, w: 2.8, h: 2.6, d: 2.8, c: 0x00bbf9 },
      { x: 20.8, y: 3.7, z: -11.5, w: 2.4, h: 2.2, d: 2.4, c: 0x06d6a0 },

      { x: -18.5, y: 1.5, z: 18.0, w: 3.4, h: 3.0, d: 3.4, c: 0xff2a55 },
      { x: -18.5, y: 4.3, z: 18.0, w: 2.8, h: 2.6, d: 2.8, c: 0x00bbf9 },
      { x: -18.5, y: 6.7, z: 18.0, w: 2.2, h: 2.2, d: 2.2, c: 0xffbe0b },
      { x: 0.0, y: 1.4, z: 22.5, w: 3.6, h: 2.8, d: 3.0, c: 0x8338ec },
      { x: 0.0, y: 4.0, z: 22.5, w: 3.0, h: 2.4, d: 2.6, c: 0x06d6a0 },
      { x: 18.5, y: 1.5, z: 17.5, w: 3.3, h: 3.0, d: 3.3, c: 0xf77f00 },
      { x: 18.5, y: 4.3, z: 17.5, w: 2.7, h: 2.6, d: 2.7, c: 0xff4d8d }
    ];

    for (const b of blocks) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, b.d),
        this._mat(b.c, 0.45)
      );
      mesh.position.set(b.x, b.y, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    const toyCylinders = [
      { x: -13.5, y: 2.0, z: -5.5, r: 1.15, h: 4.0, c: 0x3a86ff },
      { x: -13.5, y: 5.5, z: -5.5, r: 1.0, h: 3.0, c: 0x2ec44d },
      { x: 14.5, y: 1.8, z: -5.0, r: 1.2, h: 3.6, c: 0xff4d8d },
      { x: 14.5, y: 4.6, z: -5.0, r: 1.0, h: 2.4, c: 0xffbe0b },
      { x: -10.5, y: 2.2, z: 15.5, r: 1.25, h: 4.4, c: 0xff9f1c },
      { x: 10.5, y: 2.0, z: 16.0, r: 1.2, h: 4.0, c: 0x00bbf9 }
    ];
    for (const cyl of toyCylinders) {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(cyl.r, cyl.r, cyl.h, 20),
        this._mat(cyl.c, 0.45)
      );
      mesh.position.set(cyl.x, cyl.y, cyl.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  _buildGiantTotemAndRings() {
    const totemCoords = [
      { x: 22.5, z: -4.5, s: 1.0 },
      { x: -22.5, z: 9.5, s: 0.9 }
    ];

    for (const tc of totemCoords) {
      const totem = new THREE.Group();
      totem.position.set(tc.x, 0, tc.z);
      totem.scale.setScalar(tc.s);

      const baseSphere = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 24, 18),
        this._mat(0xf7e16b, 0.5)
      );
      baseSphere.scale.y = 0.78;
      baseSphere.position.y = 2.6;
      baseSphere.castShadow = true;
      totem.add(baseSphere);

      const midSphere = new THREE.Mesh(
        new THREE.SphereGeometry(3.1, 22, 18),
        this._mat(0xd9162f, 0.45)
      );
      midSphere.position.y = 7.2;
      midSphere.castShadow = true;
      totem.add(midSphere);

      const topSphere = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 20, 16),
        this._mat(0x2ec44d, 0.45)
      );
      topSphere.position.y = 11.2;
      topSphere.castShadow = true;
      totem.add(topSphere);

      this.group.add(totem);
    }

    const targetConfigs = [
      { x: 14.5, y: 4.2, z: -18.5, rotY: -0.35 },
      { x: -12.0, y: 4.5, z: 24.5, rotY: 0.3 }
    ];

    const palette = [0x8338ec, 0x3a86ff, 0x06d6a0, 0xffbe0b, 0xff9f1c, 0xff2a55];
    for (const tg of targetConfigs) {
      const targetGroup = new THREE.Group();
      targetGroup.position.set(tg.x, tg.y, tg.z);
      targetGroup.rotation.y = tg.rotY;

      palette.forEach((col, i) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.65 + i * 0.42, 0.22, 10, 28),
          this._mat(col, 0.45)
        );
        targetGroup.add(ring);
      });
      this.group.add(targetGroup);
    }
  }

  _buildDicePlantsAndBubbles() {
    const diceSpots = [
      { x: 12.2, y: 1.0, z: -15.2, s: 2.0, rotY: 0.4, faces: [1, 2, 3, 4, 5, 6] },
      { x: 14.6, y: 0.75, z: -14.6, s: 1.5, rotY: -0.3, faces: [2, 5, 1, 6, 3, 4] },
      { x: 2.5, y: 5.8, z: -18.8, s: 1.4, rotY: 0.6, faces: [4, 1, 6, 3, 2, 5] },
      { x: -7.5, y: 1.0, z: 16.5, s: 2.0, rotY: 0.5, faces: [3, 6, 2, 5, 1, 4] },
      { x: 8.5, y: 0.85, z: 18.0, s: 1.7, rotY: -0.4, faces: [5, 1, 4, 2, 6, 3] }
    ];

    for (const d of diceSpots) {
      const mats = d.faces.map(
        (pips) =>
          new THREE.MeshStandardMaterial({
            map: createDieTexture(pips),
            roughness: 0.45
          })
      );
      const die = new THREE.Mesh(new THREE.BoxGeometry(d.s, d.s, d.s), mats);
      die.position.set(d.x, d.y, d.z);
      die.rotation.set(0.15, d.rotY, -0.1);
      die.castShadow = true;
      this.group.add(die);
      if (d.y > 3) {
        this.floatingProps.push({ mesh: die, baseY: d.y, phase: d.x });
      }
    }

    const plantSpots = [
      [11.0, 0, -16.8],
      [12.8, 0, -16.8],
      [-11.2, 0, -16.8],
      [-6.5, 0, 19.5],
      [6.5, 0, 19.5]
    ];
    for (const [px, py, pz] of plantSpots) {
      const plant = new THREE.Group();
      plant.position.set(px, py, pz);

      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.38, 1.1, 14),
        this._mat(0xc9142b, 0.55)
      );
      pot.position.y = 0.55;
      pot.castShadow = true;
      plant.add(pot);

      const leafMat = this._mat(0x2ec44d, 0.5);
      for (let l = 0; l < 6; l++) {
        const angle = (l / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.25, 6), leafMat);
        leaf.position.set(Math.cos(angle) * 0.35, 1.45, Math.sin(angle) * 0.35);
        leaf.rotation.z = -Math.cos(angle) * 0.65;
        leaf.rotation.x = Math.sin(angle) * 0.65;
        plant.add(leaf);
      }

      this.group.add(plant);
    }

    const bubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8f3ff,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      metalness: 0.1
    });

    const bubbleCoords = [
      [-8.5, 5.2, -7.5, 0.85],
      [-7.4, 4.1, -7.2, 0.48],
      [9.5, 6.4, -5.0, 0.95],
      [10.8, 5.2, -4.6, 0.52],
      [0.0, 7.2, -13.5, 0.7],
      [-5.5, 5.5, 11.5, 0.9],
      [6.0, 6.2, 13.0, 0.8]
    ];

    for (const [bx, by, bz, br] of bubbleCoords) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(br, 18, 14), bubbleMat);
      b.position.set(bx, by, bz);
      this.group.add(b);
      this.floatingProps.push({ mesh: b, baseY: by, phase: bx + bz });
    }
  }

  _buildArchedCurvedPortals() {
    const portals = [
      { x: -18.5, z: -4.5, rotY: Math.PI / 2.6 },
      { x: 12.0, z: 22.5, rotY: -0.25 }
    ];

    for (const p of portals) {
      const portalGroup = new THREE.Group();
      portalGroup.position.set(p.x, 0, p.z);
      portalGroup.rotation.y = p.rotY;

      const archPts = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const angle = Math.PI - t * Math.PI;
        archPts.push(new THREE.Vector3(Math.cos(angle) * 3.4, Math.sin(angle) * 4.6, 0));
      }
      const archTube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 32, 0.85, 14, false),
        this._mat(0xd9162f, 0.5)
      );
      archTube.castShadow = true;
      portalGroup.add(archTube);

      const backingCurtain = new THREE.Mesh(
        new THREE.PlaneGeometry(6.2, 4.4),
        this._mat(0x6e0614, 0.85)
      );
      backingCurtain.position.set(0, 2.2, -0.15);
      portalGroup.add(backingCurtain);

      this.group.add(portalGroup);
    }
  }

  update(dt, elapsedTime = 0) {
    for (const item of this.rotatingProps) {
      item.rotation.y += dt * 0.6;
    }

    for (const fp of this.floatingProps) {
      fp.mesh.position.y = fp.baseY + Math.sin(elapsedTime * 1.8 + fp.phase) * 0.35;
    }
  }
}
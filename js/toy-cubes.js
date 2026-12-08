import * as THREE from "three";

function createSoftToyTexture(baseHex, options = {}) {
  const { ringHole = false, stripes = false } = options;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (stripes) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    for (let y = 0; y < 256; y += 32) {
      ctx.fillRect(0, y, 256, 12);
    }
  }

  const grad = ctx.createRadialGradient(128, 128, 45, 128, 128, 175);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.14)");
  grad.addColorStop(0.75, "rgba(255, 255, 255, 0.02)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0.24)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.26)";
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 244, 244);

  if (ringHole) {
    ctx.beginPath();
    ctx.arc(128, 128, 42, 0, Math.PI * 2);
    ctx.fillStyle = "#2b1912";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(128, 128, 52, 0, Math.PI * 2);
    ctx.strokeStyle = "#f4b41a";
    ctx.lineWidth = 12;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ToyCubes {
  constructor(scene, parentGroup = null) {
    this.scene = scene;
    this.group = new THREE.Group();
    if (parentGroup) {
      parentGroup.add(this.group);
    } else {
      this.scene.add(this.group);
    }

    // Centrado bien adentro de la carpa (lejos del escenario en z = -18.5)
    this.group.position.set(0, 0, 12);

    this._matCache = new Map();
    this.floatingBubbles = [];

    this._buildLeftSphereTotemAndBubbles();
    this._buildCenterTallCubeTower();
    this._buildRightCylindersAndArchBlocks();
    this._buildPlantersAndFloorProps();
  }

  _getMat(hex, ringHole = false, stripes = false) {
    const key = `${hex}_${ringHole ? 1 : 0}_${stripes ? 1 : 0}`;
    if (!this._matCache.has(key)) {
      const css = "#" + hex.toString(16).padStart(6, "0");
      this._matCache.set(
        key,
        new THREE.MeshStandardMaterial({
          map: createSoftToyTexture(css, { ringHole, stripes }),
          roughness: 0.42,
          metalness: 0.04
        })
      );
    }
    return this._matCache.get(key);
  }

  _addCube(x, y, z, w, h, d, hex, rotY = 0, ringHole = false) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      this._getMat(hex, ringHole, false)
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  _addCylinder(x, y, z, rTop, rBot, h, hex, stripes = false) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, h, 24),
      this._getMat(hex, false, stripes)
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  // Izquierda: pila de esferas gigantes + burbujas
  _buildLeftSphereTotemAndBubbles() {
    const totem = new THREE.Group();
    totem.position.set(-12.5, 0, 2.0);

    const creamBase = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 28, 22),
      this._getMat(0xf7e379)
    );
    creamBase.scale.set(1.05, 0.85, 1.05);
    creamBase.position.y = 2.8;
    creamBase.castShadow = true;
    creamBase.receiveShadow = true;
    totem.add(creamBase);

    const redMid = new THREE.Mesh(
      new THREE.SphereGeometry(3.1, 24, 20),
      this._getMat(0xe62e25)
    );
    redMid.position.y = 7.6;
    redMid.castShadow = true;
    totem.add(redMid);

    const greenUpper = new THREE.Mesh(
      new THREE.SphereGeometry(2.0, 22, 18),
      this._getMat(0x52d628)
    );
    greenUpper.position.y = 11.4;
    greenUpper.castShadow = true;
    totem.add(greenUpper);

    const blueTop = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 20, 16),
      this._getMat(0x1d75e8)
    );
    blueTop.position.y = 14.1;
    blueTop.castShadow = true;
    totem.add(blueTop);

    this.group.add(totem);

    const bubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6d6ff,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      metalness: 0.08
    });

    const b1 = new THREE.Mesh(new THREE.SphereGeometry(1.35, 20, 16), bubbleMat);
    b1.position.set(-15.5, 8.2, 3.5);
    this.group.add(b1);
    this.floatingBubbles.push({ mesh: b1, baseY: 8.2, phase: 0.4 });

    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 14), bubbleMat);
    b2.position.set(-14.4, 6.4, 3.8);
    this.group.add(b2);
    this.floatingBubbles.push({ mesh: b2, baseY: 6.4, phase: 1.7 });
  }

  // Centro: torre alta de cubos rojos, amarillos, verdes y azules con cubo de aro central
  _buildCenterTallCubeTower() {
    const s = 2.4;
    const bx = -2.0;
    const bz = 3.0;

    this._addCube(bx - s * 2, s * 0.5, bz, s, s, s, 0x1d75e8);
    this._addCube(bx - s, s * 0.5, bz, s, s, s, 0xe62e25);
    this._addCube(bx, s * 0.5, bz, s, s, s, 0xe62e25);
    this._addCube(bx + s, s * 0.5, bz, s, s, s, 0x1d75e8);

    this._addCube(bx - s * 2, s * 1.5, bz, s, s, s, 0x1d75e8);
    this._addCube(bx - s, s * 1.5, bz, s, s, s, 0xffd01a);
    this._addCube(bx, s * 1.5, bz, s, s, s, 0xe62e25);
    this._addCube(bx + s, s * 1.5, bz, s, s, s, 0xffd01a);

    this._addCube(bx - s * 1.5, s * 2.5, bz, s, s, s, 0x1d75e8);
    this._addCube(bx - s * 0.5, s * 2.5, bz, s, s, s, 0xffd01a);
    this._addCube(bx + s * 0.5, s * 2.5, bz, s, s, s, 0xe62e25, 0, true);

    this._addCube(bx - s * 0.5, s * 3.5, bz, s, s, s, 0xe62e25);
    this._addCube(bx + s * 0.5, s * 3.5, bz, s, s, s, 0x4cd926);
    this._addCube(bx + s * 1.5, s * 3.5, bz, s, s, s, 0x1d75e8);

    this._addCube(bx + s * 0.5, s * 4.5, bz, s, s, s, 0x4cd926);
    this._addCube(bx + s * 1.5, s * 4.5, bz, s, s, s, 0x1d75e8);
  }

  // Derecha: cilindros azules/verdes, torre amarilla, bloque rosa y cilindro rojo acostado
  _buildRightCylindersAndArchBlocks() {
    this._addCylinder(6.5, 2.1, 2.5, 1.3, 1.3, 4.2, 0x1e88e5, true);
    this._addCylinder(6.5, 5.9, 2.5, 1.2, 1.2, 3.4, 0x4cd926, true);

    this._addCube(10.2, 1.1, 2.0, 2.2, 2.2, 2.2, 0xe62e25);
    this._addCube(10.2, 3.1, 2.0, 2.1, 1.9, 2.1, 0x4cd926);
    this._addCube(10.2, 4.9, 2.0, 2.1, 1.7, 2.1, 0xffd01a);
    this._addCube(10.2, 7.2, 2.0, 2.2, 2.9, 2.2, 0xffd01a);

    const ax = 8.8;
    const az = 4.2;
    this._addCube(ax - 1.5, 1.1, az, 1.3, 2.2, 1.5, 0xe62e25);
    this._addCube(ax + 1.5, 1.1, az, 1.3, 2.2, 1.5, 0x1e88e5);
    this._addCube(ax, 2.75, az, 4.2, 1.2, 1.5, 0xf7a8c8);

    this._addCube(5.0, 0.55, 4.6, 1.6, 1.1, 1.4, 0xffd01a);

    const horizontalRedCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 4.0, 22),
      this._getMat(0xe62e25, false, false)
    );
    horizontalRedCyl.rotation.z = Math.PI / 2;
    horizontalRedCyl.position.set(11.0, 0.9, 5.4);
    horizontalRedCyl.castShadow = true;
    horizontalRedCyl.receiveShadow = true;
    this.group.add(horizontalRedCyl);
  }

  // Macetas altas y bloques bajos frente a la torre central
  _buildPlantersAndFloorProps() {
    const planterCoords = [
      [-4.8, 5.2],
      [-1.8, 5.2]
    ];

    for (const [px, pz] of planterCoords) {
      const plant = new THREE.Group();
      plant.position.set(px, 0, pz);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.24, 3.2, 14),
        this._getMat(0xc9142b)
      );
      stem.position.y = 1.6;
      stem.castShadow = true;
      plant.add(stem);

      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.35, 1.1, 16),
        this._getMat(0x7b2cbf)
      );
      pot.position.y = 3.7;
      pot.castShadow = true;
      plant.add(pot);

      const leafMat = this._getMat(0x4cd926);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.3, 6), leafMat);
        leaf.position.set(Math.cos(a) * 0.35, 4.6, Math.sin(a) * 0.35);
        leaf.rotation.z = -Math.cos(a) * 0.75;
        leaf.rotation.x = Math.sin(a) * 0.75;
        plant.add(leaf);
      }

      this.group.add(plant);
    }

    this._addCube(-6.4, 1.1, 4.8, 2.2, 2.2, 2.2, 0x1d75e8);
    this._addCube(-4.2, 1.1, 4.8, 2.2, 2.2, 2.2, 0xe62e25);
    this._addCube(-0.6, 1.0, 5.0, 2.4, 2.0, 2.2, 0xe62e25);
    this._addCube(1.6, 1.0, 5.0, 2.2, 2.0, 2.2, 0x1d75e8);
  }

  update(dt, elapsedTime = 0) {
    for (const b of this.floatingBubbles) {
      b.mesh.position.y = b.baseY + Math.sin(elapsedTime * 1.8 + b.phase) * 0.3;
    }
  }
}
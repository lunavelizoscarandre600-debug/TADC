import * as THREE from "three";

export class CircusMap {
  constructor(scene) {
    this.scene = scene;
    this.colliders = []; // Cajas { minX, maxX, minZ, maxZ, height }
    this.seatSpots = []; // Puntos donde sentarse en el Loser Corner

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this._buildMainTent();
    this._buildCircusPropsAndCover();
    this._buildCafeAndRoomsWing();
    this._buildLoserCorner();
  }

  _addBoxCollider(x, z, width, depth, height = 4) {
    this.colliders.push({
      minX: x - width / 2,
      maxX: x + width / 2,
      minZ: z - depth / 2,
      maxZ: z + depth / 2,
      height
    });
  }

  _createCheckerFloorTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    const size = 64;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#f8f9fa" : "#2b2d42";
        ctx.fillRect(x * size, y * size, size, size);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    return tex;
  }

  _createTentStripesTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");

    const stripes = 16;
    const w = canvas.width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#e63946" : "#ffbe0b";
      ctx.fillRect(i * w, 0, w, canvas.height);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  _createSignTexture(text, bgColor = "#1a0938", textColor = "#ffd166") {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = textColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

    ctx.fillStyle = textColor;
    ctx.font = "bold 46px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    return new THREE.CanvasTexture(canvas);
  }

  _buildMainTent() {
    const radius = 34;

    // Piso ajedrezado de la carpa
    const floorGeo = new THREE.CircleGeometry(radius, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this._createCheckerFloorTexture(),
      roughness: 0.7
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // Pista central roja con borde dorado
    const ringCenter = new THREE.Mesh(
      new THREE.RingGeometry(0.1, 8.5, 40),
      new THREE.MeshStandardMaterial({ color: 0xd90429, roughness: 0.6 })
    );
    ringCenter.rotation.x = -Math.PI / 2;
    ringCenter.position.y = 0.02;
    this.group.add(ringCenter);

    const goldBorder = new THREE.Mesh(
      new THREE.RingGeometry(8.5, 9.1, 40),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.3 })
    );
    goldBorder.rotation.x = -Math.PI / 2;
    goldBorder.position.y = 0.03;
    this.group.add(goldBorder);

    // Paredes cilíndricas rayadas de la carpa
    const stripeTex = this._createTentStripesTexture();
    const wallGeo = new THREE.CylinderGeometry(radius, radius, 14, 32, 1, true);
    const wallMat = new THREE.MeshStandardMaterial({
      map: stripeTex,
      side: THREE.BackSide,
      roughness: 0.8
    });
    const walls = new THREE.Mesh(wallGeo, wallMat);
    walls.position.y = 7;
    this.group.add(walls);

    // Techo cónico de la carpa
    const roofGeo = new THREE.ConeGeometry(radius + 1, 16, 32, 1, true);
    const roofMat = new THREE.MeshStandardMaterial({
      map: stripeTex,
      side: THREE.BackSide,
      roughness: 0.8
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 22;
    this.group.add(roof);

    // Colisiones perimetrales aproximadas de la carpa
    const segments = 24;
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const wx = Math.cos(angle) * (radius - 0.5);
      const wz = Math.sin(angle) * (radius - 0.5);
      this._addBoxCollider(wx, wz, 5, 5, 10);
    }
  }

  _buildCircusPropsAndCover() {
    // Bloques geométricos coloridos para cobertura en combate (Episodio 6)
    const blocks = [
      { x: -7, z: -5, w: 2.6, h: 2.4, d: 2.6, color: 0x00bbf9 },
      { x: 7, z: -5, w: 2.6, h: 2.4, d: 2.6, color: 0xf15bb5 },
      { x: -7, z: 6, w: 2.6, h: 2.4, d: 2.6, color: 0x9b5de5 },
      { x: 7, z: 6, w: 2.6, h: 2.4, d: 2.6, color: 0x06d6a0 },
      { x: 0, z: -12, w: 4.2, h: 2.2, d: 1.8, color: 0xffbe0b },
      { x: 0, z: 12, w: 4.2, h: 2.2, d: 1.8, color: 0xe63946 },
      { x: -14, z: 0, w: 2.2, h: 3.2, d: 4.5, color: 0x3a86ff },
      { x: 14, z: 0, w: 2.2, h: 3.2, d: 4.5, color: 0xff006e }
    ];

    for (const b of blocks) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, b.d),
        new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.45 })
      );
      mesh.position.set(b.x, b.h / 2, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this._addBoxCollider(b.x, b.z, b.w, b.d, b.h);
    }

    // Figuras geométricas suspendidas del circo digital (cubos, conos, toroides)
    const shapes = [
      { geo: new THREE.TorusGeometry(1.6, 0.35, 12, 24), pos: [-10, 10, -10], color: 0xffd166 },
      { geo: new THREE.OctahedronGeometry(1.6), pos: [10, 11, -9], color: 0x00bbf9 },
      { geo: new THREE.ConeGeometry(1.4, 2.8, 16), pos: [-11, 10.5, 10], color: 0xf15bb5 },
      { geo: new THREE.BoxGeometry(2.2, 2.2, 2.2), pos: [11, 10, 10], color: 0x06d6a0 }
    ];

    this.floatingProps = [];
    for (const s of shapes) {
      const m = new THREE.Mesh(
        s.geo,
        new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.35 })
      );
      m.position.set(...s.pos);
      this.group.add(m);
      this.floatingProps.push(m);
    }
  }

  _buildCafeAndRoomsWing() {
    // Zona de café y descanso dentro de la carpa (lado oeste/norte)
    const tablePos = [
      { x: -19, z: -14 },
      { x: -22, z: -9 }
    ];

    for (const t of tablePos) {
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(1.3, 1.3, 0.18, 20),
        new THREE.MeshStandardMaterial({ color: 0xffbe0b })
      );
      top.position.set(t.x, 1.1, t.z);
      top.castShadow = true;
      this.group.add(top);

      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.25, 1.1, 12),
        new THREE.MeshStandardMaterial({ color: 0xffffff })
      );
      leg.position.set(t.x, 0.55, t.z);
      this.group.add(leg);

      // Taza de café sobre la mesa
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.14, 0.26, 12),
        new THREE.MeshStandardMaterial({ color: 0xe63946 })
      );
      mug.position.set(t.x + 0.3, 1.32, t.z);
      this.group.add(mug);

      this._addBoxCollider(t.x, t.z, 2.4, 2.4, 1.4);
    }

    // Puertas decorativas de los cuartos de los 6 personajes en el borde este
    const roomColors = [
      { color: 0xe63946, label: "POMNI" },
      { color: 0x9b5de5, label: "JAX" },
      { color: 0xf15bb5, label: "RAGATHA" },
      { color: 0xff4d6d, label: "GANGLE" },
      { color: 0xffd166, label: "KINGER" },
      { color: 0x00bbf9, label: "ZOOBLE" }
    ];

    roomColors.forEach((r, idx) => {
      const angle = -0.55 + idx * 0.22;
      const dist = 31.2;
      const dx = Math.cos(angle) * dist;
      const dz = Math.sin(angle) * dist;

      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 3.6, 2.1),
        new THREE.MeshStandardMaterial({ color: r.color })
      );
      door.position.set(dx, 1.8, dz);
      door.lookAt(0, 1.8, 0);
      this.group.add(door);
    });
  }

  _buildLoserCorner() {
    // Cuarto aislado en X = 80, Z = 0
    const cx = 80;
    const cz = 0;
    const size = 14;
    const wallH = 6;

    // Piso del Loser Corner
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshStandardMaterial({ color: 0x3d345b, roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Techo
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshStandardMaterial({ color: 0x241d3b })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(cx, wallH, cz);
    this.group.add(ceiling);

    // 4 Paredes + colisiones
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x5c4d7d });
    const half = size / 2;

    const walls = [
      { x: cx, z: cz - half, w: size, d: 0.6 },
      { x: cx, z: cz + half, w: size, d: 0.6 },
      { x: cx - half, z: cz, w: 0.6, d: size },
      { x: cx + half, z: cz, w: 0.6, d: size }
    ];

    for (const w of walls) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w.w, wallH, w.d),
        wallMat
      );
      mesh.position.set(w.x, wallH / 2, w.z);
      this.group.add(mesh);
      this._addBoxCollider(w.x, w.z, w.w, w.d, wallH);
    }

    // Cartel "LOSER CORNER"
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(6.5, 1.6),
      new THREE.MeshBasicMaterial({
        map: this._createSignTexture("LOSER CORNER", "#2b0918", "#ff4d6d")
      })
    );
    signMesh.position.set(cx, 3.8, cz - half + 0.35);
    this.group.add(signMesh);

    // Luz interior del cuarto
    const lcLight = new THREE.PointLight(0xffccd5, 1.4, 22);
    lcLight.position.set(cx, 4.8, cz);
    this.group.add(lcLight);

    // Banca / sillas para sentarse como Ragatha
    const benchPositions = [
      { x: cx - 3, z: cz - 4.2, yaw: 0 },
      { x: cx, z: cz - 4.2, yaw: 0 },
      { x: cx + 3, z: cz - 4.2, yaw: 0 }
    ];

    for (const bp of benchPositions) {
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.55, 1.1),
        new THREE.MeshStandardMaterial({ color: 0xef476f })
      );
      seat.position.set(bp.x, 0.28, bp.z);
      this.group.add(seat);

      const back = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.85, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xd90429 })
      );
      back.position.set(bp.x, 0.85, bp.z - 0.42);
      this.group.add(back);

      this.seatSpots.push({
        x: bp.x,
        y: 1.15,
        z: bp.z + 0.1,
        yaw: bp.yaw
      });
    }
  }

  getLoserCornerSpawn() {
    return { x: 80, y: 1.7, z: 3.5 };
  }

  getCircusCenterSpawn(index = 0) {
    const angle = (index / 6) * Math.PI * 2;
    return {
      x: Math.cos(angle) * 4.5,
      y: 1.7,
      z: Math.sin(angle) * 4.5
    };
  }

  resolveMovement(currentPos, nextPos, radius = 0.45) {
    let x = nextPos.x;
    let z = nextPos.z;

    for (const c of this.colliders) {
      if (
        x + radius > c.minX &&
        x - radius < c.maxX &&
        z + radius > c.minZ &&
        z - radius < c.maxZ
      ) {
        // Resolver separación en X o Z según menor penetración
        const overlapLeft = x + radius - c.minX;
        const overlapRight = c.maxX - (x - radius);
        const overlapTop = z + radius - c.minZ;
        const overlapBottom = c.maxZ - (z - radius);

        const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
        if (minOverlap === overlapLeft) x = c.minX - radius;
        else if (minOverlap === overlapRight) x = c.maxX + radius;
        else if (minOverlap === overlapTop) z = c.minZ - radius;
        else z = c.maxZ + radius;
      }
    }

    return { x, y: nextPos.y, z };
  }

  update(dt) {
    for (let i = 0; i < this.floatingProps.length; i++) {
      const p = this.floatingProps[i];
      p.rotation.y += dt * (0.4 + i * 0.1);
      p.rotation.x += dt * 0.25;
    }
  }
}
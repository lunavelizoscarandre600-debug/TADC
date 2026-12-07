import * as THREE from "three";
import { CHARACTER_CONFIGS } from "./avatars.js";

export class FirstPersonView {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    // Grupo ligado a la cámara (manos + arma)
    this.viewModel = new THREE.Group();
    this.camera.add(this.viewModel);
    this.scene.add(this.camera);

    // Grupo en el mundo (pies visibles al mirar hacia abajo)
    this.feetGroup = new THREE.Group();
    this.scene.add(this.feetGroup);

    this.leftHand = null;
    this.rightHand = null;
    this.weaponSlot = new THREE.Group();
    this.viewModel.add(this.weaponSlot);

    this.leftFoot = null;
    this.rightFoot = null;
    this.leftShin = null;
    this.rightShin = null;

    this.recoilOffset = 0;
    this.bobPhase = 0;
    this.charKey = "pomni";

    this._buildHandsAndFeet("pomni");
  }

  setCharacter(charKey) {
    this.charKey = charKey || "pomni";
    this._buildHandsAndFeet(this.charKey);
  }

  _buildHandsAndFeet(charKey) {
    const cfg = CHARACTER_CONFIGS[charKey] || CHARACTER_CONFIGS.pomni;

    // Limpiar manos anteriores
    if (this.leftHand) this.viewModel.remove(this.leftHand);
    if (this.rightHand) this.viewModel.remove(this.rightHand);

    const gloveColor = charKey === "jax" ? 0xffd166 : 0xffffff;
    const gloveMat = new THREE.MeshStandardMaterial({ color: gloveColor, roughness: 0.4 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: cfg.primary, roughness: 0.6 });

    // Mano izquierda
    this.leftHand = new THREE.Group();
    const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.15), gloveMat);
    const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.25), sleeveMat);
    lArm.position.z = 0.16;
    this.leftHand.add(lGlove, lArm);
    this.leftHand.position.set(-0.24, -0.22, -0.42);
    this.viewModel.add(this.leftHand);

    // Mano derecha (sostiene el arma)
    this.rightHand = new THREE.Group();
    const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.15), gloveMat);
    const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.25), sleeveMat);
    rArm.position.z = 0.16;
    this.rightHand.add(rGlove, rArm);
    this.rightHand.position.set(0.24, -0.22, -0.4);
    this.viewModel.add(this.rightHand);

    this.weaponSlot.position.set(0.24, -0.18, -0.48);

    // Limpiar pies anteriores
    while (this.feetGroup.children.length > 0) {
      this.feetGroup.remove(this.feetGroup.children[0]);
    }

    const legMat = new THREE.MeshStandardMaterial({ color: cfg.secondary, roughness: 0.6 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: cfg.accent, roughness: 0.4 });

    // Pierna y pie izquierdo
    this.leftFoot = new THREE.Group();
    this.leftShin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), legMat);
    this.leftShin.position.y = 0.28;
    const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.32), shoeMat);
    lShoe.position.set(0, 0.065, -0.06);
    this.leftFoot.add(this.leftShin, lShoe);
    this.leftFoot.position.set(-0.16, 0, -0.05);

    // Pierna y pie derecho
    this.rightFoot = new THREE.Group();
    this.rightShin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), legMat);
    this.rightShin.position.y = 0.28;
    const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.32), shoeMat);
    rShoe.position.set(0, 0.065, -0.06);
    this.rightFoot.add(this.rightShin, rShoe);
    this.rightFoot.position.set(0.16, 0, -0.05);

    this.feetGroup.add(this.leftFoot, this.rightFoot);
  }

  equipWeaponMesh(weaponMesh) {
    while (this.weaponSlot.children.length > 0) {
      this.weaponSlot.remove(this.weaponSlot.children[0]);
    }
    if (weaponMesh) {
      this.weaponSlot.add(weaponMesh);
    }
  }

  setScopedView(isScoped) {
    this.viewModel.visible = !isScoped;
  }

  triggerRecoil() {
    this.recoilOffset = 0.08;
  }

  update(dt, playerState) {
    const { pos, yaw, isMoving, sitting } = playerState;

    // Recuperación de retroceso al disparar
    this.recoilOffset = THREE.MathUtils.lerp(this.recoilOffset, 0, Math.min(1, dt * 16));

    // Balanceo de manos al caminar
    if (isMoving && !sitting) {
      this.bobPhase += dt * 11;
    } else {
      this.bobPhase = 0;
    }

    const bobX = Math.cos(this.bobPhase) * 0.012;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * 0.014;

    this.rightHand.position.set(
      0.24 + bobX,
      -0.22 - bobY,
      -0.4 + this.recoilOffset
    );
    this.weaponSlot.position.set(
      0.24 + bobX,
      -0.18 - bobY,
      -0.48 + this.recoilOffset
    );
    this.leftHand.position.set(
      -0.24 - bobX,
      -0.22 - bobY,
      -0.42
    );

    // Posición y animación de los pies visibles al mirar hacia abajo
    this.feetGroup.position.set(pos.x, pos.y - 1.7, pos.z);
    this.feetGroup.rotation.y = yaw;

    if (sitting) {
      this.leftFoot.rotation.x = Math.PI / 2;
      this.rightFoot.rotation.x = Math.PI / 2;
      this.leftFoot.position.set(-0.16, 0.45, -0.35);
      this.rightFoot.position.set(0.16, 0.45, -0.35);
    } else {
      this.leftFoot.rotation.x = 0;
      this.rightFoot.rotation.x = 0;
      const step = isMoving ? Math.sin(this.bobPhase) * 0.14 : 0;
      this.leftFoot.position.set(-0.16, 0, -0.05 + step);
      this.rightFoot.position.set(0.16, 0, -0.05 - step);
    }
  }
}
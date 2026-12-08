import * as THREE from "three";

export class FirstPersonView {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    this.weaponHolder = new THREE.Group();
    this.weaponHolder.position.set(0.32, -0.26, -0.52);
    this.camera.add(this.weaponHolder);
    this.scene.add(this.camera);

    this.recoilOffset = 0;
    this.bobTimer = 0;
    this.equippedModel = null;
  }

  setWeaponModel(model) {
    if (this.equippedModel) {
      this.weaponHolder.remove(this.equippedModel);
      this.equippedModel = null;
    }

    if (model) {
      this.equippedModel = model;
      this.equippedModel.position.set(0, 0, 0);
      this.equippedModel.rotation.set(0, 0.12, 0);
      this.weaponHolder.add(this.equippedModel);
    }
  }

  triggerRecoil(amount = 0.09) {
    this.recoilOffset = Math.min(0.22, this.recoilOffset + amount);
  }

  updateCamera(pos, yaw, pitch, isSitting, isMoving, dt) {
    const targetEyeHeight = isSitting ? 0.95 : 1.65;
    const currentY = pos.y + targetEyeHeight;

    if (isMoving && !isSitting) {
      this.bobTimer += dt * 11;
    } else {
      this.bobTimer = 0;
    }

    const bobX = Math.cos(this.bobTimer * 0.5) * 0.03;
    const bobY = Math.abs(Math.sin(this.bobTimer)) * 0.045;

    this.camera.position.set(pos.x + bobX, currentY + bobY, pos.z);
    this.camera.rotation.y = yaw;
    this.camera.rotation.x = pitch;

    this.recoilOffset = Math.max(0, this.recoilOffset - dt * 0.55);

    this.weaponHolder.position.set(
      0.32 + bobX * 0.6,
      -0.26 - bobY * 0.5,
      -0.52 + this.recoilOffset
    );
    if (this.equippedModel) {
      this.equippedModel.rotation.x = this.recoilOffset * 1.4;
    }
  }
}
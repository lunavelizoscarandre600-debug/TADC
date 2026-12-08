import * as THREE from "three";
import { WEAPON_CATALOG, createWeaponMesh } from "./weapons.js";
import { CHARACTER_CONFIGS } from "./avatars.js";
import {
  updatePlayerState,
  sendShotEvent,
  triggerCaineCall,
  selectPlayerTeam,
  startTeamMission
} from "./network.js";

export class GameLogic {
  constructor({
    playerId,
    playerName,
    character,
    sceneManager,
    circusMap,
    avatarManager,
    firstPersonView,
    weaponSystem,
    controls,
    ui
  }) {
    this.playerId = playerId;
    this.playerName = playerName;
    this.character = character;
    this.sceneManager = sceneManager;
    this.circusMap = circusMap;
    this.avatarManager = avatarManager;
    this.firstPersonView = firstPersonView;
    this.weaponSystem = weaponSystem;
    this.controls = controls;
    this.ui = ui;

    // Aparecer en la pista mirando directo hacia el escenario (en z = -18.5)
    this.pos = { x: 0, y: 0, z: -3.5 };
    this.velY = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.isGrounded = true;

    this.lives = 3;
    this.maxLives = 3;
    this.team = null;
    this.missionActive = false;
    this.inLoserCorner = false;
    this.isSitting = false;

    this.equippedWeapon = null;
    this.fireCooldownTimer = 0;
    this.isScoped = false;
    this.caineTimer = 0;

    this.latestPlayers = {};
    this.seenShotIds = new Set();
    this.networkSyncAccumulator = 0;

    const charCfg = CHARACTER_CONFIGS[this.character] || CHARACTER_CONFIGS.pomni;
    this.ui.setCharacterBadge(this.playerName, charCfg.label);
    this.ui.updateLives(this.lives);
    this.ui.updateTeamBadge(null);

    this._bindControlCallbacks();
  }

  _bindControlCallbacks() {
    this.controls.onInteract = () => this.handleInteract();
    this.controls.onDrop = () => this.dropWeapon();
    this.controls.onToggleScope = () => this.toggleScope();
    this.controls.onShoot = () => this.tryShoot();
  }

  initFromSavedState(saved) {
    if (!saved) return;
    if (saved.pos) {
      this.pos = {
        x: saved.pos.x ?? 0,
        y: saved.pos.y ?? 0,
        z: saved.pos.z ?? -3.5
      };
    }
    this.yaw = saved.yaw ?? 0;
    this.lives = typeof saved.lives === "number" ? saved.lives : 3;
    this.team = saved.team || null;
    this.inLoserCorner = Boolean(saved.inLoserCorner);
    this.isSitting = Boolean(saved.isSitting);

    if (saved.weapon && WEAPON_CATALOG[saved.weapon]) {
      this.equipWeapon(saved.weapon);
    }

    this.ui.updateLives(this.lives);
    this.ui.updateTeamBadge(this.team);
    this.ui.setLoserCornerMode(this.inLoserCorner, this.isSitting);
  }

  equipWeapon(weaponKey) {
    if (!WEAPON_CATALOG[weaponKey]) return;
    this.equippedWeapon = weaponKey;
    const mesh = createWeaponMesh(weaponKey);
    this.firstPersonView.setWeaponModel(mesh);

    const hasScope = Boolean(WEAPON_CATALOG[weaponKey].hasScope);
    if (!hasScope && this.isScoped) {
      this.setScoped(false);
    }

    this.ui.setWeaponHud({
      equippedWeapon: weaponKey,
      hasScope,
      isScoped: this.isScoped
    });
  }

  dropWeapon() {
    if (!this.equippedWeapon) return;
    const droppedKey = this.equippedWeapon;
    this.equippedWeapon = null;
    this.firstPersonView.setWeaponModel(null);
    this.setScoped(false);

    const dropX = this.pos.x - Math.sin(this.yaw) * 1.3;
    const dropZ = this.pos.z - Math.cos(this.yaw) * 1.3;
    this.weaponSystem.spawnPickup(droppedKey, dropX, dropZ);

    this.ui.setWeaponHud({
      equippedWeapon: null,
      hasScope: false,
      isScoped: false
    });
    this._pushStateNow();
  }

  setScoped(val) {
    const canScope = this.equippedWeapon && WEAPON_CATALOG[this.equippedWeapon]?.hasScope;
    this.isScoped = Boolean(val && canScope);
    this.sceneManager.setScoped(this.isScoped);
    this.ui.setScopeActive(this.isScoped);
  }

  toggleScope() {
    this.setScoped(!this.isScoped);
  }

  handleInteract() {
    if (this.inLoserCorner) return;
    const nearby = this.weaponSystem.findNearestPickup(this.pos, 2.5);
    if (!nearby) return;

    if (this.equippedWeapon) {
      const oldKey = this.equippedWeapon;
      this.weaponSystem.spawnPickup(oldKey, this.pos.x, this.pos.z);
    }

    const collectedKey = this.weaponSystem.collectPickup(nearby.id);
    if (collectedKey) {
      this.equipWeapon(collectedKey);
      this._pushStateNow();
    }
  }

  toggleSit() {
    if (!this.inLoserCorner) return;
    this.isSitting = !this.isSitting;
    if (this.isSitting) {
      const seat = this.circusMap.loserCornerSeatPos;
      this.pos.x = seat.x;
      this.pos.z = seat.z;
      this.yaw = 0;
    }
    this.ui.setLoserCornerMode(this.inLoserCorner, this.isSitting);
    this._pushStateNow();
  }

  tryShoot() {
    if (this.inLoserCorner || this.isSitting) return;
    if (!this.equippedWeapon || this.fireCooldownTimer > 0) return;

    const cfg = WEAPON_CATALOG[this.equippedWeapon];
    this.fireCooldownTimer = cfg.cooldown;
    this.firstPersonView.triggerRecoil(this.equippedWeapon === "sniper" ? 0.16 : 0.08);

    const origin = {
      x: this.sceneManager.camera.position.x,
      y: this.sceneManager.camera.position.y - 0.08,
      z: this.sceneManager.camera.position.z
    };

    const forward = new THREE.Vector3(0, 0, -1).applyEuler(
      new THREE.Euler(this.pitch, this.yaw, 0, "YXZ")
    );

    for (let i = 0; i < cfg.pellets; i++) {
      const dir = forward.clone();
      dir.x += (Math.random() - 0.5) * cfg.spread;
      dir.y += (Math.random() - 0.5) * cfg.spread;
      dir.z += (Math.random() - 0.5) * cfg.spread;
      dir.normalize();

      const endPoint = {
        x: origin.x + dir.x * cfg.range,
        y: Math.max(0.1, origin.y + dir.y * cfg.range),
        z: origin.z + dir.z * cfg.range
      };

      this.weaponSystem.spawnTracer(origin, endPoint, cfg.color);

      const hitPlayerId = this._checkHitRemotePlayer(origin, dir, cfg.range);
      sendShotEvent({
        shooterId: this.playerId,
        shooterName: this.playerName,
        team: this.team,
        weapon: this.equippedWeapon,
        damage: cfg.damage,
        targetId: hitPlayerId,
        origin,
        endPoint
      });
    }
  }

  _checkHitRemotePlayer(origin, dir, maxRange) {
    let closestId = null;
    let closestDist = maxRange;

    for (const [id, p] of Object.entries(this.latestPlayers || {})) {
      if (id === this.playerId || !p || p.online === false) continue;
      if (p.inLoserCorner) continue;
      if (this.missionActive && this.team && p.team && this.team === p.team) {
        continue;
      }

      const px = p.pos?.x ?? 0;
      const py = (p.pos?.y ?? 0) + 1.1;
      const pz = p.pos?.z ?? 0;

      const toTargetX = px - origin.x;
      const toTargetY = py - origin.y;
      const toTargetZ = pz - origin.z;

      const proj = toTargetX * dir.x + toTargetY * dir.y + toTargetZ * dir.z;
      if (proj < 0 || proj > closestDist) continue;

      const closestX = origin.x + dir.x * proj;
      const closestY = origin.y + dir.y * proj;
      const closestZ = origin.z + dir.z * proj;

      const distSq =
        (px - closestX) ** 2 + (py - closestY) ** 2 + (pz - closestZ) ** 2;

      if (distSq <= 0.75 * 0.75) {
        closestDist = proj;
        closestId = id;
      }
    }

    return closestId;
  }

  onIncomingShots(shotsMap) {
    if (!shotsMap) return;
    for (const [shotId, shot] of Object.entries(shotsMap)) {
      if (!shot || this.seenShotIds.has(shotId)) continue;
      this.seenShotIds.add(shotId);

      if (shot.shooterId !== this.playerId && shot.origin && shot.endPoint) {
        const wCfg = WEAPON_CATALOG[shot.weapon] || WEAPON_CATALOG.pistol;
        this.weaponSystem.spawnTracer(shot.origin, shot.endPoint, wCfg.color);
      }

      if (shot.targetId === this.playerId && !this.inLoserCorner) {
        this._takeDamage(shot.damage || 1);
      }
    }
  }

  _takeDamage(amount) {
    this.lives = Math.max(0, this.lives - amount);
    this.ui.updateLives(this.lives);

    if (this.lives <= 0) {
      this._sendToLoserCorner();
    } else {
      this._pushStateNow();
    }
  }

  _sendToLoserCorner() {
    this.inLoserCorner = true;
    this.isSitting = false;
    this.setScoped(false);
    this.pos = {
      x: this.circusMap.loserCornerCenter.x,
      y: 0,
      z: this.circusMap.loserCornerCenter.z + 2.5
    };
    this.velY = 0;
    this.ui.setLoserCornerMode(true, false);
    this.ui.showCaineBanner("¡Sin vidas! Has sido enviado al Loser Corner.");
    this._pushStateNow();
  }

  reviveFromLoserCorner() {
    this.inLoserCorner = false;
    this.isSitting = false;
    this.lives = this.maxLives;
    this.pos = { x: 0, y: 0, z: -3.5 };
    this.yaw = 0;
    this.velY = 0;
    this.ui.updateLives(this.lives);
    this.ui.setLoserCornerMode(false, false);
    this._pushStateNow();
  }

  callCaine() {
    triggerCaineCall(this.playerName);
  }

  chooseTeam(teamKey) {
    this.team = teamKey;
    this.ui.updateTeamBadge(teamKey);
    selectPlayerTeam(this.playerId, teamKey);
  }

  startTeamCombat() {
    startTeamMission();
  }

  onPlayersUpdated(playersMap) {
    this.latestPlayers = playersMap || {};
    this.avatarManager.syncPlayers(this.latestPlayers, this.playerId);
    this.ui.renderTeamsRoster(this.latestPlayers);
  }

  onRoomStateChanged(state) {
    if (!state) return;

    if (state.caineCall && state.caineCall.triggeredAt) {
      const ageMs = Date.now() - state.caineCall.triggeredAt;
      if (ageMs < 7000) {
        this.caineTimer = Math.max(this.caineTimer, (7000 - ageMs) / 1000);
        this.avatarManager.setCaineVisible(true, { x: 0, y: 0.4, z: -6 });
        this.ui.showCaineBanner(
          state.caineCall.message || "¡Caine ha llegado a la carpa!"
        );
      }
    }

    if (state.missionPhase === "choosing_teams") {
      this.missionActive = false;
      this.ui.setTeamModalVisible(true);
      this.ui.renderTeamsRoster(this.latestPlayers);
    } else if (state.missionPhase === "combat") {
      this.ui.setTeamModalVisible(false);
      if (!this.missionActive) {
        this.missionActive = true;
        if (this.inLoserCorner) {
          this.reviveFromLoserCorner();
        } else {
          this.lives = this.maxLives;
          this.ui.updateLives(this.lives);
        }
        this.ui.showCaineBanner("¡Comienza el combate por equipos! ¡A jugar!");
      }
    } else {
      this.ui.setTeamModalVisible(false);
    }
  }

  update(dt, elapsedTime) {
    if (this.fireCooldownTimer > 0) {
      this.fireCooldownTimer = Math.max(0, this.fireCooldownTimer - dt);
    }

    if (this.caineTimer > 0) {
      this.caineTimer -= dt;
      if (this.caineTimer <= 0) {
        this.avatarManager.setCaineVisible(false);
      }
    }

    const look = this.controls.consumeLookDelta();
    const scopeSensFactor = this.isScoped ? 0.35 : 1;
    this.yaw += look.x * scopeSensFactor;
    this.pitch = Math.max(
      -Math.PI / 2.2,
      Math.min(Math.PI / 2.2, this.pitch + look.y * scopeSensFactor)
    );

    const moveX = this.controls.moveVector.x;
    const moveY = this.controls.moveVector.y;
    const inputMag = Math.min(1, Math.hypot(moveX, moveY));
    const isMoving = inputMag > 0.05 && !this.isSitting;

    if (isMoving) {
      const forwardX = -Math.sin(this.yaw);
      const forwardZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      let wishX = forwardX * moveY + rightX * moveX;
      let wishZ = forwardZ * moveY + rightZ * moveX;
      const len = Math.hypot(wishX, wishZ);
      if (len > 0.0001) {
        wishX /= len;
        wishZ /= len;
      }

      const speed = this.isScoped ? 3.4 : 6.8;
      const candidate = {
        x: this.pos.x + wishX * speed * inputMag * dt,
        y: this.pos.y,
        z: this.pos.z + wishZ * speed * inputMag * dt
      };

      const resolved = this.circusMap.resolveMovement(
        this.pos,
        candidate,
        0.55,
        this.inLoserCorner
      );
      this.pos.x = resolved.x;
      this.pos.z = resolved.z;
    }

    const groundY = this.circusMap.getFloorHeight(
      this.pos.x,
      this.pos.z,
      this.inLoserCorner
    );

    if (!this.isSitting && groundY > this.pos.y && groundY - this.pos.y <= 0.55) {
      this.pos.y = groundY;
      this.velY = 0;
      this.isGrounded = true;
    }

    if (!this.isSitting && this.controls.consumeJump() && this.isGrounded) {
      this.velY = 7.6;
      this.isGrounded = false;
    }

    this.velY -= 19.5 * dt;
    this.pos.y += this.velY * dt;

    if (this.pos.y <= groundY) {
      this.pos.y = groundY;
      this.velY = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    const nearby = this.inLoserCorner
      ? null
      : this.weaponSystem.findNearestPickup(this.pos, 2.5);
    this.ui.setPickupPrompt(nearby ? WEAPON_CATALOG[nearby.key]?.name : null);

    if (this.controls.shootHeld && this.equippedWeapon) {
      this.tryShoot();
    }

    this.firstPersonView.updateCamera(
      this.pos,
      this.yaw,
      this.pitch,
      this.isSitting,
      isMoving,
      dt
    );

    this.circusMap.update(dt);
    this.weaponSystem.update(dt, elapsedTime);
    this.avatarManager.update(dt, elapsedTime);

    this.networkSyncAccumulator += dt;
    if (this.networkSyncAccumulator >= 0.08) {
      this.networkSyncAccumulator = 0;
      this._pushStateNow();
    }
  }

  _pushStateNow() {
    updatePlayerState(this.playerId, {
      name: this.playerName,
      character: this.character,
      pos: {
        x: Number(this.pos.x.toFixed(2)),
        y: Number(this.pos.y.toFixed(2)),
        z: Number(this.pos.z.toFixed(2))
      },
      yaw: Number(this.yaw.toFixed(3)),
      lives: this.lives,
      team: this.team,
      weapon: this.equippedWeapon,
      inLoserCorner: this.inLoserCorner,
      isSitting: this.isSitting,
      online: true
    });
  }
}
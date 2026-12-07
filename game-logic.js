import * as THREE from "three";
import { WEAPON_CATALOG, createWeaponModel } from "./weapons.js";
import {
  syncPlayerTransform,
  updatePlayerField,
  updateRoomState,
  sendShotEvent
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

    // Estado local del jugador
    this.pos = new THREE.Vector3(0, 1.7, 12);
    this.velocityY = 0;
    this.isGrounded = true;
    this.yaw = 0;
    this.pitch = 0;

    this.lives = 3;
    this.team = null;
    this.equippedWeapon = null;
    this.isScoped = false;
    this.inLoserCorner = false;
    this.sitting = false;

    this.roomPhase = "lobby"; // "lobby" | "team_select" | "combat"
    this.playersCache = {};
    this.processedShots = new Set();
    this.lastNetSync = 0;

    this.raycaster = new THREE.Raycaster();
    this._bindControlEvents();
  }

  initFromSavedState(savedData) {
    if (savedData?.pos) {
      this.pos.set(savedData.pos.x, savedData.pos.y, savedData.pos.z);
    }
    if (savedData?.rot) {
      this.yaw = savedData.rot.yaw || 0;
      this.pitch = savedData.rot.pitch || 0;
    }
    this.lives = savedData?.lives ?? 3;
    this.team = savedData?.team ?? null;
    this.inLoserCorner = Boolean(savedData?.inLoserCorner);
    this.sitting = Boolean(savedData?.sitting);

    if (savedData?.weapon) {
      this._setEquippedWeapon(savedData.weapon, false);
    }

    this.firstPersonView.setCharacter(this.character);
    this.ui.updateHudStats({
      character: this.character,
      lives: this.lives,
      team: this.team,
      inLoserCorner: this.inLoserCorner,
      weapon: this.equippedWeapon
    });
  }

  _bindControlEvents() {
    this.controls.on("onJump", () => {
      if (this.sitting) {
        this.toggleSit();
        return;
      }
      if (this.isGrounded) {
        this.velocityY = 6.2;
        this.isGrounded = false;
      }
    });

    this.controls.on("onInteract", () => {
      this.tryPickupWeapon();
    });

    this.controls.on("onDrop", () => {
      this.dropCurrentWeapon();
    });

    this.controls.on("onToggleScope", () => {
      this.toggleScope();
    });

    this.controls.on("onShootStart", () => {
      this.tryShoot();
    });
  }

  _setEquippedWeapon(weaponId, syncNet = true) {
    this.equippedWeapon = weaponId;
    if (weaponId) {
      const model = createWeaponModel(weaponId);
      this.firstPersonView.equipWeaponMesh(model);
    } else {
      this.firstPersonView.equipWeaponMesh(null);
      if (this.isScoped) this.toggleScope(false);
    }

    this.ui.updateWeaponButtons(this.equippedWeapon, this.isScoped);
    if (syncNet) {
      updatePlayerField(this.playerId, { weapon: this.equippedWeapon });
    }
  }

  tryPickupWeapon() {
    if (this.inLoserCorner) return;
    if (this.equippedWeapon) {
      this.ui.showBanner("Ya tienes un arma. Suéltala primero para tomar otra.", 2200);
      return;
    }

    const nearest = this.weaponSystem.findNearestPickup(this.pos, 2.8);
    if (!nearest) return;

    this.weaponSystem.removePickup(nearest.id);
    this._setEquippedWeapon(nearest.type, true);
  }

  dropCurrentWeapon() {
    if (!this.equippedWeapon) return;
    const dropType = this.equippedWeapon;
    this._setEquippedWeapon(null, true);

    const dropId = "drop_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const dropPos = {
      x: this.pos.x + forward.x * 1.1,
      y: 0.45,
      z: this.pos.z + forward.z * 1.1
    };
    this.weaponSystem.spawnPickup(dropId, dropType, dropPos);
  }

  toggleScope(forceState = null) {
    if (!this.equippedWeapon || !WEAPON_CATALOG[this.equippedWeapon]?.hasScope) {
      this.isScoped = false;
    } else {
      this.isScoped = forceState !== null ? forceState : !this.isScoped;
    }

    this.sceneManager.setScoped(this.isScoped);
    this.firstPersonView.setScopedView(this.isScoped);
    this.ui.setSniperOverlay(this.isScoped);
  }

  tryShoot() {
    if (this.inLoserCorner || this.sitting) return;
    if (!this.equippedWeapon) return;
    if (!this.weaponSystem.canShoot(this.equippedWeapon)) return;

    const cfg = WEAPON_CATALOG[this.equippedWeapon];
    this.weaponSystem.markShot();
    this.firstPersonView.triggerRecoil();

    const origin = this.sceneManager.camera.position.clone();
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.sceneManager.camera.quaternion).normalize();
    const endPoint = origin.clone().addScaledVector(dir, cfg.range);

    // Verificar impacto contra avatares remotos
    let hitPlayerId = null;
    let closestDist = cfg.range;

    for (const [remoteId, entry] of this.avatarManager.remoteAvatars.entries()) {
      const remoteData = this.playersCache[remoteId];
      if (!remoteData || remoteData.inLoserCorner) continue;

      // Fuego amigo desactivado si ambos tienen equipo y es el mismo
      if (this.team && remoteData.team && this.team === remoteData.team) continue;

      const targetCenter = entry.rig.root.position.clone().add(new THREE.Vector3(0, 1.05, 0));
      const toTarget = targetCenter.clone().sub(origin);
      const proj = toTarget.dot(dir);

      if (proj > 0 && proj < closestDist) {
        const perpDistSq = toTarget.lengthSq() - proj * proj;
        if (perpDistSq <= 0.42) {
          closestDist = proj;
          hitPlayerId = remoteId;
          endPoint.copy(targetCenter);
        }
      }
    }

    this.weaponSystem.spawnTracer(
      origin.clone().add(new THREE.Vector3(0, -0.15, 0)),
      endPoint,
      cfg.color
    );

    const shotId = `${this.playerId}_${Date.now()}`;
    sendShotEvent(shotId, {
      shooterId: this.playerId,
      targetId: hitPlayerId,
      weapon: this.equippedWeapon,
      start: { x: origin.x, y: origin.y - 0.15, z: origin.z },
      end: { x: endPoint.x, y: endPoint.y, z: endPoint.z }
    });
  }

  onIncomingShots(shotsObj) {
    for (const [shotId, shot] of Object.entries(shotsObj || {})) {
      if (this.processedShots.has(shotId)) continue;
      this.processedShots.add(shotId);

      if (!shot || Date.now() - (shot.timestamp || 0) > 4000) continue;

      if (shot.shooterId !== this.playerId && shot.start && shot.end) {
        const cfg = WEAPON_CATALOG[shot.weapon] || WEAPON_CATALOG.pistol;
        this.weaponSystem.spawnTracer(
          new THREE.Vector3(shot.start.x, shot.start.y, shot.start.z),
          new THREE.Vector3(shot.end.x, shot.end.y, shot.end.z),
          cfg.color
        );
      }

      if (shot.targetId === this.playerId && !this.inLoserCorner) {
        this._takeDamage();
      }
    }
  }

  _takeDamage() {
    this.lives = Math.max(0, this.lives - 1);
    this.ui.showBanner(`¡Te dieron! Te quedan ${this.lives} vidas.`, 2000);

    if (this.lives <= 0) {
      this.sendToLoserCorner();
    } else {
      updatePlayerField(this.playerId, { lives: this.lives });
    }

    this.ui.updateHudStats({
      character: this.character,
      lives: this.lives,
      team: this.team,
      inLoserCorner: this.inLoserCorner,
      weapon: this.equippedWeapon
    });
  }

  sendToLoserCorner() {
    if (this.equippedWeapon) {
      this.dropCurrentWeapon();
    }
    this.inLoserCorner = true;
    this.sitting = false;
    const spawn = this.circusMap.getLoserCornerSpawn();
    this.pos.set(spawn.x, spawn.y, spawn.z);

    updatePlayerField(this.playerId, {
      lives: 0,
      inLoserCorner: true,
      sitting: false,
      pos: { x: this.pos.x, y: this.pos.y, z: this.pos.z }
    });

    this.ui.showBanner("¡Perdiste tus 3 vidas! Bienvenido al Loser Corner.", 3500);
    this.ui.updateHudStats({
      character: this.character,
      lives: 0,
      team: this.team,
      inLoserCorner: true,
      weapon: null
    });
  }

  toggleSit() {
    if (!this.inLoserCorner) return;

    if (this.sitting) {
      this.sitting = false;
      this.pos.y = 1.7;
      this.pos.z += 0.9;
    } else {
      // Buscar asiento cercano en el Loser Corner
      let nearestSeat = null;
      let minDist = 3.2;
      for (const s of this.circusMap.seatSpots) {
        const d = Math.hypot(s.x - this.pos.x, s.z - this.pos.z);
        if (d < minDist) {
          minDist = d;
          nearestSeat = s;
        }
      }

      if (nearestSeat) {
        this.pos.set(nearestSeat.x, nearestSeat.y, nearestSeat.z);
        this.yaw = nearestSeat.yaw;
        this.sitting = true;
      } else {
        this.ui.showBanner("Acércate a la banca roja para sentarte.", 2000);
      }
    }

    updatePlayerField(this.playerId, {
      sitting: this.sitting,
      pos: { x: this.pos.x, y: this.pos.y, z: this.pos.z }
    });
  }

  // EVENTOS DE CAINE Y MISIÓN DEL EPISODIO 6
  callCaine() {
    updateRoomState({
      phase: "team_select",
      caineActive: true,
      caineMessage: "¡Hola mis pequeñas superestrellas! ¡Es hora de disparos por equipos!"
    });
  }

  chooseTeam(teamKey) {
    this.team = teamKey; // "A" o "B"
    updatePlayerField(this.playerId, {
      team: teamKey,
      lives: 3,
      inLoserCorner: false,
      sitting: false
    });
    this.ui.updateHudStats({
      character: this.character,
      lives: this.lives,
      team: this.team,
      inLoserCorner: this.inLoserCorner,
      weapon: this.equippedWeapon
    });
  }

  startTeamCombat() {
    updateRoomState({
      phase: "combat",
      caineActive: true,
      caineMessage: "¡Que comience la aventura! ¡El último equipo en pie gana!"
    });
  }

  onRoomStateChanged(state) {
    const prevPhase = this.roomPhase;
    this.roomPhase = state.phase || "lobby";

    this.avatarManager.setCaineVisible(Boolean(state.caineActive));
    if (state.caineMessage) {
      this.ui.showBanner(state.caineMessage, 4000);
    }

    this.ui.setTeamModalVisible(this.roomPhase === "team_select");

    // Cuando inicia el combate, reiniciar vidas y salir del Loser Corner si estaba ahí
    if (prevPhase !== "combat" && this.roomPhase === "combat") {
      this.lives = 3;
      this.inLoserCorner = false;
      this.sitting = false;
      const spawn = this.circusMap.getCircusCenterSpawn(Math.floor(Math.random() * 6));
      this.pos.set(spawn.x, spawn.y, spawn.z);

      updatePlayerField(this.playerId, {
        lives: 3,
        inLoserCorner: false,
        sitting: false,
        pos: { x: this.pos.x, y: this.pos.y, z: this.pos.z }
      });

      this.ui.updateHudStats({
        character: this.character,
        lives: 3,
        team: this.team,
        inLoserCorner: false,
        weapon: this.equippedWeapon
      });
    }

    // Cuando termina la misión y vuelven a lobby, Caine saca a todos del Loser Corner
    if (prevPhase === "combat" && this.roomPhase === "lobby" && this.inLoserCorner) {
      this.inLoserCorner = false;
      this.sitting = false;
      this.lives = 3;
      const spawn = this.circusMap.getCircusCenterSpawn(0);
      this.pos.set(spawn.x, spawn.y, spawn.z);

      updatePlayerField(this.playerId, {
        lives: 3,
        inLoserCorner: false,
        sitting: false,
        team: null,
        pos: { x: this.pos.x, y: this.pos.y, z: this.pos.z }
      });

      this.ui.updateHudStats({
        character: this.character,
        lives: 3,
        team: null,
        inLoserCorner: false,
        weapon: this.equippedWeapon
      });
    }
  }

  onPlayersUpdated(playersObj) {
    this.playersCache = playersObj || {};
    this.avatarManager.syncRemotePlayers(this.playersCache, this.playerId);
    this.ui.updateTeamsRoster(this.playersCache);

    // Verificar victoria automática en combate si un equipo completo cayó al Loser Corner
    if (this.roomPhase === "combat") {
      const onlinePlayers = Object.values(this.playersCache).filter((p) => p && p.online !== false && p.team);
      const aliveA = onlinePlayers.filter((p) => p.team === "A" && !p.inLoserCorner);
      const aliveB = onlinePlayers.filter((p) => p.team === "B" && !p.inLoserCorner);

      const hasTeamA = onlinePlayers.some((p) => p.team === "A");
      const hasTeamB = onlinePlayers.some((p) => p.team === "B");

      if (hasTeamA && hasTeamB && (aliveA.length === 0 || aliveB.length === 0)) {
        const winner = aliveA.length > 0 ? "Equipo Rojo" : "Equipo Azul";
        updateRoomState({
          phase: "lobby",
          caineActive: true,
          caineMessage: `¡Felicidades ${winner}! ¡Todos de vuelta a la carpa principal!`
        });
      }
    }
  }

  update(dt, elapsedTime) {
    // 1. Rotación de cámara por deslizamiento táctil
    const look = this.controls.consumeLookDelta();
    const sensMult = this.isScoped ? 0.35 : 1.0;
    this.yaw += look.yaw * sensMult;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + look.pitch * sensMult,
      -Math.PI / 2 + 0.08,
      Math.PI / 2 - 0.08
    );

    this.sceneManager.camera.rotation.y = this.yaw;
    this.sceneManager.camera.rotation.x = this.pitch;

    // 2. Movimiento con joystick (si no está sentado)
    const moveX = this.controls.moveVector.x;
    const moveZ = this.controls.moveVector.z;
    const isMoving = !this.sitting && (Math.abs(moveX) > 0.05 || Math.abs(moveZ) > 0.05);

    if (isMoving) {
      const speed = 6.4;
      const forwardX = -Math.sin(this.yaw);
      const forwardZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      const dx = (forwardX * moveZ + rightX * moveX) * speed * dt;
      const dz = (forwardZ * moveZ + rightZ * moveX) * speed * dt;

      const resolved = this.circusMap.resolveMovement(this.pos, {
        x: this.pos.x + dx,
        y: this.pos.y,
        z: this.pos.z + dz
      });

      this.pos.x = resolved.x;
      this.pos.z = resolved.z;
    }

    // 3. Gravedad y salto
    if (!this.sitting) {
      this.velocityY -= 16 * dt;
      this.pos.y += this.velocityY * dt;
      if (this.pos.y <= 1.7) {
        this.pos.y = 1.7;
        this.velocityY = 0;
        this.isGrounded = true;
      }
    }

    this.sceneManager.camera.position.copy(this.pos);

    // 4. Disparo continuo si mantiene presionado (ideal para ráfaga SMG)
    if (this.controls.isShooting && this.equippedWeapon === "smg") {
      this.tryShoot();
    }

    // 5. Aviso de arma cercana en el suelo
    if (!this.inLoserCorner && !this.equippedWeapon) {
      const near = this.weaponSystem.findNearestPickup(this.pos, 2.8);
      this.ui.setPickupPrompt(near ? WEAPON_CATALOG[near.type]?.name : null);
    } else {
      this.ui.setPickupPrompt(null);
    }

    // 6. Actualizar primera persona y entorno
    this.firstPersonView.update(dt, {
      pos: this.pos,
      yaw: this.yaw,
      isMoving,
      sitting: this.sitting
    });

    this.circusMap.update(dt);
    this.weaponSystem.update(dt, elapsedTime);
    this.avatarManager.update(dt, elapsedTime);

    // 7. Sincronizar transform con Firebase (~12 veces por segundo)
    if (elapsedTime - this.lastNetSync > 0.08) {
      this.lastNetSync = elapsedTime;
      syncPlayerTransform(
        this.playerId,
        {
          x: Number(this.pos.x.toFixed(2)),
          y: Number(this.pos.y.toFixed(2)),
          z: Number(this.pos.z.toFixed(2))
        },
        {
          yaw: Number(this.yaw.toFixed(3)),
          pitch: Number(this.pitch.toFixed(3))
        },
        this.sitting
      );
    }
  }
}
import { CHARACTER_CONFIGS } from "./avatars.js";
import { WEAPON_CATALOG } from "./weapons.js";

export class UIManager {
  constructor() {
    this.setupScreen = document.getElementById("setup-screen");
    this.orientationOverlay = document.getElementById("orientation-overlay");
    this.hud = document.getElementById("hud");

    this.nameInput = document.getElementById("player-name-input");
    this.characterGrid = document.getElementById("character-grid");
    this.charButtons = Array.from(document.querySelectorAll(".char-btn"));
    this.errorText = document.getElementById("setup-error");
    this.enterBtn = document.getElementById("enter-circus-btn");

    this.fullscreenBtn = document.getElementById("fullscreen-btn");
    this.fsToggleBtn = document.getElementById("fs-toggle-btn");

    this.charBadge = document.getElementById("hud-char-badge");
    this.livesEl = document.getElementById("hud-lives");
    this.teamBadge = document.getElementById("hud-team-badge");

    this.callCaineBtn = document.getElementById("call-caine-btn");
    this.caineBanner = document.getElementById("caine-banner");
    this.caineMessage = document.getElementById("caine-message");

    this.crosshair = document.getElementById("crosshair");
    this.sniperScope = document.getElementById("sniper-scope");

    this.pickupPrompt = document.getElementById("pickup-prompt");
    this.nearbyWeaponName = document.getElementById("nearby-weapon-name");

    this.loserCornerHud = document.getElementById("loser-corner-hud");
    this.sitBtn = document.getElementById("sit-btn");

    this.teamModal = document.getElementById("team-select-modal");
    this.joinTeamA = document.getElementById("join-team-a");
    this.joinTeamB = document.getElementById("join-team-b");
    this.teamsRoster = document.getElementById("teams-roster");
    this.startMissionBtn = document.getElementById("start-mission-btn");

    this.scopeBtn = document.getElementById("scope-btn");
    this.dropBtn = document.getElementById("drop-btn");
    this.shootBtn = document.getElementById("shoot-btn");

    this.selectedCharacter = null;
    this.takenCharacters = new Set();
    this.caineHideTimeout = null;
    this.callbacks = {};

    this._bindEvents();
  }

  on(eventName, handler) {
    this.callbacks[eventName] = handler;
  }

  _emit(eventName, payload) {
    this.callbacks[eventName]?.(payload);
  }

  setInitialName(name) {
    if (this.nameInput && name) {
      this.nameInput.value = name;
    }
    this._validateEnterButton();
  }

  _validateEnterButton() {
    const hasName = Boolean(this.nameInput && this.nameInput.value.trim().length >= 2);
    const hasChar =
      Boolean(this.selectedCharacter) && !this.takenCharacters.has(this.selectedCharacter);
    if (this.enterBtn) {
      this.enterBtn.disabled = !(hasName && hasChar);
    }
  }

  setError(msg) {
    if (this.errorText) {
      this.errorText.textContent = msg || "";
    }
  }

  updateTakenCharacters(playersObj, localPlayerId) {
    this.takenCharacters.clear();

    for (const [id, p] of Object.entries(playersObj || {})) {
      if (id === localPlayerId) continue;
      if (p && p.online !== false && p.character) {
        this.takenCharacters.add(p.character);
      }
    }

    for (const btn of this.charButtons) {
      const charKey = btn.dataset.char;
      const isTaken = this.takenCharacters.has(charKey);
      const isSelected = this.selectedCharacter === charKey;
      const statusEl = btn.querySelector(".char-status");

      btn.classList.toggle("taken", isTaken);
      btn.classList.toggle("selected", isSelected);
      btn.disabled = isTaken && !isSelected;

      if (statusEl) {
        statusEl.textContent = isTaken ? "Ocupado" : "Disponible";
      }
    }

    if (this.selectedCharacter && this.takenCharacters.has(this.selectedCharacter)) {
      this.selectedCharacter = null;
      this.setError("El personaje que tenías marcado fue tomado por otro jugador.");
    }

    this._validateEnterButton();
  }

  showOrientationOverlay() {
    this.setupScreen?.classList.remove("active");
    this.orientationOverlay?.classList.add("active");
    this.hud?.classList.add("hidden");
  }

  showGameplayHud() {
    this.setupScreen?.classList.remove("active");
    this.orientationOverlay?.classList.remove("active");
    this.hud?.classList.remove("hidden");
  }

  setCharacterBadge(playerName, charLabel) {
    if (this.charBadge) {
      this.charBadge.textContent = `${playerName} · ${charLabel}`;
    }
  }

  updateLives(lives) {
    if (!this.livesEl) return;
    const safeLives = Math.max(0, Math.min(3, lives));
    this.livesEl.textContent = "❤️".repeat(safeLives) + "🖤".repeat(3 - safeLives);
  }

  updateTeamBadge(teamKey) {
    if (!this.teamBadge) return;
    if (!teamKey) {
      this.teamBadge.classList.add("hidden");
      return;
    }
    this.teamBadge.classList.remove("hidden");
    this.teamBadge.textContent = teamKey === "A" ? "🔴 Equipo Rojo" : "🔵 Equipo Azul";
  }

  setWeaponHud({ equippedWeapon, hasScope, isScoped }) {
    const hasWeapon = Boolean(equippedWeapon);
    this.shootBtn?.classList.toggle("hidden", !hasWeapon);
    this.dropBtn?.classList.toggle("hidden", !hasWeapon);
    this.scopeBtn?.classList.toggle("hidden", !(hasWeapon && hasScope));
    this.setScopeActive(Boolean(isScoped));
  }

  setScopeActive(active) {
    this.sniperScope?.classList.toggle("hidden", !active);
    this.crosshair?.classList.toggle("hidden", Boolean(active));
  }

  setPickupPrompt(weaponName) {
    if (!this.pickupPrompt || !this.nearbyWeaponName) return;
    if (weaponName) {
      this.nearbyWeaponName.textContent = weaponName;
      this.pickupPrompt.classList.remove("hidden");
    } else {
      this.pickupPrompt.classList.add("hidden");
    }
  }

  setLoserCornerMode(inLoserCorner, isSitting) {
    this.loserCornerHud?.classList.toggle("hidden", !inLoserCorner);
    this.shootBtn?.classList.toggle("hidden", Boolean(inLoserCorner));
    this.dropBtn?.classList.toggle("hidden", Boolean(inLoserCorner));
    this.scopeBtn?.classList.toggle("hidden", Boolean(inLoserCorner));

    if (this.sitBtn) {
      this.sitBtn.textContent = isSitting ? "🧍 Levantarse" : "🪑 Sentarse en banca";
    }
  }

  showCaineBanner(message, durationMs = 6000) {
    if (!this.caineBanner || !this.caineMessage) return;
    this.caineMessage.textContent = message;
    this.caineBanner.classList.remove("hidden");

    if (this.caineHideTimeout) {
      clearTimeout(this.caineHideTimeout);
    }
    this.caineHideTimeout = setTimeout(() => {
      this.caineBanner?.classList.add("hidden");
    }, durationMs);
  }

  setTeamModalVisible(visible) {
    this.teamModal?.classList.toggle("hidden", !visible);
  }

  renderTeamsRoster(playersObj) {
    if (!this.teamsRoster) return;
    const teamA = [];
    const teamB = [];
    const unassigned = [];

    for (const p of Object.values(playersObj || {})) {
      if (!p || p.online === false) continue;
      const charName = CHARACTER_CONFIGS[p.character]?.label || p.character || "";
      const label = `${p.name || "Jugador"} (${charName})`;
      if (p.team === "A") teamA.push(label);
      else if (p.team === "B") teamB.push(label);
      else unassigned.push(label);
    }

    this.teamsRoster.innerHTML = `
      <div><strong>🔴 Equipo Rojo:</strong> ${teamA.length ? teamA.join(", ") : "Nadie aún"}</div>
      <div><strong>🔵 Equipo Azul:</strong> ${teamB.length ? teamB.join(", ") : "Nadie aún"}</div>
      <div><strong>⚪ Sin elegir:</strong> ${unassigned.length ? unassigned.join(", ") : "Todos listos"}</div>
    `;
  }

  _bindEvents() {
    this.nameInput?.addEventListener("input", () => {
      this.setError("");
      this._validateEnterButton();
    });

    for (const btn of this.charButtons) {
      btn.addEventListener("click", () => {
        const key = btn.dataset.char;
        if (this.takenCharacters.has(key)) return;
        this.selectedCharacter = key;
        this.setError("");
        this.updateTakenCharacters(
          Object.fromEntries(
            Array.from(this.takenCharacters).map((c, idx) => [`taken_${idx}`, { character: c, online: true }])
          ),
          ""
        );
        this._validateEnterButton();
      });
    }

    this.enterBtn?.addEventListener("click", () => {
      const name = this.nameInput?.value.trim() || "";
      if (name.length < 2) {
        this.setError("Escribe un nombre de al menos 2 caracteres.");
        return;
      }
      if (!this.selectedCharacter) {
        this.setError("Selecciona un personaje para continuar.");
        return;
      }
      this._emit("onEnterCircus", {
        name,
        character: this.selectedCharacter
      });
    });

    this.fullscreenBtn?.addEventListener("click", () => {
      this._emit("onRequestFullscreen");
    });

    this.fsToggleBtn?.addEventListener("click", () => {
      this._emit("onRequestFullscreen");
    });

    this.callCaineBtn?.addEventListener("click", () => {
      this._emit("onCallCaine");
    });

    this.joinTeamA?.addEventListener("click", () => {
      this._emit("onChooseTeam", "A");
    });

    this.joinTeamB?.addEventListener("click", () => {
      this._emit("onChooseTeam", "B");
    });

    this.startMissionBtn?.addEventListener("click", () => {
      this._emit("onStartMission");
    });

    this.sitBtn?.addEventListener("click", () => {
      this._emit("onToggleSit");
    });
  }
}
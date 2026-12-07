import { CHARACTER_CONFIGS } from "./avatars.js";
import { WEAPON_CATALOG } from "./weapons.js";

export class UIManager {
  constructor() {
    // Pantallas
    this.setupScreen = document.getElementById("setup-screen");
    this.orientationOverlay = document.getElementById("orientation-overlay");
    this.hud = document.getElementById("hud");

    // Selección inicial
    this.nameInput = document.getElementById("player-name-input");
    this.charButtons = Array.from(document.querySelectorAll(".char-btn"));
    this.setupError = document.getElementById("setup-error");
    this.enterCircusBtn = document.getElementById("enter-circus-btn");

    // Orientación y pantalla completa
    this.fullscreenBtn = document.getElementById("fullscreen-btn");
    this.fsToggleBtn = document.getElementById("fs-toggle-btn");

    // HUD superior y estados
    this.hudCharBadge = document.getElementById("hud-char-badge");
    this.hudLives = document.getElementById("hud-lives");
    this.hudTeamBadge = document.getElementById("hud-team-badge");
    this.caineBanner = document.getElementById("caine-banner");
    this.caineMessage = document.getElementById("caine-message");
    this.callCaineBtn = document.getElementById("call-caine-btn");

    // Modal de equipos
    this.teamModal = document.getElementById("team-select-modal");
    this.joinTeamABtn = document.getElementById("join-team-a");
    this.joinTeamBBtn = document.getElementById("join-team-b");
    this.teamsRoster = document.getElementById("teams-roster");
    this.startMissionBtn = document.getElementById("start-mission-btn");

    // Loser Corner, Pickup y Mira
    this.loserCornerHud = document.getElementById("loser-corner-hud");
    this.sitBtn = document.getElementById("sit-btn");
    this.pickupPrompt = document.getElementById("pickup-prompt");
    this.nearbyWeaponName = document.getElementById("nearby-weapon-name");
    this.sniperScope = document.getElementById("sniper-scope");

    // Botones de combate
    this.dropBtn = document.getElementById("drop-btn");
    this.scopeBtn = document.getElementById("scope-btn");
    this.shootBtn = document.getElementById("shoot-btn");

    this.selectedChar = null;
    this.bannerTimer = null;

    this.handlers = {
      onSelectCharacter: () => {},
      onEnterCircus: () => {},
      onRequestFullscreen: () => {},
      onCallCaine: () => {},
      onChooseTeam: () => {},
      onStartMission: () => {},
      onToggleSit: () => {}
    };

    this._bindEvents();
  }

  on(eventName, fn) {
    if (this.handlers[eventName]) {
      this.handlers[eventName] = fn;
    }
  }

  setInitialName(name) {
    if (name && this.nameInput) {
      this.nameInput.value = name;
    }
    this._validateEnterButton();
  }

  getPlayerName() {
    return (this.nameInput?.value || "").trim();
  }

  setError(msg) {
    this.setupError.textContent = msg || "";
  }

  _validateEnterButton() {
    const hasName = this.getPlayerName().length >= 2;
    const hasChar = Boolean(this.selectedChar);
    this.enterCircusBtn.disabled = !(hasName && hasChar);
  }

  updateTakenCharacters(playersObj, localPlayerId) {
    const takenByChar = new Map();

    for (const [id, p] of Object.entries(playersObj || {})) {
      if (id === localPlayerId) continue;
      if (p && p.online !== false && p.character) {
        takenByChar.set(p.character, p.name || "Ocupado");
      }
    }

    for (const btn of this.charButtons) {
      const charKey = btn.dataset.char;
      const statusEl = btn.querySelector(".char-status");
      const takenOwner = takenByChar.get(charKey);

      if (takenOwner) {
        btn.classList.add("taken");
        btn.disabled = true;
        statusEl.textContent = `Ocupado (${takenOwner})`;
        if (this.selectedChar === charKey) {
          this.selectedChar = null;
          btn.classList.remove("selected");
        }
      } else {
        btn.classList.remove("taken");
        btn.disabled = false;
        statusEl.textContent = "Disponible";
      }
    }

    this._validateEnterButton();
  }

  showOrientationOverlay() {
    this.setupScreen.classList.remove("active");
    this.orientationOverlay.classList.add("active");
  }

  showGameplayHud() {
    this.setupScreen.classList.remove("active");
    this.orientationOverlay.classList.remove("active");
    this.hud.classList.remove("hidden");
  }

  isLandscape() {
    return window.innerWidth >= window.innerHeight;
  }

  updateHudStats({ character, lives, team, inLoserCorner }) {
    const cfg = CHARACTER_CONFIGS[character];
    this.hudCharBadge.textContent = cfg ? cfg.name : character;

    const safeLives = Math.max(0, Math.min(3, lives ?? 3));
    this.hudLives.textContent = "❤️".repeat(safeLives) + "🖤".repeat(3 - safeLives);

    if (team) {
      this.hudTeamBadge.classList.remove("hidden");
      this.hudTeamBadge.textContent = team === "A" ? "Equipo Rojo" : "Equipo Azul";
    } else {
      this.hudTeamBadge.classList.add("hidden");
    }

    if (inLoserCorner) {
      this.loserCornerHud.classList.remove("hidden");
    } else {
      this.loserCornerHud.classList.add("hidden");
    }
  }

  updateWeaponButtons(weaponId, isScoped = false) {
    if (!weaponId) {
      this.shootBtn.classList.add("hidden");
      this.dropBtn.classList.add("hidden");
      this.scopeBtn.classList.add("hidden");
      this.setSniperOverlay(false);
      return;
    }

    this.shootBtn.classList.remove("hidden");
    this.dropBtn.classList.remove("hidden");

    const cfg = WEAPON_CATALOG[weaponId];
    if (cfg?.hasScope) {
      this.scopeBtn.classList.remove("hidden");
      this.scopeBtn.textContent = isScoped ? "🔍 Salir" : "🔍 Mira";
    } else {
      this.scopeBtn.classList.add("hidden");
      this.setSniperOverlay(false);
    }
  }

  setSniperOverlay(active) {
    if (active) {
      this.sniperScope.classList.remove("hidden");
    } else {
      this.sniperScope.classList.add("hidden");
    }
  }

  setPickupPrompt(weaponName) {
    if (weaponName) {
      this.pickupPrompt.classList.remove("hidden");
      this.nearbyWeaponName.textContent = weaponName;
    } else {
      this.pickupPrompt.classList.add("hidden");
    }
  }

  showBanner(text, duration = 3000) {
    if (!text) return;
    this.caineMessage.textContent = text;
    this.caineBanner.classList.remove("hidden");

    if (this.bannerTimer) {
      clearTimeout(this.bannerTimer);
    }
    this.bannerTimer = setTimeout(() => {
      this.caineBanner.classList.add("hidden");
    }, duration);
  }

  setTeamModalVisible(visible) {
    if (visible) {
      this.teamModal.classList.remove("hidden");
    } else {
      this.teamModal.classList.add("hidden");
    }
  }

  updateTeamsRoster(playersObj) {
    const list = Object.values(playersObj || {}).filter((p) => p && p.online !== false);
    const teamA = list.filter((p) => p.team === "A").map((p) => p.name);
    const teamB = list.filter((p) => p.team === "B").map((p) => p.name);
    const unassigned = list.filter((p) => !p.team).map((p) => p.name);

    this.teamsRoster.innerHTML = `
      <div><strong>🔴 Equipo Rojo:</strong> ${teamA.length ? teamA.join(", ") : "Nadie aún"}</div>
      <div><strong>🔵 Equipo Azul:</strong> ${teamB.length ? teamB.join(", ") : "Nadie aún"}</div>
      <div><strong>⚪ Sin equipo:</strong> ${unassigned.length ? unassigned.join(", ") : "Todos listos"}</div>
    `;
  }

  _bindEvents() {
    this.nameInput.addEventListener("input", () => {
      this.setError("");
      this._validateEnterButton();
    });

    for (const btn of this.charButtons) {
      btn.addEventListener("click", () => {
        if (btn.disabled || btn.classList.contains("taken")) return;

        for (const other of this.charButtons) {
          other.classList.remove("selected");
        }
        btn.classList.add("selected");
        this.selectedChar = btn.dataset.char;
        this.setError("");
        this._validateEnterButton();
        this.handlers.onSelectCharacter(this.selectedChar);
      });
    }

    this.enterCircusBtn.addEventListener("click", () => {
      const name = this.getPlayerName();
      if (name.length < 2) {
        this.setError("Escribe un nombre de al menos 2 letras.");
        return;
      }
      if (!this.selectedChar) {
        this.setError("Selecciona un personaje disponible.");
        return;
      }
      this.handlers.onEnterCircus({ name, character: this.selectedChar });
    });

    this.fullscreenBtn.addEventListener("click", () => {
      this.handlers.onRequestFullscreen();
    });

    this.fsToggleBtn.addEventListener("click", () => {
      this.handlers.onRequestFullscreen();
    });

    this.callCaineBtn.addEventListener("click", () => {
      this.handlers.onCallCaine();
    });

    this.joinTeamABtn.addEventListener("click", () => {
      this.handlers.onChooseTeam("A");
    });

    this.joinTeamBBtn.addEventListener("click", () => {
      this.handlers.onChooseTeam("B");
    });

    this.startMissionBtn.addEventListener("click", () => {
      this.handlers.onStartMission();
    });

    this.sitBtn.addEventListener("click", () => {
      this.handlers.onToggleSit();
    });
  }
}
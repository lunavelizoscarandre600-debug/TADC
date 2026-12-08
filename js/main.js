import { SceneManager } from "./scene.js";
import { CircusMap } from "./circus-map.js";
import { AvatarManager } from "./avatars.js";
import { FirstPersonView } from "./first-person.js";
import { WeaponSystem } from "./weapons.js";
import { TouchControls } from "./controls.js";
import { GameLogic } from "./game-logic.js";
import { UIManager } from "./ui.js";
import {
  getOrCreatePlayerId,
  getSavedPlayerName,
  savePlayerName,
  listenToPlayers,
  listenToRoomState,
  listenToShots,
  registerPlayerInRoom
} from "./network.js";

const playerId = getOrCreatePlayerId();
const ui = new UIManager();
ui.setInitialName(getSavedPlayerName());

const sceneManager = new SceneManager("game-container");
const circusMap = new CircusMap(sceneManager.scene);
const avatarManager = new AvatarManager(sceneManager.scene);
const firstPersonView = new FirstPersonView(sceneManager.scene, sceneManager.camera);
const weaponSystem = new WeaponSystem(sceneManager.scene);
const controls = new TouchControls();

let gameLogic = null;
let latestPlayers = {};
let enteredCircus = false;

async function requestLandscapeFullscreen() {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen();
    }
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock("landscape").catch(() => {});
    }
  } catch (_) {
    // Algunos navegadores móviles restringen el bloqueo de orientación
  }

  ui.showGameplayHud();
}

ui.on("onEnterCircus", async ({ name, character }) => {
  try {
    const onlineCount = Object.values(latestPlayers).filter(
      (p) => p && p.online !== false && p.id !== playerId
    ).length;

    if (onlineCount >= 6) {
      ui.setError("La carpa ya alcanzó el máximo de 6 jugadores.");
      return;
    }

    const alreadyTaken = Object.values(latestPlayers).some(
      (p) => p && p.online !== false && p.id !== playerId && p.character === character
    );
    if (alreadyTaken) {
      ui.setError("Ese personaje acaba de ser elegido por otro jugador.");
      return;
    }

    savePlayerName(name);
    const savedPlayer = await registerPlayerInRoom(playerId, { name, character });

    gameLogic = new GameLogic({
      playerId,
      playerName: name,
      character,
      sceneManager,
      circusMap,
      avatarManager,
      firstPersonView,
      weaponSystem,
      controls,
      ui
    });

    gameLogic.initFromSavedState(savedPlayer);
    gameLogic.onPlayersUpdated(latestPlayers);
    enteredCircus = true;

    ui.showOrientationOverlay();
  } catch (err) {
    console.error(err);
    ui.setError("No se pudo iniciar la sala local.");
  }
});

ui.on("onRequestFullscreen", () => {
  requestLandscapeFullscreen();
});

ui.on("onCallCaine", () => {
  gameLogic?.callCaine();
});

ui.on("onChooseTeam", (teamKey) => {
  gameLogic?.chooseTeam(teamKey);
});

ui.on("onStartMission", () => {
  gameLogic?.startTeamCombat();
});

ui.on("onToggleSit", () => {
  gameLogic?.toggleSit();
});

listenToPlayers((playersObj) => {
  latestPlayers = playersObj;
  ui.updateTakenCharacters(latestPlayers, playerId);

  if (enteredCircus && gameLogic) {
    gameLogic.onPlayersUpdated(latestPlayers);
  }
});

listenToRoomState((state) => {
  if (enteredCircus && gameLogic) {
    gameLogic.onRoomStateChanged(state);
  }
});

listenToShots((shotsObj) => {
  if (enteredCircus && gameLogic) {
    gameLogic.onIncomingShots(shotsObj);
  }
});

sceneManager.render2DFallback = () => {
  sceneManager.fallback2D?.render({
    pos: gameLogic ? gameLogic.pos : { x: 0, z: 12 },
    yaw: gameLogic ? gameLogic.yaw : 0,
    character: gameLogic ? gameLogic.character : "pomni",
    inLoserCorner: gameLogic ? gameLogic.inLoserCorner : false,
    remotePlayers: latestPlayers,
    localPlayerId: playerId,
    weapon: gameLogic ? gameLogic.equippedWeapon : null,
    caineActive: Boolean(gameLogic?.avatarManager?.caineGroup?.visible)
  });
};

sceneManager.onUpdate((dt) => {
  const elapsed = sceneManager.clock.elapsedTime;
  if (enteredCircus && gameLogic) {
    gameLogic.update(dt, elapsed);
  } else {
    circusMap.update(dt);
    avatarManager.update(dt, elapsed);
  }
});

sceneManager.startLoop();
const PLAYER_ID_KEY = "tadc_local_player_id";
const PLAYER_NAME_KEY = "tadc_local_player_name";

const localPlayers = {};
let localRoomState = {
  missionPhase: "idle",
  caineCall: null
};
const localShots = {};

const playerListeners = new Set();
const roomStateListeners = new Set();
const shotListeners = new Set();

function notifyPlayers() {
  const snapshot = structuredClone(localPlayers);
  for (const fn of playerListeners) {
    fn(snapshot);
  }
}

function notifyRoomState() {
  const snapshot = structuredClone(localRoomState);
  for (const fn of roomStateListeners) {
    fn(snapshot);
  }
}

function notifyShots() {
  const snapshot = structuredClone(localShots);
  for (const fn of shotListeners) {
    fn(snapshot);
  }
}

export function getOrCreatePlayerId() {
  let id = localStorage.getItem(PLAYER_ID_KEY);
  if (!id) {
    id = "local_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(PLAYER_ID_KEY, id);
  }
  return id;
}

export function getSavedPlayerName() {
  return localStorage.getItem(PLAYER_NAME_KEY) || "";
}

export function savePlayerName(name) {
  localStorage.setItem(PLAYER_NAME_KEY, name.trim());
}

export async function registerPlayerInRoom(playerId, { name, character }) {
  const existing = localPlayers[playerId];
  const record = {
    id: playerId,
    name: name.trim(),
    character,
    pos: existing?.pos || { x: 0, y: 0, z: 12 },
    yaw: existing?.yaw ?? 0,
    lives: typeof existing?.lives === "number" ? existing.lives : 3,
    team: existing?.team || null,
    weapon: existing?.weapon || null,
    inLoserCorner: Boolean(existing?.inLoserCorner),
    isSitting: Boolean(existing?.isSitting),
    online: true,
    updatedAt: Date.now()
  };

  localPlayers[playerId] = record;
  notifyPlayers();
  return structuredClone(record);
}

export function updatePlayerState(playerId, partialState) {
  if (!playerId) return;
  localPlayers[playerId] = {
    ...(localPlayers[playerId] || { id: playerId }),
    ...partialState,
    online: true,
    updatedAt: Date.now()
  };
  notifyPlayers();
}

export function selectPlayerTeam(playerId, teamKey) {
  if (!playerId || !localPlayers[playerId]) return;
  localPlayers[playerId].team = teamKey;
  localPlayers[playerId].updatedAt = Date.now();
  notifyPlayers();
}

export function sendShotEvent(shotPayload) {
  const shotId = `shot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  localShots[shotId] = {
    ...shotPayload,
    createdAt: Date.now()
  };
  notifyShots();
}

export function triggerCaineCall(callerName) {
  localRoomState.caineCall = {
    callerName,
    message: `${callerName} ha llamado a ¡CAINE!`,
    triggeredAt: Date.now()
  };
  localRoomState.missionPhase = "choosing_teams";
  notifyRoomState();
}

export function startTeamMission() {
  localRoomState.missionPhase = "combat";
  localRoomState.startedAt = Date.now();
  notifyRoomState();
}

export function listenToPlayers(callback) {
  playerListeners.add(callback);
  callback(structuredClone(localPlayers));
  return () => playerListeners.delete(callback);
}

export function listenToRoomState(callback) {
  roomStateListeners.add(callback);
  callback(structuredClone(localRoomState));
  return () => roomStateListeners.delete(callback);
}

export function listenToShots(callback) {
  shotListeners.add(callback);
  callback(structuredClone(localShots));
  return () => shotListeners.delete(callback);
}
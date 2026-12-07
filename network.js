const localPlayers = {};
let localRoomState = {
  phase: "lobby",
  caineActive: false,
  caineMessage: ""
};
let localShots = {};

const playersListeners = new Set();
const stateListeners = new Set();
const shotsListeners = new Set();

function notifyPlayers() {
  const snapshot = JSON.parse(JSON.stringify(localPlayers));
  for (const cb of playersListeners) cb(snapshot);
}

function notifyState() {
  const snapshot = JSON.parse(JSON.stringify(localRoomState));
  for (const cb of stateListeners) cb(snapshot);
}

function notifyShots() {
  const snapshot = JSON.parse(JSON.stringify(localShots));
  for (const cb of shotsListeners) cb(snapshot);
}

export function getOrCreatePlayerId() {
  let id = localStorage.getItem("tadc_player_id");
  if (!id) {
    id = "local_" + Math.random().toString(36).substring(2, 10);
    localStorage.setItem("tadc_player_id", id);
  }
  return id;
}

export function getSavedPlayerName() {
  return localStorage.getItem("tadc_player_name") || "";
}

export function savePlayerName(name) {
  localStorage.setItem("tadc_player_name", name.trim());
}

export function listenToPlayers(callback) {
  playersListeners.add(callback);
  callback(JSON.parse(JSON.stringify(localPlayers)));
  return () => playersListeners.delete(callback);
}

export function listenToRoomState(callback) {
  stateListeners.add(callback);
  callback(JSON.parse(JSON.stringify(localRoomState)));
  return () => stateListeners.delete(callback);
}

export function listenToShots(callback) {
  shotsListeners.add(callback);
  callback(JSON.parse(JSON.stringify(localShots)));
  return () => shotsListeners.delete(callback);
}

export async function getExistingPlayer(playerId) {
  return localPlayers[playerId] ? JSON.parse(JSON.stringify(localPlayers[playerId])) : null;
}

export async function registerPlayerInRoom(playerId, data) {
  const existing = localPlayers[playerId];

  const payload = {
    id: playerId,
    name: data.name,
    character: data.character,
    online: true,
    team: existing?.team ?? null,
    lives: existing?.lives ?? 3,
    weapon: existing?.weapon ?? null,
    sitting: existing?.sitting ?? false,
    inLoserCorner: existing?.inLoserCorner ?? false,
    pos: existing?.pos ?? { x: 0, y: 1.7, z: 12 },
    rot: existing?.rot ?? { yaw: 0, pitch: 0 },
    updatedAt: Date.now()
  };

  localPlayers[playerId] = payload;
  notifyPlayers();
  return JSON.parse(JSON.stringify(payload));
}

export function syncPlayerTransform(playerId, pos, rot, sitting = false) {
  if (!playerId || !localPlayers[playerId]) return;
  localPlayers[playerId] = {
    ...localPlayers[playerId],
    pos,
    rot,
    sitting,
    online: true,
    updatedAt: Date.now()
  };
}

export function updatePlayerField(playerId, fields) {
  if (!playerId || !localPlayers[playerId]) return Promise.resolve();
  localPlayers[playerId] = {
    ...localPlayers[playerId],
    ...fields,
    updatedAt: Date.now()
  };
  notifyPlayers();
  return Promise.resolve();
}

export function updateRoomState(fields) {
  localRoomState = {
    ...localRoomState,
    ...fields,
    updatedAt: Date.now()
  };
  notifyState();
  return Promise.resolve();
}

export function sendShotEvent(shotId, shotData) {
  localShots[shotId] = {
    ...shotData,
    timestamp: Date.now()
  };
  notifyShots();
  return Promise.resolve();
}
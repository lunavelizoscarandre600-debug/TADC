import { CHARACTER_CONFIGS } from "./avatars.js";

export class Fallback2DRenderer {
  constructor(containerId = "game-container") {
    this.container = document.getElementById(containerId);
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d");

    if (this.container) {
      this.container.innerHTML = "";
      this.container.appendChild(this.canvas);
    }

    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  render({
    pos = { x: 0, z: 12 },
    yaw = 0,
    character = "pomni",
    inLoserCorner = false,
    remotePlayers = {},
    localPlayerId = "",
    weapon = null,
    caineActive = false
  }) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = inLoserCorner ? "#241d3b" : "#1b0b38";
    ctx.fillRect(0, 0, w, h);

    const scale = Math.min(w, h) / 72;
    const centerX = w / 2;
    const centerY = h / 2;

    ctx.save();
    ctx.translate(centerX, centerY);

    if (inLoserCorner) {
      // Cuarto del Loser Corner (centrado alrededor de x:80, z:0)
      const roomSize = 14 * scale;
      const offsetX = (80 - pos.x) * scale;
      const offsetY = (0 - pos.z) * scale;

      ctx.fillStyle = "#3d345b";
      ctx.fillRect(offsetX - roomSize / 2, offsetY - roomSize / 2, roomSize, roomSize);

      ctx.strokeStyle = "#ff4d6d";
      ctx.lineWidth = 3;
      ctx.strokeRect(offsetX - roomSize / 2, offsetY - roomSize / 2, roomSize, roomSize);

      // Banca roja
      ctx.fillStyle = "#ef476f";
      ctx.fillRect(offsetX - 4 * scale, offsetY - 4.6 * scale, 8 * scale, 1.2 * scale);

      ctx.fillStyle = "#ffd166";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("LOSER CORNER", offsetX, offsetY - roomSize / 2 - 8);
    } else {
      // Carpa principal del circo
      const tentRadius = 34 * scale;
      const offsetX = -pos.x * scale;
      const offsetY = -pos.z * scale;

      ctx.fillStyle = "#2b2d42";
      ctx.beginPath();
      ctx.arc(offsetX, offsetY, tentRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#ffbe0b";
      ctx.lineWidth = 4;
      ctx.stroke();

      // Pista central roja
      ctx.fillStyle = "#d90429";
      ctx.beginPath();
      ctx.arc(offsetX, offsetY, 8.5 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Coberturas
      const blocks = [
        { x: -7, z: -5, w: 2.6, d: 2.6, c: "#00bbf9" },
        { x: 7, z: -5, w: 2.6, d: 2.6, c: "#f15bb5" },
        { x: -7, z: 6, w: 2.6, d: 2.6, c: "#9b5de5" },
        { x: 7, z: 6, w: 2.6, d: 2.6, c: "#06d6a0" },
        { x: 0, z: -12, w: 4.2, d: 1.8, c: "#ffbe0b" },
        { x: 0, z: 12, w: 4.2, d: 1.8, c: "#e63946" }
      ];

      for (const b of blocks) {
        ctx.fillStyle = b.c;
        ctx.fillRect(
          offsetX + (b.x - b.w / 2) * scale,
          offsetY + (b.z - b.d / 2) * scale,
          b.w * scale,
          b.d * scale
        );
      }
    }

    // Otros jugadores
    for (const [id, p] of Object.entries(remotePlayers || {})) {
      if (id === localPlayerId || !p || p.online === false) continue;
      const px = ((p.pos?.x ?? 0) - pos.x) * scale;
      const py = ((p.pos?.z ?? 0) - pos.z) * scale;
      const cfg = CHARACTER_CONFIGS[p.character] || CHARACTER_CONFIGS.pomni;

      ctx.fillStyle = "#" + cfg.primary.toString(16).padStart(6, "0");
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.name || "Jugador", px, py - 11);
    }

    // Caine si está activo
    if (caineActive && !inLoserCorner) {
      const cx = (0 - pos.x) * scale;
      const cy = (-6 - pos.z) * scale;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#d90429";
      ctx.fillRect(cx - 7, cy - 13, 14, 5);
    }

    // Jugador local en el centro mirando hacia arriba en el radar
    ctx.rotate(-yaw);
    const myCfg = CHARACTER_CONFIGS[character] || CHARACTER_CONFIGS.pomni;
    ctx.fillStyle = "#" + myCfg.accent.toString(16).padStart(6, "0");
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();

    // Dirección de mira
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -16);
    ctx.stroke();

    ctx.restore();

    // Indicador de modo 2D y arma equipada
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(
      `Modo 2D (sin WebGL) | Arma: ${weapon || "Ninguna"}`,
      16,
      h - 18
    );
  }
}
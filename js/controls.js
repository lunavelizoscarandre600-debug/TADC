export class TouchControls {
  constructor() {
    this.joystickZone = document.getElementById("joystick-zone");
    this.joystickBase = document.getElementById("joystick-base");
    this.joystickStick = document.getElementById("joystick-stick");
    this.lookZone = document.getElementById("look-zone");

    this.jumpBtn = document.getElementById("jump-btn");
    this.interactBtn = document.getElementById("interact-btn");
    this.dropBtn = document.getElementById("drop-btn");
    this.scopeBtn = document.getElementById("scope-btn");
    this.shootBtn = document.getElementById("shoot-btn");

    this.moveVector = { x: 0, y: 0 }; // x: izquierda/derecha, y: adelante/atrás
    this.lookDelta = { x: 0, y: 0 };

    this.joystickTouchId = null;
    this.lookTouchId = null;
    this.lastLookPos = { x: 0, y: 0 };

    this.jumpPressed = false;
    this.shootHeld = false;
    this.onInteract = null;
    this.onDrop = null;
    this.onToggleScope = null;
    this.onShoot = null;

    this._bindJoystick();
    this._bindLookZone();
    this._bindActionButtons();
    this._bindKeyboardFallback();
  }

  _bindJoystick() {
    if (!this.joystickZone || !this.joystickStick) return;
    const maxRadius = 42;

    const resetStick = () => {
      this.joystickTouchId = null;
      this.moveVector.x = 0;
      this.moveVector.y = 0;
      this.joystickStick.style.transform = "translate(-50%, -50%)";
    };

    const updateStick = (clientX, clientY) => {
      const rect = this.joystickZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }

      this.joystickStick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this.moveVector.x = dx / maxRadius;
      this.moveVector.y = -dy / maxRadius; // arriba es adelante (+1)
    };

    this.joystickZone.addEventListener("touchstart", (e) => {
      if (this.joystickTouchId !== null) return;
      const touch = e.changedTouches[0];
      if (!touch) return;
      this.joystickTouchId = touch.identifier;
      updateStick(touch.clientX, touch.clientY);
    }, { passive: true });

    this.joystickZone.addEventListener("touchmove", (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === this.joystickTouchId) {
          updateStick(touch.clientX, touch.clientY);
          break;
        }
      }
    }, { passive: true });

    const endJoystick = (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === this.joystickTouchId) {
          resetStick();
          break;
        }
      }
    };

    this.joystickZone.addEventListener("touchend", endJoystick, { passive: true });
    this.joystickZone.addEventListener("touchcancel", endJoystick, { passive: true });
  }

  _bindLookZone() {
    if (!this.lookZone) return;
    const sensitivity = 0.0055;

    this.lookZone.addEventListener("touchstart", (e) => {
      if (this.lookTouchId !== null) return;
      const touch = e.changedTouches[0];
      if (!touch) return;
      this.lookTouchId = touch.identifier;
      this.lastLookPos = { x: touch.clientX, y: touch.clientY };
    }, { passive: true });

    this.lookZone.addEventListener("touchmove", (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === this.lookTouchId) {
          const dx = touch.clientX - this.lastLookPos.x;
          const dy = touch.clientY - this.lastLookPos.y;
          this.lastLookPos = { x: touch.clientX, y: touch.clientY };

          this.lookDelta.x -= dx * sensitivity;
          this.lookDelta.y -= dy * sensitivity;
          break;
        }
      }
    }, { passive: true });

    const endLook = (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === this.lookTouchId) {
          this.lookTouchId = null;
          break;
        }
      }
    };

    this.lookZone.addEventListener("touchend", endLook, { passive: true });
    this.lookZone.addEventListener("touchcancel", endLook, { passive: true });
  }

  _bindActionButtons() {
    this.jumpBtn?.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.jumpPressed = true;
    });
    this.jumpBtn?.addEventListener("mousedown", () => {
      this.jumpPressed = true;
    });

    this.interactBtn?.addEventListener("click", () => {
      this.onInteract?.();
    });

    this.dropBtn?.addEventListener("click", () => {
      this.onDrop?.();
    });

    this.scopeBtn?.addEventListener("click", () => {
      this.onToggleScope?.();
    });

    this.shootBtn?.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.shootHeld = true;
      this.onShoot?.();
    });
    this.shootBtn?.addEventListener("touchend", () => {
      this.shootHeld = false;
    });
    this.shootBtn?.addEventListener("mousedown", () => {
      this.shootHeld = true;
      this.onShoot?.();
    });
    window.addEventListener("mouseup", () => {
      this.shootHeld = false;
    });
  }

  _bindKeyboardFallback() {
    const keys = new Set();
    const syncKeys = () => {
      let x = 0;
      let y = 0;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) x -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) x += 1;
      if (keys.has("KeyW") || keys.has("ArrowUp")) y += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) y -= 1;
      this.moveVector.x = x;
      this.moveVector.y = y;
    };

    window.addEventListener("keydown", (e) => {
      if (document.activeElement?.tagName === "INPUT") return;
      keys.add(e.code);
      if (e.code === "Space") this.jumpPressed = true;
      if (e.code === "KeyE") this.onInteract?.();
      if (e.code === "KeyG") this.onDrop?.();
      if (e.code === "KeyF") this.onShoot?.();
      syncKeys();
    });

    window.addEventListener("keyup", (e) => {
      keys.delete(e.code);
      syncKeys();
    });
  }

  consumeJump() {
    const val = this.jumpPressed;
    this.jumpPressed = false;
    return val;
  }

  consumeLookDelta() {
    const out = { x: this.lookDelta.x, y: this.lookDelta.y };
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    return out;
  }
}
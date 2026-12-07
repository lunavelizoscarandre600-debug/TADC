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

    this.moveVector = { x: 0, z: 0 }; // x: derecha/izquierda, z: adelante/atrás
    this.lookDelta = { yaw: 0, pitch: 0 };
    this.isShooting = false;

    this.joystickTouchId = null;
    this.lookTouchId = null;
    this.lastLookPos = { x: 0, y: 0 };
    this.maxStickRadius = 38;

    this.callbacks = {
      onJump: () => {},
      onInteract: () => {},
      onDrop: () => {},
      onToggleScope: () => {},
      onShootStart: () => {},
      onShootEnd: () => {}
    };

    this._bindJoystick();
    this._bindLook();
    this._bindActionButtons();
  }

  on(eventName, fn) {
    if (this.callbacks[eventName]) {
      this.callbacks[eventName] = fn;
    }
  }

  consumeLookDelta() {
    const dx = this.lookDelta.yaw;
    const dy = this.lookDelta.pitch;
    this.lookDelta.yaw = 0;
    this.lookDelta.pitch = 0;
    return { yaw: dx, pitch: dy };
  }

  _bindJoystick() {
    this.joystickZone.addEventListener(
      "touchstart",
      (e) => {
        e.preventDefault();
        for (const touch of e.changedTouches) {
          if (this.joystickTouchId === null) {
            this.joystickTouchId = touch.identifier;
            this._updateJoystick(touch.clientX, touch.clientY);
          }
        }
      },
      { passive: false }
    );

    this.joystickZone.addEventListener(
      "touchmove",
      (e) => {
        e.preventDefault();
        for (const touch of e.changedTouches) {
          if (touch.identifier === this.joystickTouchId) {
            this._updateJoystick(touch.clientX, touch.clientY);
          }
        }
      },
      { passive: false }
    );

    const endJoystick = (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === this.joystickTouchId) {
          this.joystickTouchId = null;
          this.moveVector.x = 0;
          this.moveVector.z = 0;
          this.joystickStick.style.transform = "translate(-50%, -50%)";
        }
      }
    };

    this.joystickZone.addEventListener("touchend", endJoystick);
    this.joystickZone.addEventListener("touchcancel", endJoystick);
  }

  _updateJoystick(clientX, clientY) {
    const rect = this.joystickBase.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const dist = Math.hypot(dx, dy);

    if (dist > this.maxStickRadius) {
      dx = (dx / dist) * this.maxStickRadius;
      dy = (dy / dist) * this.maxStickRadius;
    }

    this.joystickStick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;

    // Normalizar (-1 a 1). En adelante, dy negativo -> moveVector.z positivo hacia adelante
    this.moveVector.x = dx / this.maxStickRadius;
    this.moveVector.z = -dy / this.maxStickRadius;
  }

  _bindLook() {
    const sensitivity = 0.0052;

    this.lookZone.addEventListener(
      "touchstart",
      (e) => {
        e.preventDefault();
        for (const touch of e.changedTouches) {
          if (this.lookTouchId === null) {
            this.lookTouchId = touch.identifier;
            this.lastLookPos.x = touch.clientX;
            this.lastLookPos.y = touch.clientY;
          }
        }
      },
      { passive: false }
    );

    this.lookZone.addEventListener(
      "touchmove",
      (e) => {
        e.preventDefault();
        for (const touch of e.changedTouches) {
          if (touch.identifier === this.lookTouchId) {
            const dx = touch.clientX - this.lastLookPos.x;
            const dy = touch.clientY - this.lastLookPos.y;
            this.lastLookPos.x = touch.clientX;
            this.lastLookPos.y = touch.clientY;

            this.lookDelta.yaw -= dx * sensitivity;
            this.lookDelta.pitch -= dy * sensitivity;
          }
        }
      },
      { passive: false }
    );

    const endLook = (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === this.lookTouchId) {
          this.lookTouchId = null;
        }
      }
    };

    this.lookZone.addEventListener("touchend", endLook);
    this.lookZone.addEventListener("touchcancel", endLook);
  }

  _bindActionButtons() {
    this.jumpBtn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.callbacks.onJump();
    });

    this.interactBtn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.callbacks.onInteract();
    });

    this.dropBtn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.callbacks.onDrop();
    });

    this.scopeBtn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.callbacks.onToggleScope();
    });

    this.shootBtn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.isShooting = true;
      this.callbacks.onShootStart();
    });

    const stopShooting = (e) => {
      e.preventDefault();
      this.isShooting = false;
      this.callbacks.onShootEnd();
    };

    this.shootBtn.addEventListener("touchend", stopShooting);
    this.shootBtn.addEventListener("touchcancel", stopShooting);
  }
}
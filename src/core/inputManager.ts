import * as THREE from 'three';
import { GAME_CONFIG } from '../config/gameConfig';

export interface InputState {
  keys: Set<string>;
  getCameraAngles: () => { yaw: number; pitch: number };
}

export function createInputManager(
  domElement: HTMLElement,
  onRestartRequested?: () => void
): InputState {
  const keys = new Set<string>();

  let camYaw: number = GAME_CONFIG.camera.initialYaw;
  let camPitch: number = GAME_CONFIG.camera.initialPitch;

  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code === 'KeyR' && onRestartRequested) {
      onRestartRequested();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  domElement.addEventListener('click', () => {
    if (document.pointerLockElement !== domElement) {
      domElement.requestPointerLock();
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== domElement) return;

    camYaw -= e.movementX * GAME_CONFIG.camera.pointerSensitivity;
    camPitch = THREE.MathUtils.clamp(
      camPitch + e.movementY * GAME_CONFIG.camera.pointerSensitivity,
      GAME_CONFIG.camera.minPitch,
      GAME_CONFIG.camera.maxPitch
    );
  });

  const restartBtn = document.createElement('button');
  restartBtn.textContent = '↻';
  restartBtn.title = 'Restart (R)';
  restartBtn.style.cssText = `
    position: fixed;
    top: 16px;
    right: 16px;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: 2px solid rgba(248, 250, 252, 0.35);
    background: rgba(15, 23, 42, 0.7);
    color: #f8fafc;
    font: 700 20px/1 system-ui, sans-serif;
    cursor: pointer;
    touch-action: none;
    z-index: 15;
  `;
  restartBtn.addEventListener('click', () => {
    onRestartRequested?.();
  });
  restartBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    onRestartRequested?.();
  });
  document.body.appendChild(restartBtn);

  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (isTouchDevice) {
    const joyBase = document.createElement('div');
    joyBase.style.cssText = `
      position: fixed;
      bottom: 24px;
      left: 24px;
      width: 110px;
      height: 110px;
      border-radius: 50%;
      background: rgba(15, 23, 42, 0.45);
      border: 2px solid rgba(248, 250, 252, 0.35);
      touch-action: none;
      z-index: 15;
    `;

    const joyKnob = document.createElement('div');
    joyKnob.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      width: 46px;
      height: 46px;
      margin: -23px 0 0 -23px;
      border-radius: 50%;
      background: rgba(56, 189, 248, 0.8);
      pointer-events: none;
    `;
    joyBase.appendChild(joyKnob);
    document.body.appendChild(joyBase);

    const jumpBtn = document.createElement('button');
    jumpBtn.textContent = 'JUMP';
    jumpBtn.style.cssText = `
      position: fixed;
      bottom: 34px;
      right: 28px;
      width: 76px;
      height: 76px;
      border-radius: 50%;
      border: 2px solid rgba(248, 250, 252, 0.45);
      background: rgba(251, 146, 60, 0.75);
      color: #0f172a;
      font: 700 14px/1 system-ui, sans-serif;
      touch-action: none;
      z-index: 15;
    `;
    document.body.appendChild(jumpBtn);

    let joyTouchId: number | null = null;
    let joyTurn = 0;
    const maxRadius = 38;

    const clearMoveKeys = () => {
      keys.delete('KeyW');
      keys.delete('KeyS');
      keys.delete('KeyA');
      keys.delete('KeyD');
    };

    const updateJoystick = (clientX: number, clientY: number) => {
      const rect = joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;

      clearMoveKeys();
      if (dy < -12) keys.add('KeyW');
      if (dy > 12) keys.add('KeyS');
      joyTurn = Math.abs(dx) > 8 ? dx / maxRadius : 0;
    };

    function tickJoystickTurn() {
      if (joyTurn !== 0) {
        camYaw -= joyTurn * 0.045;
      }
      requestAnimationFrame(tickJoystickTurn);
    }
    requestAnimationFrame(tickJoystickTurn);

    joyBase.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (joyTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        joyTouchId = t.identifier;
        updateJoystick(t.clientX, t.clientY);
      }
    });

    joyBase.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === joyTouchId) {
          updateJoystick(t.clientX, t.clientY);
        }
      }
    });

    const endJoystick = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === joyTouchId) {
          joyTouchId = null;
          joyTurn = 0;
          joyKnob.style.transform = 'translate(0px, 0px)';
          clearMoveKeys();
        }
      }
    };
    joyBase.addEventListener('touchend', endJoystick);
    joyBase.addEventListener('touchcancel', endJoystick);

    jumpBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      keys.add('Space');
    });
    const endJump = (e: TouchEvent) => {
      e.preventDefault();
      keys.delete('Space');
    };
    jumpBtn.addEventListener('touchend', endJump);
    jumpBtn.addEventListener('touchcancel', endJump);

    let camTouchId: number | null = null;
    let lastCamX = 0;
    let lastCamY = 0;

    domElement.addEventListener('touchstart', (e) => {
      if (camTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        camTouchId = t.identifier;
        lastCamX = t.clientX;
        lastCamY = t.clientY;
      }
    });

    domElement.addEventListener('touchmove', (e) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === camTouchId) {
          const dx = t.clientX - lastCamX;
          const dy = t.clientY - lastCamY;
          lastCamX = t.clientX;
          lastCamY = t.clientY;

          camYaw -= dx * GAME_CONFIG.camera.pointerSensitivity * 1.5;
          camPitch = THREE.MathUtils.clamp(
            camPitch + dy * GAME_CONFIG.camera.pointerSensitivity * 1.5,
            GAME_CONFIG.camera.minPitch,
            GAME_CONFIG.camera.maxPitch
          );
        }
      }
    });

    const endCamTouch = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === camTouchId) {
          camTouchId = null;
        }
      }
    };
    domElement.addEventListener('touchend', endCamTouch);
    domElement.addEventListener('touchcancel', endCamTouch);
  }

  return {
    keys,
    getCameraAngles: () => ({ yaw: camYaw, pitch: camPitch }),
  };
}
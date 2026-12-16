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

  return {
    keys,
    getCameraAngles: () => ({ yaw: camYaw, pitch: camPitch }),
  };
}
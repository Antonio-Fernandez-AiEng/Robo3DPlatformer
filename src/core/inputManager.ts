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
  let isDragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code === 'KeyR' && onRestartRequested) {
      onRestartRequested();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  domElement.addEventListener('pointerdown', (e) => {
    isDragging = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  });

  window.addEventListener('pointerup', () => {
    isDragging = false;
  });

  window.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;

    camYaw -= dx * GAME_CONFIG.camera.pointerSensitivity;
    camPitch = THREE.MathUtils.clamp(
      camPitch + dy * GAME_CONFIG.camera.pointerSensitivity,
      GAME_CONFIG.camera.minPitch,
      GAME_CONFIG.camera.maxPitch
    );
  });

  return {
    keys,
    getCameraAngles: () => ({ yaw: camYaw, pitch: camPitch }),
  };
}
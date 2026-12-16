import * as THREE from 'three';

export const GAME_CONFIG = {
  glbUrl: '/game_level_ver2.glb',
  fixedDt: 1 / 60,
  maxFrameDt: 0.05,
  matchDurationSeconds: 60,
  gravity: { x: 0.0, y: -18.0, z: 0.0 },
  player: {
    radius: 0.6,
    moveSpeed: 8.0,
    jumpSpeed: 13.0,
    p1Color: 0x38bdf8,
    p2Color: 0xf97316,
    p1FallbackSpawn: new THREE.Vector3(-3, 5, 0),
    p2FallbackSpawn: new THREE.Vector3(3, 5, 0),
  },
  coin: {
    radius: 0.45,
    thickness: 0.14,
    pickupMargin: 0.55,
    spinSpeed: 2.5,
    color: 0xfacc15,
  },
  powerup: {
    magnetRadius: 5.0,     
    magnetDuration: 10.0, 
  },
  camera: {
    fov: 60,
    near: 0.1,
    far: 500,
    distance: 5.0,
    heightOffset: 2.2,
    initialYaw: 0,
    initialPitch: 0.35,
    minPitch: 0.08,
    maxPitch: 1.15,
    pointerSensitivity: 0.005,
  },
} as const;
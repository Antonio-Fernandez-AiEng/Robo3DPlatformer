import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { PlayerEntity } from './player';

export interface PowerUpEntity {
  id: number;
  mesh: THREE.Group;
  position: THREE.Vector3;
  collected: boolean;
}

// Carga tu modelo 3D 'magnet.glb' y lo clona en todas las posiciones de los powerups del mapa
export async function createPowerUps(
  positions: THREE.Vector3[],
  scene: THREE.Scene
): Promise<PowerUpEntity[]> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/magnet.glb');

  return positions.map((pos, index) => {
    const mesh = gltf.scene.clone();
    mesh.position.copy(pos);
    mesh.position.y -= 0.2;
    mesh.scale.set(0.6, 0.6, 0.6); // Ajusta la escala si tu modelo es muy grande o pequeño
    
    // Asegurarnos de que proyecte sombras
    mesh.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
      }
    });
    
    scene.add(mesh);

    return {
      id: index,
      mesh,
      position: pos.clone(),
      collected: false,
    };
  });
}

// Comprueba si el jugador local colisiona con algún power-up para activar el imán
export function checkPowerUpClaims(
  powerUps: PowerUpEntity[],
  player: PlayerEntity | undefined,
  isPlaying: boolean,
  onClaimPowerUp: (powerUpId: number) => void
): void {
  if (!player || !isPlaying) return;

  const pPos = player.body.translation();
  const playerVec = new THREE.Vector3(pPos.x, pPos.y, pPos.z);

  for (const pw of powerUps) {
    if (pw.collected) continue;

    // Si el jugador está a menos de 1.2 metros del power-up, lo recoge
    if (playerVec.distanceTo(pw.position) < 1.2) {
      pw.collected = true;
      pw.mesh.visible = false;
      onClaimPowerUp(pw.id);

      // Activamos el imán y ponemos el temporizador a 10 segundos
      player.hasMagnet = true;
      player.magnetTimer = 10.0;
    }
  }
}

// Hace que los powerups floten o giren estéticamente
export function animatePowerUps(powerUps: PowerUpEntity[], dt: number): void {
  for (const pw of powerUps) {
    if (!pw.collected) {
      pw.mesh.rotation.y += 1.5 * dt;
    }
  }
}

// Reinicia los powerups cuando se reinicia la partida (al pulsar R)
export function resetPowerUps(powerUps: PowerUpEntity[]): void {
  for (const pw of powerUps) {
    pw.collected = false;
    pw.mesh.visible = true;
  }
}

export function markPowerUpCollected(powerUps: PowerUpEntity[], powerUpId: number): void {
  const pw = powerUps.find((p) => p.id === powerUpId);
  if (!pw) return;
  pw.collected = true;
  pw.mesh.visible = false;
}



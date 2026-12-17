import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GAME_CONFIG } from '../config/gameConfig';
import type { PlayerEntity } from './player';

export interface CoinEntity {
  id: number;
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  pickupRadius: number;
  collected: boolean;
  claimedPending: boolean;
  attractedToPlayer?: boolean;
}

export async function createCoins(
  positions: THREE.Vector3[],
  threeScene: THREE.Scene
): Promise<CoinEntity[]> {
  const pickupRadius = GAME_CONFIG.player.radius + GAME_CONFIG.coin.pickupMargin;
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/coin.glb');

  return positions.map((pos, index) => {
    const mesh = gltf.scene.clone(true);
    mesh.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
      }
    });
    mesh.position.copy(pos);
    mesh.position.y -= 0.9;
    threeScene.add(mesh);

    return {
      id: index,
      mesh,
      position: pos.clone(),
      pickupRadius,
      collected: false,
      claimedPending: false,
    };
  });
}

export function checkLocalCoinClaims(
  coinsList: CoinEntity[],
  localPlayer: PlayerEntity | undefined,
  canCollect: boolean,
  onClaimCoin: (coinId: number) => void
): void {
  if (!canCollect || !localPlayer) return;

  const pPos = localPlayer.body.translation();
  const playerVec = new THREE.Vector3(pPos.x, pPos.y, pPos.z);

  for (const coin of coinsList) {
    if (coin.collected || coin.claimedPending) continue;

    const currentRadius = localPlayer.hasMagnet
      ? GAME_CONFIG.powerup.magnetRadius
      : coin.pickupRadius;

    const distance = playerVec.distanceTo(coin.position);

    // Si entra en el radio, se reclama al servidor de inmediato (Adiós a los bloqueos)
    if (distance <= currentRadius) {
      coin.claimedPending = true;
      onClaimCoin(coin.id);
    }
  }
}






export function markCoinCollected(coinsList: CoinEntity[], coinId: number, playerPos?: THREE.Vector3): void {
  const coin = coinsList.find((c) => c.id === coinId);
  if (!coin) return;
  
  // En lugar de borrarla de golpe, activamos la atracción visual
  coin.attractedToPlayer = true;
  
  // Y hacemos que desaparezca visualmente tras un mini retardo (ej: 300 milisegundos)
  setTimeout(() => {
    coin.collected = true;
    coin.claimedPending = false;
    coin.mesh.visible = false;
  }, 150); // 300ms de vuelo magnético antes de desvanecerse
}

export function animateCoins(
  coinsList: CoinEntity[],
  dt: number,
  playerPos?: THREE.Vector3
): void {
  for (const coin of coinsList) {
    if (coin.collected) continue;

    // Giro estético
    coin.mesh.rotation.y += GAME_CONFIG.coin.spinSpeed * dt;

    // Si está siendo atraída, vuela hacia el jugador suavemente (a velocidad 5.0)
        if (coin.attractedToPlayer && playerPos) {
      coin.mesh.position.lerp(playerPos, 7.0 * dt);
    }

  }
}

export function resetCoins(coinsList: CoinEntity[]): void {
  for (const coin of coinsList) {
    coin.collected = false;
    coin.claimedPending = false;
    coin.attractedToPlayer = false; 
    coin.mesh.position.copy(coin.position);
    coin.mesh.visible = true;
    coin.mesh.rotation.set(0, 0, 0);
  }
}
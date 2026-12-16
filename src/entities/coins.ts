import * as THREE from 'three';
import { GAME_CONFIG } from '../config/gameConfig';
import type { PlayerEntity } from './player';

export interface CoinEntity {
  id: number;
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  pickupRadius: number;
  collected: boolean;
  claimedPending: boolean;
  attractedToPlayer?: boolean;
}

const coinGeometry = new THREE.CylinderGeometry(
  GAME_CONFIG.coin.radius,
  GAME_CONFIG.coin.radius,
  GAME_CONFIG.coin.thickness,
  20
);
coinGeometry.rotateX(Math.PI / 2);

const coinMaterial = new THREE.MeshStandardMaterial({
  color: GAME_CONFIG.coin.color,
  metalness: 0.6,
  roughness: 0.25,
});

export function createCoins(
  positions: THREE.Vector3[],
  threeScene: THREE.Scene
): CoinEntity[] {
  const pickupRadius = GAME_CONFIG.player.radius + GAME_CONFIG.coin.pickupMargin;

  return positions.map((pos, index) => {
    const mesh = new THREE.Mesh(coinGeometry, coinMaterial);
    mesh.position.copy(pos);
    mesh.castShadow = true;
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

    // Si tiene el imán, el radio es grande (5.0). Si no, el normal.
    const currentRadius = localPlayer.hasMagnet
      ? GAME_CONFIG.powerup.magnetRadius
      : coin.pickupRadius;

    const distance = playerVec.distanceTo(coin.position);

    // Si entra dentro del radio de influencia:
    if (distance <= currentRadius) {
      // 1. La moneda empieza a volar visualmente hacia el jugador
      coin.attractedToPlayer = true;

      // 2. Si tiene imán, vuela un poco por el aire y se recoge al estar a <= 0.8m.
      //    Si NO tiene imán, se recoge al instante.
      const pickupThreshold = localPlayer.hasMagnet ? 0.8 : coin.pickupRadius;

      if (distance <= pickupThreshold) {
        coin.claimedPending = true;
        onClaimCoin(coin.id);
      }
    }
  }
}

export function markCoinCollected(coinsList: CoinEntity[], coinId: number): void {
  const coin = coinsList.find((c) => c.id === coinId);
  if (!coin) return;
  coin.collected = true;
  coin.claimedPending = false;
  coin.mesh.visible = false;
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
      coin.mesh.position.lerp(playerPos, 10.0 * dt);
      coin.position.copy(coin.mesh.position);
    }
  }
}

export function resetCoins(coinsList: CoinEntity[]): void {
  for (const coin of coinsList) {
    coin.collected = false;
    coin.claimedPending = false;
    coin.mesh.visible = true;
    coin.mesh.rotation.set(0, 0, 0);
  }
}
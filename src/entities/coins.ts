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

    if (playerVec.distanceTo(coin.position) <= coin.pickupRadius) {
      coin.claimedPending = true;
      onClaimCoin(coin.id);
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

export function animateCoins(coinsList: CoinEntity[], dt: number): void {
  for (const coin of coinsList) {
    if (!coin.collected) {
      coin.mesh.rotation.y += GAME_CONFIG.coin.spinSpeed * dt;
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
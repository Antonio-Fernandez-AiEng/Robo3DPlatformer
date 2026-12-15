import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { GAME_CONFIG } from '../config/gameConfig';

export async function initPhysicsWorld(): Promise<RAPIER.World> {
  await RAPIER.init();
  return new RAPIER.World(GAME_CONFIG.gravity);
}

export function createStaticCollidersFromMeshes(
  meshes: THREE.Mesh[],
  rapierWorld: RAPIER.World
): number {
  let colliderCount = 0;

  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true, false);

    const geom = mesh.geometry;
    const posAttr = geom.getAttribute('position');
    if (!posAttr) continue;

    const vertices = new Float32Array(posAttr.count * 3);
    const v = new THREE.Vector3();

    for (let i = 0; i < posAttr.count; i++) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      vertices[i * 3] = v.x;
      vertices[i * 3 + 1] = v.y;
      vertices[i * 3 + 2] = v.z;
    }

    const indices = geom.index
      ? new Uint32Array(geom.index.array)
      : Uint32Array.from({ length: posAttr.count }, (_, i) => i);

    const colliderDesc = RAPIER.ColliderDesc.trimesh(vertices, indices);
    rapierWorld.createCollider(colliderDesc);
    colliderCount++;
  }

  return colliderCount;
}
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { createStaticCollidersFromMeshes } from '../core/physicsSetup';

export interface LevelEntities {
  spawns: Record<string, THREE.Vector3>;
  coin: THREE.Vector3[];
  supercoin: THREE.Vector3[];
  powerups: THREE.Vector3[];
}

export interface LoadedLevelResult {
  levelRoot: THREE.Group;
  entities: LevelEntities;
}

export function extractLevelEntities(root: THREE.Object3D): LevelEntities {
  const entities: LevelEntities = {
    spawns: {},
    coin: [],
    supercoin: [],
    powerups: [],
  };

  root.updateMatrixWorld(true);

  root.traverse((obj) => {
    const name = obj.name.toLowerCase();
    if (!name) return;

    const worldPos = new THREE.Vector3();
    obj.getWorldPosition(worldPos);

    if (name.startsWith('player1_spawn') || name.startsWith('player2_spawn')) {
      entities.spawns[obj.name] = worldPos;
    } else if (name.startsWith('coin')) {
      entities.coin.push(worldPos);
    } else if (name.startsWith('supercoin')) {
      entities.supercoin.push(worldPos);
    } else if (name.startsWith('powerup')) {
      entities.powerups.push(worldPos);
    }
  });

  return entities;
}

export async function loadLevel(
  url: string,
  scene: THREE.Scene,
  rapierWorld: RAPIER.World
): Promise<LoadedLevelResult> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);

  let visMeshCount = 0;
  let colMeshCount = 0;
  const collisionMeshes: THREE.Mesh[] = [];

  gltf.scene.traverse((obj) => {
    
    if (obj.name.toLowerCase().startsWith('col_')) {
      obj.visible = false;
      if (obj instanceof THREE.Mesh) {
        colMeshCount++;
        collisionMeshes.push(obj);
      }
      return;
    }

    if (obj instanceof THREE.Mesh) {
      visMeshCount++;
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  const colliderCount = createStaticCollidersFromMeshes(collisionMeshes, rapierWorld);
  const entities = extractLevelEntities(gltf.scene);

  console.log(
    `Mallas visibles: ${visMeshCount} | Colisiones ocultas: ${colMeshCount} | Colliders Rapier: ${colliderCount}`
  );
  console.log('Entidades extraídas:', entities);

  scene.add(gltf.scene);

  return {
    levelRoot: gltf.scene,
    entities,
  };
}
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { GAME_CONFIG } from '../config/gameConfig';

export interface PlayerEntity {
  id: 'p1' | 'p2';
  mesh: THREE.Object3D;
  body: RAPIER.RigidBody;
  spawnPos: THREE.Vector3;
  score: number;
  hasMagnet: boolean;  
  magnetTimer: number;
  fireMaterial?: THREE.MeshStandardMaterial;
  jumpFireUntil?: number;
}

function findSpawnPosition(
  spawns: Record<string, THREE.Vector3>,
  keyPrefix: string,
  fallback: THREE.Vector3
): THREE.Vector3 {
  const matchKey = Object.keys(spawns).find((k) =>
    k.toLowerCase().startsWith(keyPrefix.toLowerCase())
  );
  return matchKey ? spawns[matchKey].clone() : fallback.clone();
}

export async function createPlayers(
  spawns: Record<string, THREE.Vector3>,
  rapierWorld: RAPIER.World,
  threeScene: THREE.Scene
): Promise<PlayerEntity[]> {
  const { radius, p1Color, p2Color, p1FallbackSpawn, p2FallbackSpawn } =
    GAME_CONFIG.player;

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/robot.glb');

  const configs: Array<{
    id: 'p1' | 'p2';
    prefix: string;
    color: number;
    fallback: THREE.Vector3;
  }> = [
    { id: 'p1', prefix: 'player1_spawn', color: p1Color, fallback: p1FallbackSpawn },
    { id: 'p2', prefix: 'player2_spawn', color: p2Color, fallback: p2FallbackSpawn },
  ];

  const created: PlayerEntity[] = [];

  for (const cfg of configs) {
    const pos = findSpawnPosition(spawns, cfg.prefix, cfg.fallback);

    let fireMaterial: THREE.MeshStandardMaterial | undefined;
    const model = gltf.scene.clone(true);
    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.castShadow = true;
        if (m.name === 'fire') {
          fireMaterial = new THREE.MeshStandardMaterial({
            color: 0xff3300,
            emissive: 0xff2200,
            emissiveIntensity: 2,
            transparent: true,
            opacity: 0.8,
          });
          m.material = fireMaterial;
          return;
        }
        if (Array.isArray(m.material)) {
          m.material = m.material.map((mat) => {
            if (mat.name === 'matPlayer') {
              const cloned = mat.clone() as THREE.MeshStandardMaterial;
              cloned.color.setHex(cfg.color);
              return cloned;
            }
            return mat;
          });
        } else if (m.material && m.material.name === 'matPlayer') {
          const cloned = m.material.clone() as THREE.MeshStandardMaterial;
          cloned.color.setHex(cfg.color);
          m.material = cloned;
        }
      }
    });

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const targetHeight = radius * 2.8;
    if (size.y > 0) {
      const scale = targetHeight / size.y;
      model.scale.setScalar(scale);
    }

    const scaledBox = new THREE.Box3().setFromObject(model);
    const center = scaledBox.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -scaledBox.min.y - radius, -center.z);

    const mesh = new THREE.Group();
    mesh.rotation.order = 'YXZ';
    mesh.add(model);
    mesh.position.copy(pos);
    threeScene.add(mesh);

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(pos.x, pos.y, pos.z)
      .setLinearDamping(0)
      .lockRotations();
    const body = rapierWorld.createRigidBody(bodyDesc);

    const colliderDesc = RAPIER.ColliderDesc.ball(radius)
      .setRestitution(0.05)
      .setFriction(0)
      .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
    rapierWorld.createCollider(colliderDesc, body);

    created.push({
      id: cfg.id,
      mesh,
      body,
      spawnPos: pos.clone(),
      score: 0,
      hasMagnet: false, 
      magnetTimer: 0,
      fireMaterial,
    });
  }

  return created;
}

function isPlayerGrounded(
  body: RAPIER.RigidBody,
  radius: number,
  rapierWorld: RAPIER.World
): boolean {
  const pos = body.translation();
  const ray = new RAPIER.Ray(
    { x: pos.x, y: pos.y, z: pos.z },
    { x: 0, y: -1, z: 0 }
  );
  const maxToi = radius + 0.15;
  const hit = rapierWorld.castRay(
    ray,
    maxToi,
    true,
    undefined,
    undefined,
    undefined,
    body
  );
  return hit !== null;
}

const camForward = new THREE.Vector3();
const camRight = new THREE.Vector3();
const worldUp = new THREE.Vector3(0, 1, 0);

const COYOTE_TIME = 0.12;
let coyoteTimer = 0;

export function updateLocalPlayerControls(
  localPlayer: PlayerEntity | undefined,
  keys: Set<string>,
  camera: THREE.Camera,
  rapierWorld: RAPIER.World,
  dt: number = GAME_CONFIG.fixedDt
): void {
  if (!localPlayer) return;

  let inputForward = 0;
  let inputRight = 0;

  if (keys.has('KeyW') || keys.has('ArrowUp')) inputForward += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) inputForward -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) inputRight += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) inputRight -= 1;

  camera.getWorldDirection(camForward);
  camForward.y = 0;
  if (camForward.lengthSq() > 1e-6) {
    camForward.normalize();
  }

  camRight.crossVectors(camForward, worldUp).normalize();

  const wishDir = new THREE.Vector3()
    .addScaledVector(camForward, inputForward)
    .addScaledVector(camRight, inputRight);

  if (wishDir.lengthSq() > 1) {
    wishDir.normalize();
  }

  const currentVel = localPlayer.body.linvel();
  let nextVy = currentVel.y;

  const grounded = isPlayerGrounded(
    localPlayer.body,
    GAME_CONFIG.player.radius,
    rapierWorld
  );

  if (grounded) {
    coyoteTimer = COYOTE_TIME;
  } else {
    coyoteTimer = Math.max(0, coyoteTimer - dt);
  }

  if (keys.has('Space') && coyoteTimer > 0) {
    nextVy = GAME_CONFIG.player.jumpSpeed;
    coyoteTimer = 0;
    localPlayer.jumpFireUntil = performance.now() + 1000;
  } else if (grounded && nextVy > 0) {
    nextVy = 0;
  }

  localPlayer.body.setLinvel(
    {
      x: wishDir.x * GAME_CONFIG.player.moveSpeed,
      y: nextVy,
      z: wishDir.z * GAME_CONFIG.player.moveSpeed,
    },
    true
  );
}

export function setRemotePlayerPosition(
  remotePlayer: PlayerEntity | undefined,
  pos: { x: number; y: number; z: number }
): void {
  if (!remotePlayer) return;
  remotePlayer.body.setTranslation(pos, true);
  remotePlayer.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  remotePlayer.mesh.position.set(pos.x, pos.y, pos.z);
}

export function syncPlayers(playersList: PlayerEntity[]): void {
  const maxTilt = 0.22;
  const maxSpeed = GAME_CONFIG.player.moveSpeed || 1;

  for (const p of playersList) {
    const t = p.body.translation();
    p.mesh.position.set(t.x, t.y, t.z);

    const vel = p.body.linvel();
    const theta = p.mesh.rotation.y;
    const localForward = vel.x * Math.sin(theta) + vel.z * Math.cos(theta);
    const localRight = vel.x * Math.cos(theta) - vel.z * Math.sin(theta);

    const normForward = THREE.MathUtils.clamp(localForward / maxSpeed, -1, 1);
    const normRight = THREE.MathUtils.clamp(localRight / maxSpeed, -1, 1);

    p.mesh.rotation.x = THREE.MathUtils.lerp(p.mesh.rotation.x, normForward * maxTilt, 0.15);
    p.mesh.rotation.z = THREE.MathUtils.lerp(p.mesh.rotation.z, -normRight * maxTilt, 0.15);

    if (p.fireMaterial) {
      const horizSpeed = Math.hypot(vel.x, vel.z);
      const isJumping = (p.jumpFireUntil ?? 0) > performance.now();

      if (horizSpeed < 0.2 && !isJumping) {
        p.fireMaterial.opacity = 0;
        p.fireMaterial.emissiveIntensity = 0;
      } else if (isJumping) {
        p.fireMaterial.opacity = 1.0;
        p.fireMaterial.color.setHex(0xff1100);
        p.fireMaterial.emissive.setHex(0xff0000);
        p.fireMaterial.emissiveIntensity = 4.5;
      } else {
        p.fireMaterial.opacity = 0.6;
        p.fireMaterial.color.setHex(0xff7700);
        p.fireMaterial.emissive.setHex(0xff5500);
        p.fireMaterial.emissiveIntensity = 1.8;
      }
    }
  }
}

export function resetPlayers(playersList: PlayerEntity[]): void {
  for (const p of playersList) {
    p.score = 0;
    p.body.setTranslation(
      { x: p.spawnPos.x, y: p.spawnPos.y, z: p.spawnPos.z },
      true
    );
    p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    p.mesh.position.copy(p.spawnPos);
  }
}

export function updateFollowCamera(
  camera: THREE.PerspectiveCamera,
  targetPlayer: PlayerEntity | undefined,
  yaw: number,
  pitch: number,
  rapierWorld: RAPIER.World
): void {
  if (!targetPlayer) return;

  const target = targetPlayer.mesh.position;
  const { distance, heightOffset } = GAME_CONFIG.camera;

  const horizDist = Math.cos(pitch) * distance;
  const vertDist = Math.sin(pitch) * distance;

  const offsetX = Math.sin(yaw) * horizDist;
  const offsetZ = Math.cos(yaw) * horizDist;

  const originX = target.x;
  const originY = target.y + heightOffset * 0.5;
  const originZ = target.z;

  const desiredX = target.x + offsetX;
  const desiredY = target.y + vertDist + heightOffset * 0.3;
  const desiredZ = target.z + offsetZ;

  const dirX = desiredX - originX;
  const dirY = desiredY - originY;
  const dirZ = desiredZ - originZ;
  const desiredDist = Math.hypot(dirX, dirY, dirZ);

  let finalX = desiredX;
  let finalY = desiredY;
  let finalZ = desiredZ;

  if (desiredDist > 0.001) {
    const invDist = 1 / desiredDist;
    const ray = new RAPIER.Ray(
      { x: originX, y: originY, z: originZ },
      { x: dirX * invDist, y: dirY * invDist, z: dirZ * invDist }
    );
    const hit = rapierWorld.castRay(
      ray,
      desiredDist,
      true,
      undefined,
      undefined,
      undefined,
      targetPlayer.body
    );

    if (hit !== null) {
      const clampedDist = Math.max(0.5, hit.timeOfImpact - 0.25);
      finalX = originX + dirX * invDist * clampedDist;
      finalY = originY + dirY * invDist * clampedDist;
      finalZ = originZ + dirZ * invDist * clampedDist;
    }
  }

  camera.position.set(finalX, finalY, finalZ);
  camera.lookAt(originX, originY, originZ);
  targetPlayer.mesh.rotation.y = yaw + Math.PI;
}
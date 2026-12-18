import * as THREE from 'three';
import { GAME_CONFIG } from './config/gameConfig';
import { createSceneContext } from './core/sceneSetup';
import { initPhysicsWorld } from './core/physicsSetup';
import { createInputManager } from './core/inputManager';
import { loadLevel } from './level/levelLoader';
import {
  type PlayerEntity,
  createPlayers,
  updateLocalPlayerControls,
  setRemotePlayerPosition,
  syncPlayers,
  updateFollowCamera,
} from './entities/player';
import {
  type CoinEntity,
  createCoins,
  checkLocalCoinClaims,
  markCoinCollected,
  animateCoins,
} from './entities/coins';
import { createHud } from './ui/hud';
import { createMatchManager } from './gameplay/matchManager';
import { createSocketClient, type PlayerId } from './network/socketClient';
import { createPowerUps, checkPowerUpClaims, animatePowerUps, markPowerUpCollected, resetPowerUps,type PowerUpEntity
} from './entities/powerups';

async function bootstrap() {
  const { scene, camera, renderer } = createSceneContext();
  const world = await initPhysicsWorld();

  let players: PlayerEntity[] = [];
  let coins: CoinEntity[] = [];
  let powerUps: PowerUpEntity[] = [];
  let localPlayerId: PlayerId = 'p1';

  const getLocalPlayer = () => players.find((p) => p.id === localPlayerId);
  const getRemotePlayer = () => players.find((p) => p.id !== localPlayerId);

  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const defaultWsUrl =
    window.location.port === '5173'
      ? `ws://${window.location.hostname}:8080`
      : `${wsProtocol}//${window.location.host}`;
  const wsUrl = import.meta.env.VITE_WS_URL ?? defaultWsUrl;

  const socket = createSocketClient(wsUrl, {
    onWelcome(assignedId, collectedCoins,collectedPowerUps, scores) {
      localPlayerId = assignedId;
      for (const coinId of collectedCoins) {
        markCoinCollected(coins, coinId);
      }
      for (const pwId of collectedPowerUps) {
         markPowerUpCollected(powerUps, pwId);
     }
     for (const pwId of collectedPowerUps) {
        markPowerUpCollected(powerUps, pwId);
      }
      for (const p of players) {
        p.score = scores[p.id] ?? 0;
      }
      matchManager.refreshHud(players);
    },
    onPeerPos(peerId, pos) {
      if (peerId === localPlayerId) return;
      setRemotePlayerPosition(getRemotePlayer(), pos);
    },
    onCoinCollected(coinId, _collectorId, scores) {
      markCoinCollected(coins, coinId);
      for (const p of players) {
        p.score = scores[p.id] ?? 0;
      }
      matchManager.refreshHud(players);
    },
    onPowerUpCollected(powerUpId, collectorId) {
      markPowerUpCollected(powerUps, powerUpId);
  // Si el jugador local fue quien lo cogió, activamos el imán
      if (collectorId === localPlayerId) {
        const player = getLocalPlayer();
       if (player) {
        player.hasMagnet = true;
        player.magnetTimer = GAME_CONFIG.powerup.magnetDuration;
        console.log('¡Magnet activated for 10 seconds!');
    }
  }
},

    onTimerSync(serverTimeLeft, phase) {
      if (phase === 'playing') {
        hud.hideStartMenu();
      }
      matchManager.syncFromServer(serverTimeLeft, phase, players);
    },
    onLobbyState(connected, ready) {
      hud.updateLobby(connected, ready);
    },
    onReset() {
      matchManager.resetMatch(players, coins);
      resetPowerUps(powerUps)
    },
  });

  const handleRestart = () => {
    
    matchManager.resetMatch(players, coins);
    resetPowerUps(powerUps);
    socket.sendReset();
  };

  const handlePlaySolo = () => {
    matchManager.startSolo(players);
  };

  const handleReady = () => {
    socket.sendReady();
  };

  const hud = createHud(handleRestart, handlePlaySolo, handleReady);
  const matchManager = createMatchManager(hud);
  const input = createInputManager(renderer.domElement, handleRestart);

  try {
    const { entities } = await loadLevel(GAME_CONFIG.glbUrl, scene, world);
    players = await createPlayers(entities.spawns, world, scene);
    coins = await createCoins(entities.coin, scene);
    powerUps = await createPowerUps(entities.powerups, scene);
    matchManager.refreshHud(players);
  } catch (err) {
    console.error('Error cargando el nivel:', err);
    hud.showErrorBanner(`Error cargando ${GAME_CONFIG.glbUrl}. Revisa la consola (F12).`);
    return;
  }

  let accumulator = 0;
  let netTimer = 0;
  let lastTime = performance.now();

  function animate(now = performance.now()) {
    requestAnimationFrame(animate);

    const frameDt = Math.min((now - lastTime) / 1000, GAME_CONFIG.maxFrameDt);
    lastTime = now;
    accumulator += frameDt;
    netTimer += frameDt;

    const localPlayer = getLocalPlayer();
    const isPlaying = matchManager.getState() === 'playing';

    matchManager.updateTimer(frameDt, players);

    while (accumulator >= GAME_CONFIG.fixedDt) {
      if (isPlaying) {
        updateLocalPlayerControls(localPlayer, input.keys, camera, world, GAME_CONFIG.fixedDt);
      }
      world.step();
      checkLocalCoinClaims(coins, localPlayer, isPlaying, (coinId) => {
        if (matchManager.isSoloMode()) {
          markCoinCollected(coins, coinId);
          if (localPlayer) {
            localPlayer.score += 1;
            matchManager.refreshHud(players);
          }
        } else {
          socket.claimCoin(coinId);
        }
      });
      checkPowerUpClaims(powerUps, localPlayer, isPlaying, (powerUpId) => {
        socket.claimPowerUp(powerUpId);
      });
      
      accumulator -= GAME_CONFIG.fixedDt;
      }
    if (netTimer >= 0.033 && localPlayer) {
      netTimer = 0;
      const t = localPlayer.body.translation();
      socket.sendPos({ x: t.x, y: t.y, z: t.z, rotY: localPlayer.mesh.rotation.y });
    }

    if (localPlayer && localPlayer.hasMagnet) {
      localPlayer.magnetTimer -= frameDt;
    if (localPlayer.magnetTimer <= 0) {
    localPlayer.hasMagnet = false;
    localPlayer.magnetTimer = 0;} 
    }

    syncPlayers(players);
    const localPlayerPos = localPlayer
      ? new THREE.Vector3(
          localPlayer.body.translation().x,
          localPlayer.body.translation().y,
          localPlayer.body.translation().z
        )
      : undefined;

    animateCoins(coins, frameDt, localPlayerPos);
    animatePowerUps(powerUps, frameDt);

    const { yaw, pitch } = input.getCameraAngles();
    updateFollowCamera(camera, localPlayer, yaw, pitch, world);

    renderer.render(scene, camera);
  }

  animate();
  }


bootstrap()
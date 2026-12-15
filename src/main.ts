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

async function bootstrap() {
  const { scene, camera, renderer } = createSceneContext();
  const world = await initPhysicsWorld();

  let players: PlayerEntity[] = [];
  let coins: CoinEntity[] = [];
  let localPlayerId: PlayerId = 'p1';

  const getLocalPlayer = () => players.find((p) => p.id === localPlayerId);
  const getRemotePlayer = () => players.find((p) => p.id !== localPlayerId);

  const socket = createSocketClient('ws://localhost:8080', {
    onWelcome(assignedId, collectedCoins, scores) {
      localPlayerId = assignedId;
      for (const coinId of collectedCoins) {
        markCoinCollected(coins, coinId);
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
    onTimerSync(serverTimeLeft, phase) {
      matchManager.syncFromServer(serverTimeLeft, phase, players);
    },
    onReset() {
      matchManager.resetMatch(players, coins);
    },
  });

  const handleRestart = () => {
    if (matchManager.getState() !== 'finished') return;
    matchManager.resetMatch(players, coins);
    socket.sendReset();
  };

  const hud = createHud(handleRestart);
  const matchManager = createMatchManager(hud);
  const input = createInputManager(renderer.domElement, handleRestart);

  try {
    const { entities } = await loadLevel(GAME_CONFIG.glbUrl, scene, world);
    players = createPlayers(entities.spawns, world, scene);
    coins = createCoins(entities.coin, scene);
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
        updateLocalPlayerControls(localPlayer, input.keys, camera, world);
      }
      world.step();
      checkLocalCoinClaims(coins, localPlayer, isPlaying, (coinId) => {
        socket.claimCoin(coinId);
      });
      accumulator -= GAME_CONFIG.fixedDt;
    }

    if (netTimer >= 0.05 && localPlayer) {
      netTimer = 0;
      const t = localPlayer.body.translation();
      socket.sendPos({ x: t.x, y: t.y, z: t.z });
    }

    syncPlayers(players);
    animateCoins(coins, frameDt);

    const { yaw, pitch } = input.getCameraAngles();
    updateFollowCamera(camera, localPlayer, yaw, pitch);

    renderer.render(scene, camera);
  }

  animate();
}

bootstrap();
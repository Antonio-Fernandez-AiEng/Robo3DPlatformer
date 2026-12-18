import http from 'http';
import fs from 'fs';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';

type PlayerId = 'p1' | 'p2';
type MatchPhase = 'waiting' | 'playing' | 'finished';

interface ClientSlot {
  id: PlayerId;
  ws: WebSocket;
}

const MATCH_DURATION = 60;
const PORT = Number(process.env.PORT ?? 8080);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const httpServer = http.createServer((req, res) => {
  const reqPath = (req.url ?? '/').split('?')[0];
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ server: httpServer });
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
const slots: Partial<Record<PlayerId, ClientSlot>> = {};
const readyPlayers = new Set<PlayerId>();
const collectedCoins = new Set<number>();
const collectedPowerUps = new Set<number>();
const scores: Record<PlayerId, number> = { p1: 0, p2: 0 };

let timeLeft = MATCH_DURATION;
let matchPhase: MatchPhase = 'waiting';

function assignSlot(ws: WebSocket): PlayerId | null {
  if (!slots.p1) {
    slots.p1 = { id: 'p1', ws };
    return 'p1';
  }
  if (!slots.p2) {
    slots.p2 = { id: 'p2', ws };
    return 'p2';
  }
  return null;
}

function broadcast(data: unknown, excludeId?: PlayerId) {
  const payload = JSON.stringify(data);
  for (const id of ['p1', 'p2'] as PlayerId[]) {
    const slot = slots[id];
    if (!slot || id === excludeId) continue;
    if (slot.ws.readyState === WebSocket.OPEN) {
      slot.ws.send(payload);
    }
  }
}

function broadcastTimer() {
  broadcast({
    type: 'timer_sync',
    timeLeft: Math.ceil(timeLeft),
    phase: matchPhase,
  });
}

function startMatch() {
  timeLeft = MATCH_DURATION;
  matchPhase = 'playing';
  collectedCoins.clear();
  collectedPowerUps.clear();
  scores.p1 = 0;
  scores.p2 = 0;
  broadcast({ type: 'reset' });
  broadcastTimer();
}

function broadcastLobbyState() {
  broadcast({
    type: 'lobby_state',
    connected: { p1: Boolean(slots.p1), p2: Boolean(slots.p2) },
    ready: { p1: readyPlayers.has('p1'), p2: readyPlayers.has('p2') },
  });
}

wss.on('connection', (ws) => {
  const playerId = assignSlot(ws);
  if (!playerId) {
    ws.send(JSON.stringify({ type: 'full' }));
    ws.close();
    return;
  }

  ws.send(
    JSON.stringify({
      type: 'welcome',
      playerId,
      collectedCoins: Array.from(collectedCoins),
      collectedPowerUps: Array.from(collectedPowerUps),
      scores,
    })
  );

  ws.send(
    JSON.stringify({
      type: 'timer_sync',
      timeLeft: Math.ceil(timeLeft),
      phase: matchPhase,
    })
  );
  broadcastLobbyState();

  ws.on('message', (raw) => {
    let msg: any;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'pos') {
      broadcast({ type: 'peer_pos', playerId, pos: msg.pos }, playerId);
    }

    if (msg.type === 'claim_coin') {
      if (matchPhase !== 'playing') return;

      const coinId = Number(msg.coinId);
      if (Number.isNaN(coinId) || collectedCoins.has(coinId)) return;

      collectedCoins.add(coinId);
      scores[playerId] += 1;

      broadcast({
        type: 'coin_collected',
        coinId,
        playerId,
        scores,
      });
    }

    if (msg.type === 'claim_powerup') {
      if (matchPhase !== 'playing') return;

      const powerUpId = Number(msg.powerUpId);
      if (Number.isNaN(powerUpId) || collectedPowerUps.has(powerUpId)) return;

      collectedPowerUps.add(powerUpId);

      // Avisamos a todos los clientes que este powerup fue recogido por este jugador
      broadcast({
        type: 'powerup_collected',
        powerUpId,
        playerId,
      });
    }


    if (msg.type === 'ready') {
      readyPlayers.add(playerId);
      broadcastLobbyState();
      if (
        slots.p1 &&
        slots.p2 &&
        readyPlayers.has('p1') &&
        readyPlayers.has('p2') &&
        matchPhase === 'waiting'
      ) {
        startMatch();
      }
    }

    if (msg.type === 'reset') {
      readyPlayers.clear();
      collectedCoins.clear();
      collectedPowerUps.clear();
      scores.p1 = 0;
      scores.p2 = 0;
      timeLeft = MATCH_DURATION;
      matchPhase = 'waiting';
      broadcast({ type: 'reset' });
      broadcastTimer();
      broadcastLobbyState();
    }
  });

  ws.on('close', () => {
    if (slots[playerId]?.ws === ws) {
      delete slots[playerId];
    }
    readyPlayers.delete(playerId);

    // Si se quedan 0 jugadores, volvemos a estado de espera listo para la próxima partida
    if (!slots.p1 && !slots.p2) {
      timeLeft = MATCH_DURATION;
      matchPhase = 'waiting';
      collectedCoins.clear();
      collectedPowerUps.clear();
      scores.p1 = 0;
      scores.p2 = 0;
    }
    broadcastLobbyState();
  });
});

// Actualiza el reloj del servidor cada 250 ms cuando la partida está activa
setInterval(() => {
  if (matchPhase !== 'playing') return;

  timeLeft = Math.max(0, timeLeft - 0.25);
  if (timeLeft <= 0) {
    matchPhase = 'finished';
  }
  broadcastTimer();
}, 250);

console.log('Servidor WebSocket escuchando en ws://localhost:8080');
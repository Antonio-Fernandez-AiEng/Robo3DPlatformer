export type PlayerId = 'p1' | 'p2';
export type MatchPhase = 'waiting' | 'playing' | 'finished';

export interface Vec3Payload {
  x: number;
  y: number;
  z: number;
  rotY?: number;
}

export interface NetworkCallbacks {
  onWelcome: (
    playerId: PlayerId,
    collectedCoins: number[],
    collectedPowerUps: number[],
    scores: Record<PlayerId, number>
  ) => void;
  onPeerPos: (playerId: PlayerId, pos: Vec3Payload) => void;
  onCoinCollected: (
    coinId: number,
    playerId: PlayerId,
    scores: Record<PlayerId, number>
  ) => void;
  onPowerUpCollected: (powerUpId: number, playerId: PlayerId) => void;
  onTimerSync?: (timeLeft: number, phase: MatchPhase) => void;
  onLobbyState?: (
    connected: Record<PlayerId, boolean>,
    ready: Record<PlayerId, boolean>
  ) => void;
  onReset: () => void;
}

export interface SocketClient {
  sendPos: (pos: Vec3Payload) => void;
  claimCoin: (coinId: number) => void;
  claimPowerUp: (powerUpId: number) => void;
  sendReady: () => void;
  sendReset: () => void;
}

export function createSocketClient(
  url: string,
  callbacks: NetworkCallbacks
): SocketClient {
  const ws = new WebSocket(url);

  ws.addEventListener('message', (event) => {
    let msg: any;
    try {
      msg = JSON.parse(event.data.toString());
    } catch {
      return;
    }

    if (msg.type === 'welcome') {
      callbacks.onWelcome(
        msg.playerId,
        msg.collectedCoins ?? [],
        msg.collectedPowerUps ?? [],
        msg.scores ?? { p1: 0, p2: 0 }
      );
    } else if (msg.type === 'peer_pos') {
      callbacks.onPeerPos(msg.playerId, msg.pos);
    } else if (msg.type === 'coin_collected') {
      callbacks.onCoinCollected(msg.coinId, msg.playerId, msg.scores);
    } else if (msg.type === 'timer_sync') {
      callbacks.onTimerSync?.(
        Number(msg.timeLeft ?? 0),
        (msg.phase as MatchPhase) ?? 'waiting'
      );
    } else if (msg.type === 'lobby_state') {
      callbacks.onLobbyState?.(
        msg.connected ?? { p1: false, p2: false },
        msg.ready ?? { p1: false, p2: false }
      );
    } else if (msg.type === 'reset') {
      callbacks.onReset();
    }
    else if (msg.type === 'powerup_collected') {
      callbacks.onPowerUpCollected(msg.powerUpId, msg.playerId); // <--- NUEVO
    }
  });

  function sendJson(payload: unknown) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  return {
    sendPos(pos) {
      sendJson({ type: 'pos', pos });
    },
    claimCoin(coinId) {
      sendJson({ type: 'claim_coin', coinId });
    },
    claimPowerUp(powerUpId) {
      sendJson({ type: 'claim_powerup', powerUpId });
    },
    sendReady() {
      sendJson({ type: 'ready' });
    },
    sendReset() {
      sendJson({ type: 'reset' });
    },
  };
}
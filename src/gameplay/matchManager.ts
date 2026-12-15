import { GAME_CONFIG } from '../config/gameConfig';
import type { CoinEntity } from '../entities/coins';
import { resetCoins } from '../entities/coins';
import type { PlayerEntity } from '../entities/player';
import { resetPlayers } from '../entities/player';
import type { HudController } from '../ui/hud';

export type MatchState = 'waiting' | 'playing' | 'finished';

export interface MatchManager {
  getState: () => MatchState;
  updateTimer: (dt: number, players: PlayerEntity[]) => void;
  syncFromServer: (
    serverTimeLeft: number,
    serverPhase: MatchState,
    players: PlayerEntity[]
  ) => void;
  refreshHud: (players: PlayerEntity[]) => void;
  resetMatch: (players: PlayerEntity[], coins: CoinEntity[]) => void;
}

export function createMatchManager(hud: HudController): MatchManager {
  let state: MatchState = 'waiting';
  let timeLeft: number = GAME_CONFIG.matchDurationSeconds;
  let syncedByServer = false;

  function finishMatch(players: PlayerEntity[]) {
    state = 'finished';
    hud.showEndBanner(players);
  }

  function applyHudState(players: PlayerEntity[]) {
    hud.updateHud(timeLeft, players);
    if (state === 'finished') {
      hud.showEndBanner(players);
    } else {
      hud.hideEndBanner();
    }
  }

  return {
    getState: () => state,

    // Fallback solo si todavía no hay sincronización de reloj desde el servidor
    updateTimer(dt: number, players: PlayerEntity[]) {
      if (syncedByServer || state !== 'playing') return;

      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        hud.updateHud(timeLeft, players);
        finishMatch(players);
        return;
      }

      hud.updateHud(timeLeft, players);
    },

    syncFromServer(
      serverTimeLeft: number,
      serverPhase: MatchState,
      players: PlayerEntity[]
    ) {
      syncedByServer = true;
      timeLeft = Math.max(0, serverTimeLeft);
      state = serverPhase;
      applyHudState(players);
    },

    refreshHud(players: PlayerEntity[]) {
      hud.updateHud(timeLeft, players);
    },

    resetMatch(players: PlayerEntity[], coins: CoinEntity[]) {
      state = syncedByServer ? 'waiting' : 'playing';
      timeLeft = GAME_CONFIG.matchDurationSeconds;
      hud.hideEndBanner();
      resetPlayers(players);
      resetCoins(coins);
      hud.updateHud(timeLeft, players);
    },
  };
}
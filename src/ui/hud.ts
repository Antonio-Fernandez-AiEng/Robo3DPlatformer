import type { PlayerEntity } from '../entities/player';

export interface HudController {
  updateHud: (timeLeft: number, players: PlayerEntity[]) => void;
  showEndBanner: (players: PlayerEntity[]) => void;
  showErrorBanner: (message: string) => void;
  hideEndBanner: () => void;
}

function formatTime(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function createHud(onRestartClick: () => void): HudController {
  const hudEl = document.createElement('div');
  hudEl.style.cssText = `
    position: fixed;
    top: 16px;
    left: 16px;
    display: flex;
    gap: 16px;
    align-items: center;
    padding: 10px 16px;
    border-radius: 10px;
    background: rgba(15, 23, 42, 0.85);
    color: #f8fafc;
    font: 600 16px/1.2 system-ui, sans-serif;
    pointer-events: none;
    z-index: 10;
  `;

  const timerEl = document.createElement('span');
  const p1ScoreEl = document.createElement('span');
  const p2ScoreEl = document.createElement('span');
  p1ScoreEl.style.color = '#38bdf8';
  p2ScoreEl.style.color = '#fb923c';

  hudEl.append(timerEl, p1ScoreEl, p2ScoreEl);
  document.body.appendChild(hudEl);

  const endBannerEl = document.createElement('div');
  endBannerEl.style.cssText = `
    position: fixed;
    inset: 0;
    display: none;
    flex-direction: column;
    gap: 18px;
    align-items: center;
    justify-content: center;
    background: rgba(15, 23, 42, 0.72);
    color: #f8fafc;
    font: 700 28px/1.3 system-ui, sans-serif;
    z-index: 20;
  `;

  const endResultTextEl = document.createElement('div');
  const restartBtnEl = document.createElement('button');
  restartBtnEl.textContent = 'Jugar otra vez (R)';
  restartBtnEl.style.cssText = `
    padding: 10px 20px;
    border: none;
    border-radius: 8px;
    background: #38bdf8;
    color: #0f172a;
    font: 700 16px/1 system-ui, sans-serif;
    cursor: pointer;
  `;

  restartBtnEl.addEventListener('click', onRestartClick);
  endBannerEl.append(endResultTextEl, restartBtnEl);
  document.body.appendChild(endBannerEl);

  return {
    updateHud(timeLeft: number, players: PlayerEntity[]) {
      const p1 = players.find((p) => p.id === 'p1');
      const p2 = players.find((p) => p.id === 'p2');

      timerEl.textContent = `Tiempo: ${formatTime(timeLeft)}`;
      p1ScoreEl.textContent = `P1: ${p1?.score ?? 0}`;
      p2ScoreEl.textContent = `P2: ${p2?.score ?? 0}`;
    },

    showEndBanner(players: PlayerEntity[]) {
      const p1 = players.find((p) => p.id === 'p1');
      const p2 = players.find((p) => p.id === 'p2');

      const s1 = p1?.score ?? 0;
      const s2 = p2?.score ?? 0;

      let winnerText = `Empate (${s1} - ${s2})`;
      if (s1 > s2) winnerText = `¡Gana Player 1! (${s1} - ${s2})`;
      else if (s2 > s1) winnerText = `¡Gana Player 2! (${s2} - ${s1})`;

      endResultTextEl.textContent = `Tiempo agotado — ${winnerText}`;
      restartBtnEl.style.display = 'inline-block';
      endBannerEl.style.display = 'flex';
    },

    showErrorBanner(message: string) {
      endResultTextEl.textContent = message;
      restartBtnEl.style.display = 'none';
      endBannerEl.style.display = 'flex';
    },

    hideEndBanner() {
      endBannerEl.style.display = 'none';
    },
  };
}
import type { PlayerEntity } from '../entities/player';

export interface HudController {
  updateHud: (timeLeft: number, players: PlayerEntity[]) => void;
  showEndBanner: (players: PlayerEntity[]) => void;
  showErrorBanner: (message: string) => void;
  hideEndBanner: () => void;
  showStartMenu: () => void;
  hideStartMenu: () => void;
  updateLobby: (
    connected: Record<'p1' | 'p2', boolean>,
    ready: Record<'p1' | 'p2', boolean>
  ) => void;
}

function formatTime(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function createHud(
  onRestartClick: () => void,
  onPlaySoloClick: () => void,
  onReadyClick: () => void
): HudController {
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
  restartBtnEl.textContent = 'Play Again (R)';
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

  const startMenuEl = document.createElement('div');
  startMenuEl.style.cssText = `
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 16px;
    align-items: center;
    justify-content: center;
    background: rgba(15, 23, 42, 0.82);
    color: #f8fafc;
    font: 700 28px/1.3 system-ui, sans-serif;
    z-index: 25;
  `;

  const menuTitleEl = document.createElement('div');
  menuTitleEl.textContent = 'Select a Game Mode';

  const soloBtnEl = document.createElement('button');
  soloBtnEl.textContent = 'Play Solo';
  soloBtnEl.style.cssText = `
    padding: 12px 24px;
    min-width: 260px;
    border: none;
    border-radius: 8px;
    background: #38bdf8;
    color: #0f172a;
    font: 700 16px/1 system-ui, sans-serif;
    cursor: pointer;
  `;
  soloBtnEl.addEventListener('click', onPlaySoloClick);

  const multiBtnEl = document.createElement('button');
  multiBtnEl.textContent = 'Play with Someone Else';
  multiBtnEl.style.cssText = `
    padding: 12px 24px;
    min-width: 260px;
    border: none;
    border-radius: 8px;
    background: #fb923c;
    color: #0f172a;
    font: 700 16px/1 system-ui, sans-serif;
    cursor: pointer;
  `;

  const lobbyEl = document.createElement('div');
  lobbyEl.style.cssText = `
    display: none;
    flex-direction: column;
    gap: 12px;
    align-items: center;
    font: 600 18px/1.4 system-ui, sans-serif;
  `;

  const p1StatusEl = document.createElement('div');
  const p2StatusEl = document.createElement('div');
  p1StatusEl.textContent = 'Player 1: Waiting...';
  p2StatusEl.textContent = 'Player 2: Waiting...';

  const readyBtnEl = document.createElement('button');
  readyBtnEl.textContent = 'Ready';
  readyBtnEl.style.cssText = `
    padding: 12px 24px;
    min-width: 220px;
    border: none;
    border-radius: 8px;
    background: #22c55e;
    color: #0f172a;
    font: 700 16px/1 system-ui, sans-serif;
    cursor: pointer;
  `;
  readyBtnEl.addEventListener('click', () => {
    readyBtnEl.disabled = true;
    readyBtnEl.textContent = 'Waiting for other player...';
    readyBtnEl.style.opacity = '0.7';
    readyBtnEl.style.cursor = 'not-allowed';
    onReadyClick();
  });

  const backBtnEl = document.createElement('button');
  backBtnEl.textContent = 'Back';
  backBtnEl.style.cssText = `
    padding: 8px 16px;
    border: 1px solid #64748b;
    border-radius: 8px;
    background: transparent;
    color: #cbd5e1;
    font: 600 14px/1 system-ui, sans-serif;
    cursor: pointer;
  `;

  multiBtnEl.addEventListener('click', () => {
    menuTitleEl.textContent = 'Waiting Room';
    soloBtnEl.style.display = 'none';
    multiBtnEl.style.display = 'none';
    lobbyEl.style.display = 'flex';
  });

  backBtnEl.addEventListener('click', () => {
    menuTitleEl.textContent = 'Select a Game Mode';
    soloBtnEl.style.display = 'inline-block';
    multiBtnEl.style.display = 'inline-block';
    lobbyEl.style.display = 'none';
  });

  lobbyEl.append(p1StatusEl, p2StatusEl, readyBtnEl, backBtnEl);
  startMenuEl.append(menuTitleEl, soloBtnEl, multiBtnEl, lobbyEl);
  document.body.appendChild(startMenuEl);

  return {
    updateHud(timeLeft: number, players: PlayerEntity[]) {
      const p1 = players.find((p) => p.id === 'p1');
      const p2 = players.find((p) => p.id === 'p2');

      timerEl.textContent = `Time: ${formatTime(timeLeft)}`;
      p1ScoreEl.textContent = `P1: ${p1?.score ?? 0}`;
      p2ScoreEl.textContent = `P2: ${p2?.score ?? 0}`;
    },

    showEndBanner(players: PlayerEntity[]) {
      const p1 = players.find((p) => p.id === 'p1');
      const p2 = players.find((p) => p.id === 'p2');

      const s1 = p1?.score ?? 0;
      const s2 = p2?.score ?? 0;

      let winnerText = `Draw (${s1} - ${s2})`;
      if (s1 > s2) winnerText = `Player 1 Wins! (${s1} - ${s2})`;
      else if (s2 > s1) winnerText = `Player 2 Wins! (${s2} - ${s1})`;

      endResultTextEl.textContent = `Time's Up — ${winnerText}`;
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

    showStartMenu() {
      menuTitleEl.textContent = 'Select a Game Mode';
      soloBtnEl.style.display = 'inline-block';
      multiBtnEl.style.display = 'inline-block';
      lobbyEl.style.display = 'none';
      readyBtnEl.disabled = false;
      readyBtnEl.textContent = 'Ready';
      readyBtnEl.style.opacity = '1';
      readyBtnEl.style.cursor = 'pointer';
      startMenuEl.style.display = 'flex';
    },

    hideStartMenu() {
      startMenuEl.style.display = 'none';
    },

    updateLobby(
      connected: Record<'p1' | 'p2', boolean>,
      ready: Record<'p1' | 'p2', boolean>
    ) {
      const formatStatus = (c: boolean, r: boolean) =>
        !c ? 'Waiting...' : r ? 'Ready!' : 'Connected (not ready)';
      p1StatusEl.textContent = `Player 1: ${formatStatus(connected.p1, ready.p1)}`;
      p2StatusEl.textContent = `Player 2: ${formatStatus(connected.p2, ready.p2)}`;
    },
  };
}
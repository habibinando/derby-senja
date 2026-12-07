// Derby Senja — bootstrap and game loop: canvas setup, input, sound,
// one match, and the debug handle the test harness drives.
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { SoundBank } from './audio.js';
import { InputTracker } from './input.js';
import { awardGoal, createMatch, endMatch, startMatch, updateMatch } from './match.js';
import { renderGame, showResultScreen, showTitleScreen, updateScoreboard, updateStaminaBar } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

/** The HUD pieces the renderer keeps in step with the match. */
const hud = {
  scoreHome: document.getElementById('score-home'),
  scoreAway: document.getElementById('score-away'),
  clock: document.getElementById('clock'),
  staminaFill: document.getElementById('stamina-fill'),
  staminaLabel: document.getElementById('stamina-label'),
  titleOverlay: document.getElementById('title-overlay'),
  resultOverlay: document.getElementById('result-overlay'),
  resultTitle: document.getElementById('result-title'),
  resultScore: document.getElementById('result-score'),
  status: document.getElementById('status'),
};

const sounds = new SoundBank();
const input = new InputTracker(canvas);
const state = createMatch(sounds);

/** Fit the 960x600 pitch into the window, keeping its shape. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / CANVAS_WIDTH, window.innerHeight / CANVAS_HEIGHT);
  canvas.style.width = `${Math.floor(CANVAS_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(CANVAS_HEIGHT * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// Buttons on the overlays: start, play again, mute.
document.getElementById('start-button').addEventListener('click', () => {
  sounds.unlock();
  sounds.click();
  startMatch(state);
});
document.getElementById('again-button').addEventListener('click', () => {
  sounds.unlock();
  sounds.click();
  startMatch(state);
});
const muteButton = document.getElementById('mute-button');
muteButton.addEventListener('click', () => {
  sounds.unlock();
  muteButton.textContent = sounds.toggleMute() ? 'SUARA: MATI' : 'SUARA: HIDUP';
});

/** One frame: advance the match, draw it, sync the HUD. */
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (state.phase === 'fulltime' && input.pressedOnce('Enter')) {
    sounds.unlock();
    startMatch(state);
  }
  updateMatch(state, dt, input);
  renderGame(ctx, state);
  updateScoreboard(state, hud);
  updateStaminaBar(state, hud);
  showTitleScreen(hud, state.phase === 'title');
  showResultScreen(state, hud);
  hud.status.textContent =
    state.phase === 'playing'
      ? `Senja ${state.score.home}, Malam ${state.score.away}, ${Math.ceil(state.clock)} detik tersisa`
      : '';
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/**
 * Test and screenshot handle: the headless harness drives the match
 * through this, never by editing the game from outside.
 */
window.__derby = {
  state,
  start: () => startMatch(state),
  setScore: (home, away) => {
    state.score.home = home;
    state.score.away = away;
  },
  setClock: (seconds) => {
    state.clock = seconds;
  },
  skipCountdown: () => {
    state.phase = 'playing';
    state.banner = null;
  },
  forceGoal: (team) => {
    if (state.phase === 'playing') awardGoal(state, team);
  },
  endNow: () => {
    if (state.phase === 'playing') endMatch(state);
  },
  snapshot: () => ({
    phase: state.phase,
    clock: state.clock,
    score: { ...state.score },
    ball: { x: state.ball.x, y: state.ball.y, z: state.ball.z, owner: state.ball.owner?.id ?? null },
    controlledId: state.controlled?.id ?? null,
    players: state.players.length,
    winner: state.winner,
  }),
};

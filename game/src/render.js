// Derby Senja — everything the eye sees: a dusk stadium under floodlights,
// a striped pitch with marked areas, readable kits, a ball that reads at
// speed, and the DOM scoreboard with its clock. Canvas only, no images.
import { CANVAS_HEIGHT, CANVAS_WIDTH, GOAL, PHYSICS, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, TEAMS } from './config.js';

/** A tiny seeded random so the crowd never flickers between frames. */
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The crowd: fixed dots in the stands, bouncing when the crowd erupts.
const CROWD = [];
{
  const rand = mulberry32(20261207);
  for (let i = 0; i < 420; i++) {
    const top = rand() < 0.5;
    CROWD.push({
      x: 24 + rand() * (CANVAS_WIDTH - 48),
      y: top ? 8 + rand() * 34 : CANVAS_HEIGHT - 42 + rand() * 34,
      color: ['#f5a623', '#e5e7eb', '#3b82f6', '#f472b6', '#34d399', '#fbbf24'][Math.floor(rand() * 6)],
      phase: rand() * Math.PI * 2,
      size: 2 + rand() * 2,
    });
  }
}

/** Dusk sky, stands and four floodlight glows behind the pitch. */
export function drawStadium(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  sky.addColorStop(0, '#2b1b4d');
  sky.addColorStop(0.45, '#1a1233');
  sky.addColorStop(1, '#0e0a1f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Stands: dark bands top and bottom, dotted with the crowd.
  ctx.fillStyle = '#17112b';
  ctx.fillRect(0, 0, CANVAS_WIDTH, 48);
  ctx.fillRect(0, CANVAS_HEIGHT - 48, CANVAS_WIDTH, 48);
  const bounce = state.crowdExcitement;
  for (const fan of CROWD) {
    const lift = bounce > 0.05 ? Math.abs(Math.sin(state.time * 9 + fan.phase)) * bounce * 5 : 0;
    ctx.fillStyle = fan.color;
    ctx.globalAlpha = 0.55 + bounce * 0.45;
    ctx.fillRect(fan.x, fan.y - lift, fan.size, fan.size);
  }
  ctx.globalAlpha = 1;

  // Floodlight cones from the four corners, soft and warm.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [cx, cy] of [[70, 60], [CANVAS_WIDTH - 70, 60], [70, CANVAS_HEIGHT - 60], [CANVAS_WIDTH - 70, CANVAS_HEIGHT - 60]]) {
    const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 260);
    glow.addColorStop(0, 'rgba(255, 236, 180, 0.20)');
    glow.addColorStop(1, 'rgba(255, 236, 180, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 260, cy - 260, 520, 520);
  }
  ctx.restore();
}

/** Striped grass and every marked line a soccer pitch needs. */
export function drawPitch(ctx) {
  const stripeCount = 12;
  const stripeWidth = (PITCH.right - PITCH.left) / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9a4c' : '#358a44';
    ctx.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.bottom - PITCH.top);
  }
  // Mowing sheen: a soft diagonal light across the grass.
  const sheen = ctx.createLinearGradient(PITCH.left, PITCH.top, PITCH.right, PITCH.bottom);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, PITCH.top);
  ctx.lineTo(PITCH_CENTER_X, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [1, -1]) {
    const x0 = side === 1 ? PITCH.left : PITCH.right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 118), PITCH_CENTER_Y - 138, 118, 276);
    ctx.strokeRect(Math.min(x0, x0 + dir * 46), PITCH_CENTER_Y - 82, 46, 164);
    ctx.beginPath();
    ctx.arc(x0 + dir * 82, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs: only the quarter inside the pitch.
  const corners = [
    [PITCH.left, PITCH.top, 0, Math.PI / 2],
    [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
    [PITCH.left, PITCH.bottom, -Math.PI / 2, 0],
    [PITCH.right, PITCH.bottom, Math.PI, (Math.PI * 3) / 2],
  ];
  for (const [cx, cy, start, end] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, start, end);
    ctx.stroke();
  }
}

/** Goals: white posts and a net drawn as a fine grid. */
export function drawGoals(ctx) {
  for (const side of ['left', 'right']) {
    const x0 = side === 'left' ? PITCH.left : PITCH.right;
    const dir = side === 'left' ? -1 : 1;
    // Net.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), GOAL.top, GOAL.depth, GOAL.bottom - GOAL.top);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    for (let y = GOAL.top; y <= GOAL.bottom; y += 12) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + dir * GOAL.depth, y);
      ctx.stroke();
    }
    for (let x = 0; x <= GOAL.depth; x += 8) {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * x, GOAL.top);
      ctx.lineTo(x0 + dir * x, GOAL.bottom);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, GOAL.top);
    ctx.lineTo(x0 + dir * GOAL.depth, GOAL.top);
    ctx.lineTo(x0 + dir * GOAL.depth, GOAL.bottom);
    ctx.lineTo(x0, GOAL.bottom);
    ctx.stroke();
  }
}

/** A ring and arrow over the player the user drives. */
export function drawControlledMarker(ctx, state) {
  const player = state.controlled;
  if (!player || state.phase === 'title' || state.phase === 'fulltime') return;
  const bob = Math.sin(state.time * 5) * 3;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PHYSICS.playerRadius + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(player.x, player.y - PHYSICS.playerRadius - 16 + bob);
  ctx.lineTo(player.x - 6, player.y - PHYSICS.playerRadius - 25 + bob);
  ctx.lineTo(player.x + 6, player.y - PHYSICS.playerRadius - 25 + bob);
  ctx.closePath();
  ctx.fill();
}

/** The ten players: shadow, kit circle, trim ring and shirt number. */
export function drawPlayers(ctx, state) {
  for (const player of state.players) {
    const team = TEAMS[player.team];
    // Ground shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PHYSICS.playerRadius - 2, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit.
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PHYSICS.playerRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PHYSICS.playerRadius - 4, 0, Math.PI * 2);
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = player.team === 'home' ? '#1a1206' : '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    // A tired player shows a small ring of effort.
    if (player.stamina < 25) {
      ctx.strokeStyle = 'rgba(255, 80, 80, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PHYSICS.playerRadius + 3, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * player.stamina) / 100);
      ctx.stroke();
    }
  }
}

/** The ball: a ground shadow, a motion trail, and the ball itself lifted by z. */
export function drawBall(ctx, state) {
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  // Shadow stays on the grass even when the ball rises.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trail when it travels fast.
  if (speed > 320) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y - ball.z);
    ctx.lineTo(ball.x - (ball.vx / speed) * 26, ball.y - ball.z - (ball.vy / speed) * 26);
    ctx.stroke();
  }
  const by = ball.y - ball.z;
  // A soft halo so the ball reads against grass and kits alike, at speed.
  const halo = ctx.createRadialGradient(ball.x, by, 2, ball.x, by, PHYSICS.ballRadius + 8);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(ball.x, by, PHYSICS.ballRadius + 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, PHYSICS.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(ball.x - 2, by - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3, by + 2.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

/** Confetti pieces from a goal, falling and fading. */
export function drawConfetti(ctx, state) {
  for (const effect of state.effects) {
    if (effect.kind !== 'confetti') continue;
    ctx.globalAlpha = Math.max(0, 1 - effect.age / effect.life);
    ctx.fillStyle = effect.color;
    ctx.fillRect(effect.x - effect.size / 2, effect.y - effect.size / 2, effect.size, effect.size * 0.7);
  }
  ctx.globalAlpha = 1;
}

/** The big centre text: countdown, kick-off, GOL! */
export function drawBanner(ctx, state) {
  if (!state.banner) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = state.banner === 'GOL!' ? '#f5a623' : '#ffffff';
  ctx.fillText(state.banner, PITCH_CENTER_X, PITCH_CENTER_Y - 10);
  ctx.restore();
}

/** One full frame of the game, in draw order. */
export function renderGame(ctx, state) {
  drawStadium(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  drawBall(ctx, state);
  drawPlayers(ctx, state);
  drawControlledMarker(ctx, state);
  drawConfetti(ctx, state);
  drawBanner(ctx, state);
}

// ---- DOM scoreboard: the score, the clock and the stamina bar ----

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Score and clock, kept in step with the match every frame. */
export function updateScoreboard(state, hud) {
  hud.scoreHome.textContent = String(state.score.home);
  hud.scoreAway.textContent = String(state.score.away);
  hud.clock.textContent = formatClock(state.clock);
  hud.clock.classList.toggle('urgent', state.clock <= 15 && state.phase === 'playing');
}

/** The stamina bar of the player the user drives. */
export function updateStaminaBar(state, hud) {
  const player = state.controlled;
  if (!player) return;
  const pct = Math.max(0, Math.min(100, player.stamina));
  hud.staminaFill.style.width = `${pct}%`;
  hud.staminaFill.classList.toggle('low', pct < 25);
  hud.staminaLabel.textContent = `STAMINA #${player.number}`;
}

/** Title screen on, game hidden behind it; off once play starts. */
export function showTitleScreen(hud, visible) {
  hud.titleOverlay.classList.toggle('hidden', !visible);
}

/** Full-time result: who won, the final score, and play again. */
export function showResultScreen(state, hud) {
  const { home, away } = state.score;
  if (state.phase === 'fulltime') {
    const title =
      state.winner === 'home' ? 'SENJA MENANG!' : state.winner === 'away' ? 'MALAM MENANG' : 'SERI!';
    hud.resultTitle.textContent = title;
    hud.resultTitle.classList.toggle('win', state.winner === 'home');
    hud.resultScore.textContent = `${home} — ${away}`;
    hud.resultOverlay.classList.remove('hidden');
  } else {
    hud.resultOverlay.classList.add('hidden');
  }
}

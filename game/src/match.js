// Derby Senja — the match: phases, clock, goals, kickoffs and the end.
// Title -> countdown -> playing -> (goal) -> playing -> full time.
// The clock only runs while play is live, and a match always ends:
// at 0:00 the whistle goes and the result screen comes up.
import { GOAL, MATCH_SECONDS, PITCH, TIMING } from './config.js';
import { createBall, handlePlayerBallContact, resetBallForKickoff, shootBall, stepBall, passBall } from './physics.js';
import { createTeams, movePlayerToward, nearestPlayerToBall, nearestPlayerToPoint, resetPositions, updateStamina } from './players.js';
import { choosePassTarget, shotAim, updateGoalkeeper, updateOpponentAI, updateTeammateSupport } from './ai.js';

/** A fresh match, waiting on the title screen. */
export function createMatch(sounds) {
  const players = createTeams();
  return {
    sounds,
    phase: 'title',
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players,
    ball: createBall(),
    controlled: players.find((p) => p.team === 'home' && p.role === 'FW'),
    countdown: 0,
    goalTimer: 0,
    banner: null,
    bannerTimer: 0,
    effects: [],
    crowdExcitement: 0,
    time: 0,
    winner: null,
    lastGoalTeam: null,
    kickoffTeam: 'home',
    kickoffProtection: 0,
    gkHoldTimer: 0,
    manualControlUntil: 0,
  };
}

/** Reset everything and run the 3-2-1 countdown. */
export function startMatch(state) {
  state.score = { home: 0, away: 0 };
  state.clock = MATCH_SECONDS;
  state.winner = null;
  state.lastGoalTeam = null;
  state.kickoffTeam = 'home';
  state.effects = [];
  state.crowdExcitement = 0;
  resetPositions(state.players);
  resetBallForKickoff(state, 'home');
  state.controlled = state.ball.owner;
  state.kickoffProtection = 1.2;
  state.phase = 'countdown';
  state.countdown = TIMING.countdownStep * 3;
  state.banner = '3';
  state.bannerTimer = TIMING.countdownStep;
  state.sounds.whistle(1);
}

/** A goal: score it, celebrate it, then kick off again. */
export function awardGoal(state, team) {
  state.score[team] += 1;
  state.lastGoalTeam = team;
  state.phase = 'goal';
  state.goalTimer = TIMING.goalCelebration;
  state.banner = 'GOL!';
  state.bannerTimer = TIMING.goalCelebration;
  state.crowdExcitement = 1;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  spawnConfetti(state, team);
  state.sounds.crowdCheer();
  state.sounds.whistle(1);
}

/** The clock hit zero: whistle three times and show the result. */
export function endMatch(state) {
  state.phase = 'fulltime';
  state.clock = 0;
  state.banner = null;
  const { home, away } = state.score;
  state.winner = home > away ? 'home' : away > home ? 'away' : 'draw';
  state.sounds.fullTimeWhistle();
}

/** Confetti bursting from the goal that was just scored in. */
export function spawnConfetti(state, team) {
  const gx = team === 'home' ? PITCH.right : PITCH.left;
  const colors = ['#f5a623', '#ffffff', '#3b82f6', '#f472b6', '#34d399'];
  for (let i = 0; i < 90; i++) {
    state.effects.push({
      kind: 'confetti',
      x: gx + (Math.random() * 60 - 30),
      y: GOAL.centerY + (Math.random() * 140 - 70),
      vx: (Math.random() - 0.5) * 260,
      vy: -(40 + Math.random() * 220),
      life: 1.4 + Math.random() * 0.8,
      age: 0,
      color: colors[i % colors.length],
      size: 3 + Math.random() * 4,
    });
  }
}

/** Confetti falls and fades; the crowd calms down after a goal. */
export function updateEffects(state, dt) {
  for (const effect of state.effects) {
    effect.age += dt;
    effect.x += effect.vx * dt;
    effect.y += effect.vy * dt;
    effect.vy += 320 * dt;
  }
  state.effects = state.effects.filter((e) => e.age < e.life);
  state.crowdExcitement = Math.max(0, state.crowdExcitement - dt * 0.25);
}

/**
 * The player the user drives: WASD/arrows to run, Space to shoot toward
 * the goal they attack, Shift to pass to the best teammate, click a
 * teammate to take control of them.
 */
export function updateControlledPlayer(state, dt, input) {
  const player = state.controlled;
  if (!player) return;

  const click = input.takeClick();
  if (click) {
    const picked = nearestPlayerToPoint(state.players, 'home', click.x, click.y);
    if (picked && !picked.isGK && Math.hypot(picked.x - click.x, picked.y - click.y) < 46) {
      state.controlled = picked;
      state.manualControlUntil = state.time + 3;
      state.sounds.click();
      return;
    }
  }

  const move = input.moveVector();
  const moving = move.x !== 0 || move.y !== 0;
  if (moving) {
    movePlayerToward(player, player.x + move.x * 120, player.y + move.y * 120, dt, 1);
  } else {
    player.vx = 0;
    player.vy = 0;
  }
  updateStamina(player, dt, moving);

  if (state.ball.owner !== player) return;
  if (input.pressedOnce('Space')) {
    const aim = shotAim(player);
    shootBall(state.ball, player, aim.x, aim.y, 1);
    state.sounds.kick(1);
  } else if (input.pressedOnce('ShiftLeft') || input.pressedOnce('ShiftRight')) {
    const target = choosePassTarget(state, player);
    if (target) {
      passBall(state.ball, player, target);
      state.sounds.kick(0.7);
    }
  }
}

/** Who the user drives: the owner when Senja has the ball, else the nearest. */
export function autoSelectControlled(state) {
  if (state.time < state.manualControlUntil) return;
  const ball = state.ball;
  if (ball.owner && ball.owner.team === 'home') {
    state.controlled = ball.owner;
    return;
  }
  const nearest = nearestPlayerToBall(state.players, 'home', ball, false);
  if (nearest) state.controlled = nearest;
}

/** One frame of the match, whatever phase it is in. */
export function updateMatch(state, dt, input) {
  state.time += dt;
  updateEffects(state, dt);
  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) state.banner = null;
  }

  if (state.phase === 'title') {
    if (input.anyKeyPressed || input.takeClick()) {
      state.sounds.unlock();
      startMatch(state);
    }
    return;
  }

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const step = Math.ceil(state.countdown / TIMING.countdownStep);
    state.banner = step > 0 ? String(step) : 'MULAI!';
    state.bannerTimer = Math.max(state.bannerTimer, 0.1);
    if (state.countdown <= 0) {
      state.phase = 'playing';
      state.banner = 'MULAI!';
      state.bannerTimer = 0.7;
      state.sounds.whistle(1);
    }
    return;
  }

  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      resetPositions(state.players);
      const conceding = state.lastGoalTeam === 'home' ? 'away' : 'home';
      resetBallForKickoff(state, conceding);
      state.controlled = state.ball.owner;
      state.kickoffProtection = 1.2;
      state.phase = 'playing';
    }
    return;
  }

  if (state.phase === 'fulltime') return;

  // Playing: the clock runs, and only here.
  state.clock -= dt;
  if (state.kickoffProtection > 0) state.kickoffProtection -= dt;
  if (state.clock <= 0) {
    endMatch(state);
    return;
  }

  autoSelectControlled(state);
  updateControlledPlayer(state, dt, input);
  updateTeammateSupport(state, dt);
  updateOpponentAI(state, dt);
  for (const player of state.players) {
    if (player.isGK) updateGoalkeeper(state, player, dt);
    if (player !== state.controlled) {
      updateStamina(player, dt, Math.hypot(player.vx, player.vy) > 12);
    }
  }

  handlePlayerBallContact(state, dt);
  if (!state.ball.owner) {
    const goal = stepBall(state.ball, dt);
    if (goal) awardGoal(state, goal);
  }
}

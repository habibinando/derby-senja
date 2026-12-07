// Derby Senja — the ball: flight, bounces, goals, shooting and passing.
// The ball has a height (z) so a shot visibly lifts off the grass and falls
// back; while it is high, no foot can touch it.
import { GOAL, PHYSICS, PITCH } from './config.js';

/** A fresh ball at the centre spot, still, on the grass. */
export function createBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null,
    lastTouch: null,
    intendedReceiver: null,
    // Seconds after a shot or pass during which nobody may pick the ball
    // up: without this the passer re-traps their own ball on the next frame.
    pickupDelay: 0,
  };
}

/** True while the ball is on the grass and a foot can reach it. */
export function ballIsPlayable(ball) {
  return ball.z < 12;
}

/**
 * Move the ball one step: drag, gravity on its height, bounces off the
 * pitch walls. Returns 'home' or 'away' when it crosses a goal line
 * inside the mouth and under the bar, otherwise null.
 */
export function stepBall(ball, dt) {
  const drag = Math.exp(-PHYSICS.ballDrag * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= PHYSICS.ballGravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  const r = PHYSICS.ballRadius;
  const inMouth = ball.y > GOAL.top && ball.y < GOAL.bottom;
  const underBar = ball.z < GOAL.crossbarHeight;

  // Top and bottom walls always bounce.
  if (ball.y - r < PITCH.top) {
    ball.y = PITCH.top + r;
    ball.vy = Math.abs(ball.vy) * PHYSICS.wallBounce;
  }
  if (ball.y + r > PITCH.bottom) {
    ball.y = PITCH.bottom - r;
    ball.vy = -Math.abs(ball.vy) * PHYSICS.wallBounce;
  }

  // Left goal line: away scores when the ball crosses inside the mouth.
  if (ball.x - r < PITCH.left) {
    if (inMouth && underBar) return 'away';
    ball.x = PITCH.left + r;
    ball.vx = Math.abs(ball.vx) * PHYSICS.wallBounce;
  }
  // Right goal line: home scores the same way.
  if (ball.x + r > PITCH.right) {
    if (inMouth && underBar) return 'home';
    ball.x = PITCH.right - r;
    ball.vx = -Math.abs(ball.vx) * PHYSICS.wallBounce;
  }
  return null;
}

/** A shot: fast, rising, aimed at the opponent's goal with a little spread. */
export function shootBall(ball, shooter, aimX, aimY, power = 1) {
  const dx = aimX - shooter.x;
  const dy = aimY - shooter.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = PHYSICS.shootSpeed * power;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = PHYSICS.shootRise * (0.7 + 0.3 * power);
  ball.owner = null;
  ball.intendedReceiver = null;
  ball.lastTouch = shooter.team;
  ball.pickupDelay = 0.25;
}

/** A pass: the ball travels to where the receiver will be, not where they are. */
export function passBall(ball, passer, receiver) {
  const lead = 0.35;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const dx = tx - passer.x;
  const dy = ty - passer.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * PHYSICS.passSpeed;
  ball.vy = (dy / dist) * PHYSICS.passSpeed;
  ball.vz = 0;
  ball.owner = null;
  ball.intendedReceiver = receiver;
  ball.lastTouch = passer.team;
  ball.pickupDelay = 0.25;
}

/**
 * Feet meeting the ball: an owner dribbles it just ahead of their run,
 * a loose ball is picked up by the nearest foot, and an opponent who
 * closes in steals it (with a short cooldown so it never flickers).
 */
export function handlePlayerBallContact(state, dt) {
  const { ball, players } = state;
  for (const player of players) {
    if (player.stealCooldown > 0) player.stealCooldown -= dt;
  }

  if (ball.owner) {
    const owner = ball.owner;
    ball.x = owner.x + owner.facingX * PHYSICS.dribbleOffset;
    ball.y = owner.y + owner.facingY * PHYSICS.dribbleOffset;
    ball.z = 0;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    if (!ballIsPlayable(ball)) return;
    // Right after a kickoff the taker is protected, like the 9.15 m rule:
    // opponents must give them a moment before they can tackle.
    if (state.kickoffProtection > 0) return;
    for (const other of players) {
      if (other.team === owner.team || other.stealCooldown > 0) continue;
      const d = Math.hypot(other.x - ball.x, other.y - ball.y);
      if (d < PHYSICS.stealRadius) {
        owner.stealCooldown = PHYSICS.stealCooldown;
        ball.owner = other;
        ball.lastTouch = other.team;
        return;
      }
    }
    return;
  }

  if (ball.pickupDelay > 0) ball.pickupDelay -= dt;
  if (!ballIsPlayable(ball)) return;
  if (ball.pickupDelay > 0) return;
  let best = null;
  let bestDist = PHYSICS.stealRadius + 6;
  for (const player of players) {
    if (player.stealCooldown > 0) continue;
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best.team;
    ball.intendedReceiver = null;
  }
}

/** Centre spot, still, owned by the kicking team's forward. */
export function resetBallForKickoff(state, kickingTeam) {
  const ball = state.ball;
  ball.x = (PITCH.left + PITCH.right) / 2;
  ball.y = (PITCH.top + PITCH.bottom) / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.intendedReceiver = null;
  ball.lastTouch = kickingTeam;
  ball.pickupDelay = 0;
  ball.owner = state.players.find((p) => p.team === kickingTeam && p.role === 'FW') ?? null;
}

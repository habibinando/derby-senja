// Derby Senja — the ten players: formation, running, stamina, dribbling.
// A player is a circle with a team, a role and a tank of stamina; running
// drains it, standing still refills it, and a gassed player runs slower,
// so shaping a move beats chasing the ball all match.
import { FORMATION_HOME, PHYSICS, PITCH, STAMINA, TEAMS } from './config.js';

let nextId = 1;

/** Build both teams from the home formation; away mirrors it. */
export function createTeams() {
  const players = [];
  for (const [teamKey, team] of Object.entries(TEAMS)) {
    FORMATION_HOME.forEach((spot, index) => {
      const x = team.attacksRight
        ? spot.x
        : PITCH.left + PITCH.right - spot.x;
      players.push({
        id: nextId++,
        team: teamKey,
        role: spot.role,
        number: index + 1,
        home: teamKey === 'home',
        isGK: spot.role === 'GK',
        x,
        y: spot.y,
        vx: 0,
        vy: 0,
        facingX: team.attacksRight ? 1 : -1,
        facingY: 0,
        stamina: STAMINA.max,
        stealCooldown: 0,
        homeX: x,
        homeY: spot.y,
      });
    });
  }
  return players;
}

/** Back to the formation spots, fresh legs, no one moving. */
export function resetPositions(players) {
  for (const player of players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.stamina = STAMINA.max;
    player.stealCooldown = 0;
    player.facingX = player.home ? 1 : -1;
    player.facingY = 0;
  }
}

/** Speed factor from stamina: full pace until the tank runs low. */
export function playerSpeedFactor(player) {
  if (player.stamina <= STAMINA.tiredBelow) return STAMINA.tiredSpeedFactor;
  return 0.7 + (0.3 * player.stamina) / STAMINA.max;
}

/**
 * Run toward a target point. Returns true while the player is moving.
 * Speed is the base pace scaled by stamina and the caller's factor.
 */
export function movePlayerToward(player, targetX, targetY, dt, speedScale = 1) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 3) {
    player.vx = 0;
    player.vy = 0;
    return false;
  }
  const base = player.isGK ? PHYSICS.goalkeeperSpeed : PHYSICS.playerSpeed;
  const speed = base * playerSpeedFactor(player) * speedScale;
  const step = Math.min(dist, speed * dt);
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.facingX = dx / dist;
  player.facingY = dy / dist;
  clampPlayerToPitch(player);
  return true;
}

/** Players stay on the grass (goalkeepers may step into their mouth). */
export function clampPlayerToPitch(player) {
  const r = PHYSICS.playerRadius;
  const depth = player.isGK ? GOAL_DEPTH_ALLOWANCE : 0;
  player.x = Math.max(PITCH.left - depth + r * 0.4, Math.min(PITCH.right + depth - r * 0.4, player.x));
  player.y = Math.max(PITCH.top + r, Math.min(PITCH.bottom - r, player.y));
}
const GOAL_DEPTH_ALLOWANCE = 14;

/** Drain while running, refill while still: the stamina economy. */
export function updateStamina(player, dt, moving) {
  if (moving) {
    player.stamina = Math.max(0, player.stamina - STAMINA.drainPerSecondMoving * dt);
  } else {
    player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regenPerSecondIdle * dt);
  }
}

/** The closest player of a team to the ball (optionally skipping keepers). */
export function nearestPlayerToBall(players, teamId, ball, includeGK = true) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    if (player.team !== teamId) continue;
    if (!includeGK && player.isGK) continue;
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

/** The closest player of a team to a point, used for click switching. */
export function nearestPlayerToPoint(players, teamId, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    if (player.team !== teamId) continue;
    const d = Math.hypot(player.x - x, player.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

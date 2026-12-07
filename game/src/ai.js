// Derby Senja — the brains: opponent AI, teammate support runs and
// goalkeepers. Nobody stands still: the nearest player presses the ball,
// the rest hold a shape that slides toward it, and a keeper tracks the
// ball along their line and rushes out when it comes close.
import { GOAL, PHYSICS, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y } from './config.js';
import { movePlayerToward, nearestPlayerToBall } from './players.js';
import { passBall, shootBall } from './physics.js';

/** Which goal a team attacks: its x coordinate on the pitch. */
export function attackGoalX(team) {
  return team === 'home' ? PITCH.right : PITCH.left;
}

/** Distance from a player to the goal they attack. */
export function distanceToAttackGoal(player) {
  const gx = attackGoalX(player.team);
  return Math.hypot(gx - player.x, GOAL.centerY - player.y);
}

/**
 * Pick a pass: the teammate furthest up the pitch who is open, weighted
 * by forward progress, space around them and how far the ball must travel.
 */
export function choosePassTarget(state, passer) {
  const team = passer.team;
  const goalX = attackGoalX(team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== team || mate === passer || mate.isGK) continue;
    const forward = team === 'home' ? mate.x - passer.x : passer.x - mate.x;
    let nearestOpponent = Infinity;
    for (const opp of state.players) {
      if (opp.team === team) continue;
      nearestOpponent = Math.min(nearestOpponent, Math.hypot(opp.x - mate.x, opp.y - mate.y));
    }
    const dist = Math.hypot(mate.x - passer.x, mate.y - passer.y);
    const score = forward * 1.6 + Math.min(nearestOpponent, 160) - dist * 0.55;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Shoot when close enough to the goal to make it worth trying. */
export function shouldShoot(player) {
  return distanceToAttackGoal(player) < 250;
}

/** Aim at the far corner from the shooter's line, with a little spread. */
export function shotAim(player) {
  const gx = attackGoalX(player.team);
  const farCorner = player.y < GOAL.centerY ? GOAL.bottom - 18 : GOAL.top + 18;
  return { x: gx, y: farCorner + (Math.random() * 24 - 12) };
}

/** The away team, fully AI: chase, press, dribble up and shoot. */
export function updateOpponentAI(state, dt) {
  const { ball, players } = state;
  const away = players.filter((p) => p.team === 'away' && !p.isGK);
  const owner = ball.owner;

  if (owner && owner.team === 'away') {
    // Dribble at the home goal; shoot when in range, pass when pressed.
    const goalX = attackGoalX('away');
    const pressed = players.some(
      (p) => p.team === 'home' && Math.hypot(p.x - owner.x, p.y - owner.y) < 34,
    );
    if (shouldShoot(owner)) {
      const aim = shotAim(owner);
      shootBall(ball, owner, aim.x, aim.y, 1);
      state.sounds.kick(1);
    } else if (pressed) {
      const target = choosePassTarget(state, owner);
      if (target) {
        passBall(ball, owner, target);
        state.sounds.kick(0.7);
      } else {
        movePlayerToward(owner, goalX, GOAL.centerY, dt, 0.95);
      }
    } else {
      movePlayerToward(owner, goalX, GOAL.centerY + (owner.y - GOAL.centerY) * 0.4, dt, 0.95);
    }
    // The rest push up in support of the attack.
    for (const mate of away) {
      if (mate === owner) continue;
      movePlayerToward(mate, mate.homeX - 120, mate.homeY + (ball.y - mate.homeY) * 0.3, dt, 0.8);
    }
    return;
  }

  // No away possession: the nearest outfield player hunts the ball,
  // the rest drop into a shape shifted toward it.
  const chaser = nearestPlayerToBall(players, 'away', ball, false);
  for (const mate of away) {
    if (mate === chaser) {
      movePlayerToward(mate, ball.x, ball.y, dt, 1);
    } else {
      const shiftX = (ball.x - PITCH_CENTER_X) * 0.22;
      const shiftY = (ball.y - PITCH_CENTER_Y) * 0.22;
      movePlayerToward(mate, mate.homeX + shiftX, mate.homeY + shiftY, dt, 0.75);
    }
  }
}

/** Home teammates without the ball: support runs and shape, never statues. */
export function updateTeammateSupport(state, dt) {
  const { ball, players, controlled } = state;
  const mates = players.filter((p) => p.team === 'home' && !p.isGK && p !== controlled);
  const homeOwns = ball.owner && ball.owner.team === 'home';

  for (const mate of mates) {
    if (homeOwns) {
      // Attacking shape: push up, the forward runs beyond the ball.
      const push = mate.role === 'FW' ? 110 : 55;
      const shiftX = (ball.x - PITCH_CENTER_X) * 0.3;
      const shiftY = (ball.y - PITCH_CENTER_Y) * 0.25;
      movePlayerToward(mate, mate.homeX + push + shiftX, mate.homeY + shiftY, dt, 0.8);
    } else {
      // Defending shape: the nearest presses, the rest hold and slide.
      const presser = nearestPlayerToBall(players, 'home', ball, false);
      if (mate === presser && mate !== controlled) {
        movePlayerToward(mate, ball.x, ball.y, dt, 0.95);
      } else {
        const shiftX = (ball.x - PITCH_CENTER_X) * 0.18;
        const shiftY = (ball.y - PITCH_CENTER_Y) * 0.18;
        movePlayerToward(mate, mate.homeX + shiftX, mate.homeY + shiftY, dt, 0.7);
      }
    }
  }
}

/**
 * A goalkeeper: patrols the line tracking the ball, rushes out when the
 * ball comes close and fast, and plays it out to a defender when they
 * end up holding it.
 */
export function updateGoalkeeper(state, keeper, dt) {
  const { ball } = state;
  const ownGoalX = keeper.team === 'home' ? PITCH.left : PITCH.right;
  const lineX = keeper.team === 'home' ? ownGoalX + 26 : ownGoalX - 26;

  if (ball.owner === keeper) {
    state.gkHoldTimer = (state.gkHoldTimer ?? 0) + dt;
    if (state.gkHoldTimer > 0.45) {
      const defenders = state.players.filter((p) => p.team === keeper.team && p.role === 'DF');
      const target = defenders[0] ?? null;
      if (target) {
        passBall(ball, keeper, target);
        state.sounds.kick(0.6);
      }
      state.gkHoldTimer = 0;
    }
    return;
  }
  state.gkHoldTimer = 0;

  const distToBall = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  const ballComingIn =
    (keeper.team === 'home' && ball.vx < -120) || (keeper.team === 'away' && ball.vx > 120);
  if (distToBall < 120 && ballComingIn) {
    // Rush out and smother it.
    movePlayerToward(keeper, ball.x, ball.y, dt, 1);
    return;
  }
  const trackY = Math.max(GOAL.top + 12, Math.min(GOAL.bottom - 12, ball.y));
  const guardY = GOAL.centerY + (trackY - GOAL.centerY) * 0.85;
  movePlayerToward(keeper, lineX, guardY, dt, 0.9);
}

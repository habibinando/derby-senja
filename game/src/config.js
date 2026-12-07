// Derby Senja — tunables: pitch, teams, physics and match length.
// One place for every number the other modules share, so a tweak here
// retunes the whole game without touching its logic.
export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 600;

// The pitch rectangle the ball and players live inside (canvas pixels).
export const PITCH = { left: 48, top: 56, right: 912, bottom: 544 };
export const PITCH_WIDTH = PITCH.right - PITCH.left;
export const PITCH_HEIGHT = PITCH.bottom - PITCH.top;
export const PITCH_CENTER_X = (PITCH.left + PITCH.right) / 2;
export const PITCH_CENTER_Y = (PITCH.top + PITCH.bottom) / 2;

// Goal mouths sit on the left and right goal lines, opening outward.
export const GOAL = {
  top: 240,
  bottom: 360,
  depth: 22,
  crossbarHeight: 26,
  centerY: 300,
};

// A match is two real minutes; the clock only runs while play is live.
export const MATCH_SECONDS = 120;

// Two original clubs for the dusk derby. Home (Senja) attacks right,
// away (Malam) attacks left.
export const TEAMS = {
  home: {
    id: 'home',
    name: 'SENJA',
    short: 'SEN',
    color: '#f5a623',
    dark: '#a86f08',
    trim: '#fff3d6',
    attacksRight: true,
  },
  away: {
    id: 'away',
    name: 'MALAM',
    short: 'MAL',
    color: '#3b82f6',
    dark: '#1d4ed8',
    trim: '#dbeafe',
    attacksRight: false,
  },
};

// Starting shape: goalkeeper, two defenders, one midfielder, one forward.
// Each entry is [x, y] in canvas pixels, for the home side; away mirrors it.
export const FORMATION_HOME = [
  { role: 'GK', x: 96, y: 300 },
  { role: 'DF', x: 268, y: 176 },
  { role: 'DF', x: 268, y: 424 },
  { role: 'MF', x: 440, y: 300 },
  { role: 'FW', x: 576, y: 300 },
];

export const PHYSICS = {
  playerRadius: 13,
  ballRadius: 8.5,
  // Base running speed; stamina scales it between 0.55x and 1x.
  playerSpeed: 178,
  goalkeeperSpeed: 205,
  // Ball drag per second and the bounce off the pitch walls.
  ballDrag: 1.15,
  wallBounce: 0.62,
  // A shot leaves the foot fast and climbs: the ball's height (z) rises
  // then falls back to the grass, so a shot visibly lifts off the pitch.
  shootSpeed: 560,
  shootRise: 210,
  passSpeed: 400,
  dribbleOffset: 15,
  // How close a foot must get to take a loose ball, and the pause after
  // a steal so possession does not flicker between two players.
  stealRadius: 20,
  stealCooldown: 0.6,
  // Gravity pulls a rising ball back down (pixels per second squared).
  ballGravity: 620,
};

export const STAMINA = {
  max: 100,
  drainPerSecondMoving: 9,
  regenPerSecondIdle: 14,
  // Below this a player is gassed and runs at the slow factor.
  tiredBelow: 25,
  tiredSpeedFactor: 0.55,
};

export const TIMING = {
  countdownStep: 0.75,
  goalCelebration: 2.6,
  kickoffPause: 0.9,
};

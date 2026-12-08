// Pocket Pitch: the numbers that shape the game. One place for every constant so
// tuning the feel never means hunting through the rules or the renderer.
export const CANVAS = { width: 1280, height: 720 };

// The pitch sits inside the stands; the crowd ring lives in the margin around it.
export const PITCH = { x: 96, y: 96, width: 1088, height: 528 };
export const GOAL = { mouth: 176, depth: 30, post: 6 };

// A match is one half of two minutes: short enough to finish, long enough to matter.
export const MATCH = { seconds: 120, goalPause: 2.6, kickoffPause: 1.2 };

export const PLAYER = {
  radius: 13,
  walk: 238,
  sprint: 338,
  // A tackle only lands when the tackler has had a breather since the last one.
  tackleCooldown: 0.55,
  // The dribble pocket: how far ahead of the carrier the ball sits.
  dribbleGap: 15,
  dribbleMaxSpeed: 300,
};

export const BALL = {
  radius: 8,
  // Rolling friction: velocity decays by this fraction every second.
  friction: 1.4,
  // A shot leaves the ground: its rise and the gravity that brings it back.
  // Tuned so a shot from inside shooting range is still under the bar when it
  // reaches the line, while visibly lifting off the grass on its way.
  shotRise: 150,
  gravity: 700,
  passSpeed: 400,
  shotSpeed: 780,
  // A loose ball slower than this can be trapped and dribbled.
  trapSpeed: 320,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 38,
  regen: 20,
  // Below this a sprint will not start; it re-arms above the floor.
  floor: 12,
  rearm: 32,
};

// The AI thinks in these numbers: how close a shot must be, how hard it presses.
export const AI = {
  shootRange: 240,
  passWhenPressed: 0.55,
  pressDistance: 150,
  keeperRush: 190,
  keeperLine: 26,
};

export const STEP = 1 / 60;

export const TEAMS = {
  home: { name: 'Azure Comets', short: 'AZU', kit: '#2f7fe0', trim: '#bfe0ff', dark: '#174a8f' },
  away: { name: 'Crimson Foxes', short: 'CRI', kit: '#e04a3a', trim: '#ffd2c8', dark: '#8f2318' },
};

export const BEST_KEY = 'pocket-pitch-best';

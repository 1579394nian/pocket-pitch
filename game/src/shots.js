// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real
// rules forward from a fresh world for a fixed stretch, both teams driven by the
// same AI that drives the away team in a real match, so the frame is what a short
// game really looks like — and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 150;
const MATCH_LIMIT_SECONDS = 300;
const GOAL_CELEBRATION = 0.7;

/** Run the world forward in demo mode (no score, no clock) for `seconds`. */
function demoFor(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) world.step(STEP, null, true);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Any other name stages the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    demoFor(world, START_SECONDS);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    demoFor(world, PLAY_SECONDS);
    // The demo can land mid-celebration after a goal; keep playing until the
    // ball is back in open play, so the frame is a match in progress, not a
    // banner over a scoreline that never moved.
    for (let i = 0; i < 10 / STEP && world.state.phase !== 'play'; i += 1) {
      world.step(STEP, null, true);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    // Play a real match until someone scores, then freeze mid-celebration.
    for (let i = 0; i < GOAL_LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, null, false) & EVENT_GOAL) break;
    }
    for (let i = 0; i < GOAL_CELEBRATION / STEP; i += 1) world.step(STEP, null, false);
    return { screen: SCREEN_GOAL, best: world.state.score.home };
  }
  // A whole match, whistle to whistle.
  for (let i = 0; i < MATCH_LIMIT_SECONDS / STEP; i += 1) {
    if (world.step(STEP, null, false) & EVENT_FULLTIME) break;
  }
  return { screen: SCREEN_FULLTIME, best: world.state.score.home };
}

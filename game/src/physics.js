// The ball and how it moves: rolling friction, bouncing off the walls and the
// posts, crossing the line for a goal, and the feet around it — dribbling a trapped
// ball, tackling one away, and a shot that leaves the ground. Pure functions over
// the world state; no drawing, no browser.
import { BALL, GOAL, PITCH, PLAYER } from './config.js';

export const GOAL_NONE = 0;
export const GOAL_HOME = 1; // home (blue, attacking right) scored in the right goal
export const GOAL_AWAY = 2;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function inMouth(y) {
  const top = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  return y > top && y < top + GOAL.mouth;
}

/** Is the ball trapped: slow enough and on the ground to be dribbled or tackled. */
export function ballTrappable(ball) {
  return ball.z === 0 && Math.hypot(ball.vx, ball.vy) < BALL.trapSpeed;
}

/**
 * Roll the ball one step: friction, the walls, the posts, and the goal line.
 * Returns GOAL_HOME / GOAL_AWAY when the ball crosses a line inside the mouth.
 */
export function moveBall(ball, dt) {
  const decay = Math.exp(-BALL.friction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // A shot rises and falls; while it is up it clears feet and posts alike.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  // Top and bottom walls always bounce.
  if (ball.y < PITCH.y + BALL.radius) {
    ball.y = PITCH.y + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.82;
  } else if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
    ball.y = PITCH.y + PITCH.height - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.82;
  }

  // The goal lines: inside the mouth the ball goes in; outside it it bounces.
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  if (ball.x < left + BALL.radius) {
    if (inMouth(ball.y) && ball.z < 26) return GOAL_AWAY;
    ball.x = left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.82;
  } else if (ball.x > right - BALL.radius) {
    if (inMouth(ball.y) && ball.z < 26) return GOAL_HOME;
    ball.x = right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.82;
  }

  // The posts: two hard points the ball glances off.
  const top = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const bottom = top + GOAL.mouth;
  for (const postY of [top, bottom]) {
    for (const postX of [left, right]) {
      const dx = ball.x - postX;
      const dy = ball.y - postY;
      const d = Math.hypot(dx, dy);
      const min = BALL.radius + GOAL.post;
      if (d > 0 && d < min && ball.z < 20) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = postX + nx * min;
        ball.y = postY + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.85;
          ball.vy *= 0.85;
        }
      }
    }
  }
  return GOAL_NONE;
}

/** Keep a player inside the pitch (goal mouths included: anyone may enter them). */
export function clampToPitch(player) {
  player.x = clamp(player.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
  player.y = clamp(player.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
}

/**
 * Dribbling: when the ball is trapped and a player runs into it, it sticks a short
 * way ahead of them and follows their feet. Returns the player now carrying it.
 */
export function dribbleCheck(ball, players) {
  if (!ballTrappable(ball)) return null;
  for (const player of players) {
    const d = Math.hypot(ball.x - player.x, ball.y - player.y);
    if (d < PLAYER.radius + BALL.radius + 4) return player;
  }
  return null;
}

/** Carry the ball one step ahead of its carrier, in the direction they move. */
export function carryBall(ball, carrier, moveX, moveY) {
  let dx = moveX;
  let dy = moveY;
  if (Math.hypot(dx, dy) < 0.1) {
    dx = carrier.facingX;
    dy = carrier.facingY;
  }
  const len = Math.hypot(dx, dy) || 1;
  ball.x = carrier.x + (dx / len) * (PLAYER.radius + PLAYER.dribbleGap);
  ball.y = carrier.y + (dy / len) * (PLAYER.radius + PLAYER.dribbleGap);
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
}

/**
 * A tackle: an opponent close to a dribbling carrier, off cooldown, wins the ball
 * and knocks it loose toward their own feet. A carrier fresh from winning the ball
 * cannot be tackled for a moment, so a chase has to cut them off. Returns true when
 * it lands. `ownedFor` is how long the carrier has held the ball, in seconds.
 */
export function tackleCheck(ball, carrier, tackler, ownedFor) {
  if (tackler.team === carrier.team) return false;
  if (tackler.tackleTimer > 0) return false;
  if (ownedFor < 0.8) return false;
  if (!ballTrappable(ball)) return false;
  const d = Math.hypot(ball.x - tackler.x, ball.y - tackler.y);
  if (d > PLAYER.radius + BALL.radius + 10) return false;
  tackler.tackleTimer = PLAYER.tackleCooldown;
  const away = Math.atan2(ball.y - tackler.y, ball.x - tackler.x);
  ball.vx = Math.cos(away) * 190;
  ball.vy = Math.sin(away) * 190;
  ball.owner = null;
  return true;
}

/** A pass: the ball travels to a teammate, leading them by their motion. */
export function kickPass(ball, from, to) {
  const lead = 0.35;
  const tx = to.x + to.vx * lead;
  const ty = to.y + to.vy * lead;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * BALL.passSpeed;
  ball.vy = (dy / len) * BALL.passSpeed;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
}

/** A goalkeeper's clearance: a high hoof upfield to a contested spot in midfield,
 *  so a save does not hand the other team a point-blank shot a second later. */
export function kickClearance(ball, from, targetX, targetY) {
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * 640;
  ball.vy = (dy / len) * 640;
  ball.z = 2;
  ball.vz = 280;
  ball.owner = null;
}
/** A shot: hard, toward the goal, and rising off the ground so it reads in the air. */
export function kickShoot(ball, from, targetX, targetY) {
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * BALL.shotSpeed;
  ball.vy = (dy / len) * BALL.shotSpeed;
  ball.z = 2;
  ball.vz = BALL.shotRise;
  ball.owner = null;
}

/**
 * A block: a fast ball that runs into a player is parried, not swallowed. The ball
 * bounces off the player's chest or gloves at a little under half speed and drops
 * back to the ground, so a keeper standing in the way can actually save a shot.
 * Returns the player who blocked it, or null.
 */
export function blockCheck(ball, players) {
  if (ball.z > 26) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < BALL.trapSpeed) return null;
  for (const player of players) {
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d >= PLAYER.radius + BALL.radius + 2 || d === 0) continue;
    const nx = dx / d;
    const ny = dy / d;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot >= 0) continue;
    ball.vx = (ball.vx - 2 * dot * nx) * 0.45;
    ball.vy = (ball.vy - 2 * dot * ny) * 0.45;
    ball.z = 0;
    ball.vz = 0;
    return player;
  }
  return null;
}

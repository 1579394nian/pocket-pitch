// The brains of both teams. Every outfield player has one job at a time — carry the
// ball, press the carrier, chase a loose ball, or hold a supporting shape — and the
// keeper guards the line. The human's controlled player uses this too whenever the
// game runs itself (the title backdrop and the screenshot scenes).
import { AI, BALL, GOAL, PITCH, PLAYER, STAMINA } from './config.js';
import { ballTrappable } from './physics.js';

function goalX(team) {
  return team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
}

function ownGoalX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}

function toward(from, to, out) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  out.x = dx / len;
  out.y = dy / len;
  return out;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The outfielder of a team nearest the ball: the one that chases and carries. */
export function nearestOutfielder(players, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.role === 'keeper') continue;
    const d = distance(p, ball);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Pick the pass target: the teammate with the most room ahead of them. */
export function pickPassTarget(state, passer) {
  const mates = state.players.filter((p) => p.team === passer.team && p !== passer && p.role !== 'keeper');
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const forward = passer.team === 'home' ? mate.x - passer.x : passer.x - mate.x;
    let nearestFoe = Infinity;
    for (const foe of state.players) {
      if (foe.team === passer.team) continue;
      nearestFoe = Math.min(nearestFoe, distance(mate, foe));
    }
    const score = forward * 0.8 + nearestFoe * 1.4;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Is the carrier close enough, and square enough, to have a real shot at goal? */
export function canShoot(player, ball) {
  const gx = goalX(player.team);
  const gy = PITCH.y + PITCH.height / 2;
  const d = Math.hypot(gx - ball.x, gy - ball.y);
  if (d > AI.shootRange) return false;
  // How wide the mouth looks from the ball: a shot from a tight angle is a pass.
  const top = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const bottom = top + GOAL.mouth;
  const spread = Math.abs(Math.atan2(bottom - ball.y, gx - ball.x) - Math.atan2(top - ball.y, gx - ball.x));
  return spread > 0.6;
}

/** Where a shot should go: a corner of the goal, away from the keeper — with a
 * shooter's error, so not every shot is perfect: some clip the post or fly wide. */
export function shootTarget(state, player, random) {
  const gx = goalX(player.team);
  const top = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const bottom = top + GOAL.mouth;
  const keeper = state.players.find((p) => p.team !== player.team && p.role === 'keeper');
  const aimLow = keeper ? keeper.y < PITCH.y + PITCH.height / 2 : true;
  const y = (aimLow ? bottom - 26 : top + 26) + (random() - 0.5) * 70;
  return { x: gx, y };
}

/**
 * The controlled outfielder's decision: move, pass, shoot and sprint, as one input.
 * `random` is the world's seeded source, so the same seed plays the same match.
 */
export function decideControlled(state, team, player, random) {
  const out = { x: 0, y: 0, pass: false, shoot: false, sprint: false };
  const ball = state.ball;
  const foeGoal = goalX(team);
  const carrying = ball.owner === player;
  const myTeamHasIt = ball.owner && ball.owner.team === team;

  if (carrying) {
    // Dribble at the goal; shoot when the angle is there, pass when pressed.
    const gy = PITCH.y + PITCH.height / 2;
    toward(player, { x: foeGoal, y: gy + (ball.y - gy) * 0.3 }, out);
    out.sprint = player.stamina > 25;
    if (canShoot(player, ball)) {
      out.shoot = true;
      out.target = shootTarget(state, player, random);
    } else {
      // Pressed: only pass once the carrier has had a touch to dribble out of
      // it — a pass in the first instant of winning the ball just hands it back
      // to the player breathing down the carrier's neck.
      let nearestFoe = Infinity;
      for (const foe of state.players) {
        if (foe.team !== team) nearestFoe = Math.min(nearestFoe, distance(player, foe));
      }
      const ownedFor = state.elapsed - state.ownerSince;
      if (nearestFoe < 60 && ownedFor > 0.8 && random() < 0.4) {
        const target = pickPassTarget(state, player);
        if (target) {
          out.pass = true;
          out.target = target;
        }
      }
    }
    return out;
  }

  if (myTeamHasIt) {
    // Support the carrier: get open ahead of the ball, on the far side.
    const carrier = ball.owner;
    const ahead = team === 'home' ? 150 : -150;
    const spot = { x: carrier.x + ahead * 0.6, y: carrier.y > PITCH.y + PITCH.height / 2 ? PITCH.y + 170 : PITCH.y + PITCH.height - 170 };
    toward(player, spot, out);
    return out;
  }

  if (ballTrappable(ball) || ball.owner === null) {
    // Loose ball: the nearest outfielder hunts it, leading it so they cut it off
    // instead of trailing it.
    const lead = { x: ball.x + ball.vx * 0.25, y: ball.y + ball.vy * 0.25 };
    toward(player, lead, out);
    out.sprint = distance(player, ball) > 120 && player.stamina > 25;
    return out;
  }

  // The other team has it: get goal-side of the carrier and cut off the lane to
  // the goal, so the carrier runs into you instead of past you. A chase from
  // behind at the same speed never catches anyone.
  const carrier = ball.owner;
  const cutOff = { x: carrier.x + (team === 'home' ? -52 : 52), y: carrier.y };
  toward(player, cutOff, out);
  out.sprint = distance(player, cutOff) > 60 && player.stamina > 25;
  return out;
}

/** The supporting outfielder: hold the team's shape, ready for a pass or a press. */
export function decideSupport(state, team, player, random) {
  const out = { x: 0, y: 0 };
  const ball = state.ball;
  const dir = team === 'home' ? 1 : -1;
  const laneY = player.lane === 'top' ? PITCH.y + 150 : PITCH.y + PITCH.height - 150;
  if (ball.owner && ball.owner.team !== team) {
    // Out of possession: drop goal-side of the ball and narrow the pitch.
    const spot = { x: ball.x - dir * 130, y: ball.y > PITCH.y + PITCH.height / 2 ? PITCH.y + 190 : PITCH.y + PITCH.height - 190 };
    toward(player, spot, out);
  } else if (ball.owner && ball.owner.team === team && ball.owner !== player) {
    // In possession: offer a wide option up the pitch.
    const spot = { x: Math.min(PITCH.x + PITCH.width - 80, Math.max(PITCH.x + 80, ball.x + dir * 190)), y: laneY };
    toward(player, spot, out);
  } else {
    // Loose ball: get goal-side of it and close enough to trap it when it slows,
    // instead of waiting at a far anchor while the ball pinballs past.
    const goalSide = team === 'home' ? -1 : 1;
    const spot = {
      x: ball.x + goalSide * 110,
      y: ball.y > PITCH.y + PITCH.height / 2 ? PITCH.y + 190 : PITCH.y + PITCH.height - 190,
    };
    toward(player, spot, out);
  }
  // Never sprint in support: save the legs for the chase.
  return out;
}

/** The keeper: shuffle along the line with the ball, rush a loose ball close in,
 *  and dive at a shot heading for the goal — but a dive is a guess, not a read:
 *  they go for where the ball will cross the line, off by a shooter's margin,
 *  so a well-placed shot beats them and a central one does not. */
export function decideKeeper(state, team, player, random) {
  const out = { x: 0, y: 0, sprint: false };
  const ball = state.ball;
  const lineX = ownGoalX(team) + (team === 'home' ? AI.keeperLine : -AI.keeperLine);
  const ballClose = Math.abs(ball.x - ownGoalX(team)) < AI.keeperRush && ballTrappable(ball);
  if (ballClose) {
    toward(player, ball, out);
    return out;
  }
  // A loose ball flying at the goal: dive for where it will cross the line. The
  // spot is picked once per shot and held, so the dive is a committed guess: a
  // well-placed shot beats it, a central one does not.
  if (!ball.owner) {
    const towardGoal = team === 'home' ? ball.vx < -80 : ball.vx > 80;
    if (towardGoal) {
      const t = (ownGoalX(team) - ball.x) / ball.vx;
      if (t > 0 && t < 0.7) {
        const crossY = ball.y + ball.vy * t;
        const top = PITCH.y + (PITCH.height - GOAL.mouth) / 2 - 50;
        const bottom = top + GOAL.mouth + 100;
        if (crossY > top && crossY < bottom) {
          if (player.diveY === null || player.diveY === undefined) {
            player.diveY = crossY + (random() - 0.5) * 120;
          }
          toward(player, { x: lineX, y: player.diveY }, out);
          return out;
        }
      }
    }
  }
  player.diveY = null;
  // Otherwise stay on the line between the ball and the middle of the goal,
  // shading hard toward the ball's height as it comes closer.
  const midY = PITCH.y + PITCH.height / 2;
  const closeness = Math.min(1, Math.max(0, 1 - Math.abs(ball.x - ownGoalX(team)) / 460));
  const guardY = midY + (ball.y - midY) * (0.15 + 0.25 * closeness);
  const spot = { x: lineX, y: guardY };
  toward(player, spot, out);
  if (Math.abs(player.x - lineX) < 4) out.x = 0;
  return out;
}

/**
 * How fast a player runs this step: sprint when asked and the legs allow it. A
 * player who ran dry cannot sprint again until their stamina climbs past rearm.
 */
export function speedFor(player, wantSprint) {
  const floor = player.sprintLocked ? STAMINA.rearm : STAMINA.floor;
  if (wantSprint && player.stamina > floor) return PLAYER.sprint;
  return PLAYER.walk;
}

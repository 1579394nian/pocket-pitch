// The match itself: players, the ball, the score, the clock and the phases a match
// moves through — kickoff, play, goal, full time. No drawing and no browser here:
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can play a sound or show a banner without the world knowing about them.
import { MATCH, PITCH, PLAYER, STAMINA, STEP } from './config.js';
import {
  GOAL_AWAY,
  GOAL_HOME,
  GOAL_NONE,
  ballTrappable,
  blockCheck,
  carryBall,
  clampToPitch,
  dribbleCheck,
  kickClearance,
  kickPass,
  kickShoot,
  moveBall,
  tackleCheck,
} from './physics.js';
import {
  decideControlled,
  decideKeeper,
  decideSupport,
  nearestOutfielder,
  pickPassTarget,
  shootTarget,
  speedFor,
} from './ai.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICKOFF = 4;
export const EVENT_TACKLE = 8;
export const EVENT_SHOT = 16;
export const EVENT_PASS = 32;

const MID_Y = PITCH.y + PITCH.height / 2;

function makePlayer(team, role, lane, x, y) {
  return {
    team,
    role,
    lane,
    x,
    y,
    vx: 0,
    vy: 0,
    facingX: team === 'home' ? 1 : -1,
    facingY: 0,
    // The keeper's own fields: diveY is the spot of this dive, committed once per
    // shot so a guess stays a guess instead of tracking the ball exactly.
    stamina: STAMINA.max,
    sprintLocked: false,
    tackleTimer: 0,
    diveY: null,
  };
}

export function createWorld(random) {
  const players = [
    makePlayer('home', 'keeper', 'mid', 0, 0),
    makePlayer('home', 'out', 'top', 0, 0),
    makePlayer('home', 'out', 'bottom', 0, 0),
    makePlayer('away', 'keeper', 'mid', 0, 0),
    makePlayer('away', 'out', 'top', 0, 0),
    makePlayer('away', 'out', 'bottom', 0, 0),
  ];
  const ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null };
  const confetti = [];
  const state = {
    players,
    ball,
    confetti,
    score: { home: 0, away: 0 },
    clock: MATCH.seconds,
    phase: 'kickoff',
    phaseTimer: MATCH.kickoffPause,
    lastGoal: null,
    kickoffTeam: 'home',
    excitement: 0,
    elapsed: 0,
    ownerSince: 0,
    // When the current carrier took the ball. The tackle shield is the
    // longer of the team's possession and a short touch for the carrier, so
    // a pass receiver gets a moment to settle without a fresh full shield.
    playerSince: 0,
    // Which team has the ball. The tackle shield (ownerSince) belongs to a
    // team's possession, not to one player: a pass to a teammate does not
    // grant a fresh shield, but winning the ball back does.
    possessionTeam: 'home',
    controlled: players[1],
  };

  function spawnConfetti(x, y) {
    const colors = ['#ffd23e', '#2f7fe0', '#e04a3a', '#ffffff', '#37c978'];
    for (let i = 0; i < 90; i += 1) {
      confetti.push({
        x,
        y,
        vx: (random() - 0.5) * 420,
        vy: -random() * 320 - 40,
        color: colors[i % colors.length],
        life: 1.6 + random() * 0.9,
        size: 3 + random() * 4,
      });
    }
  }

  function formation(kickoffTeam) {
    const midX = PITCH.x + PITCH.width / 2;
    const topY = PITCH.y + 150;
    const bottomY = PITCH.y + PITCH.height - 150;
    const at = (team, role, lane) => players.find((p) => p.team === team && p.role === role && p.lane === lane);
    at('home', 'keeper', 'mid').x = PITCH.x + 44;
    at('home', 'keeper', 'mid').y = MID_Y;
    at('away', 'keeper', 'mid').x = PITCH.x + PITCH.width - 44;
    at('away', 'keeper', 'mid').y = MID_Y;
    at('home', 'out', 'top').x = midX - 170;
    at('home', 'out', 'top').y = topY;
    at('home', 'out', 'bottom').x = midX - 170;
    at('home', 'out', 'bottom').y = bottomY;
    at('away', 'out', 'top').x = midX + 170;
    at('away', 'out', 'top').y = topY;
    at('away', 'out', 'bottom').x = midX + 170;
    at('away', 'out', 'bottom').y = bottomY;
    // The kickoff taker stands just behind the ball.
    const kicker = at(kickoffTeam, 'out', 'top');
    kicker.x = midX + (kickoffTeam === 'home' ? -26 : 26);
    kicker.y = MID_Y;
    for (const p of players) {
      p.vx = 0;
      p.vy = 0;
      p.facingX = p.team === 'home' ? 1 : -1;
      p.facingY = 0;
    }
    ball.x = midX;
    ball.y = MID_Y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.owner = kicker;
    state.ownerSince = state.elapsed;
    state.playerSince = state.elapsed;
    state.possessionTeam = kickoffTeam;
  }

  function reset() {
    state.score.home = 0;
    state.score.away = 0;
    state.clock = MATCH.seconds;
    state.lastGoal = null;
    state.kickoffTeam = 'home';
    state.excitement = 0;
    state.elapsed = 0;
    confetti.length = 0;
    formation('home');
    state.phase = 'kickoff';
    state.phaseTimer = MATCH.kickoffPause;
  }

  function doPass(player, input) {
    const target = input && input.target ? input.target : pickPassTarget(state, player);
    if (!target) return false;
    kickPass(ball, player, target);
    return true;
  }

  function doShoot(player, input) {
    const target = input && input.target ? input.target : shootTarget(state, player, random);
    kickShoot(ball, player, target.x, target.y);
    return true;
  }

  function movePlayer(player, move, sprint, dt) {
    const speed = speedFor(player, sprint);
    const len = Math.hypot(move.x, move.y);
    if (len > 0.01) {
      player.x += (move.x / len) * speed * dt;
      player.y += (move.y / len) * speed * dt;
      player.facingX = move.x / len;
      player.facingY = move.y / len;
      player.vx = (move.x / len) * speed;
      player.vy = (move.y / len) * speed;
      if (sprint && speed > PLAYER.walk) {
        player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
        if (player.stamina <= 0) player.sprintLocked = true;
      } else {
        player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
      }
    } else {
      player.vx = 0;
      player.vy = 0;
      player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
    }
    if (player.sprintLocked && player.stamina > STAMINA.rearm) player.sprintLocked = false;
    if (player.tackleTimer > 0) player.tackleTimer -= dt;
    clampToPitch(player);
  }

  /**
   * One fixed step. `homeInput` drives the home team's controlled outfielder; null
   * means the AI drives them too (the title backdrop and the screenshot scenes).
   * With `demo` set, goals reset the kickoff without scoring and the clock never
   * runs, so the title screen can play forever behind its overlay.
   */
  function step(dt, homeInput, demo) {
    let events = 0;
    state.elapsed += dt;
    state.excitement = Math.max(0, state.excitement - dt * 0.25);

    for (const c of confetti) {
      c.life -= dt;
      c.vy += 520 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
    }
    for (let i = confetti.length - 1; i >= 0; i -= 1) {
      if (confetti[i].life <= 0) confetti.splice(i, 1);
    }

    if (state.phase === 'goal') {
      // The ball settles in the net while the crowd celebrates; nobody moves.
      ball.vx *= Math.exp(-2 * dt);
      ball.vy *= Math.exp(-2 * dt);
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.kickoffTeam = state.lastGoal === 'home' ? 'away' : 'home';
        formation(state.kickoffTeam);
        state.phase = 'kickoff';
        state.phaseTimer = MATCH.kickoffPause;
        events |= EVENT_KICKOFF;
      }
      return events;
    }

    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        events |= EVENT_KICKOFF;
      }
      return events;
    }

    if (state.phase === 'fulltime') return events;

    // Play: the clock runs, and only here can a goal or the whistle happen.
    if (!demo) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'fulltime';
        return EVENT_FULLTIME;
      }
    }

    const homeControlled = nearestOutfielder(players.filter((p) => p.team === 'home'), ball);
    const awayControlled = nearestOutfielder(players.filter((p) => p.team === 'away'), ball);
    state.controlled = homeControlled;

    for (const player of players) {
      let input;
      if (player === homeControlled) {
        input = homeInput ?? decideControlled(state, 'home', player, random);
      } else if (player === awayControlled) {
        input = decideControlled(state, 'away', player, random);
      } else if (player.role === 'keeper') {
        input = decideKeeper(state, player.team, player, random);
      } else {
        input = decideSupport(state, player.team, player, random);
      }
      movePlayer(player, { x: input.x, y: input.y }, !!input.sprint, dt);

      // The controlled players may pass or shoot with the ball at their feet.
      if (ball.owner === player && (player === homeControlled || player === awayControlled)) {
        if (input.pass && doPass(player, input)) events |= EVENT_PASS;
        else if (input.shoot && doShoot(player, input)) events |= EVENT_SHOT;
      }
    }

    // Feet on the ball: a trapped ball is picked up, a tackle wins it back.
    if (ball.owner) {
      const carrier = ball.owner;
      // A keeper who gathers the ball does not hold it: they hoof it high to a
      // contested spot in midfield, so a save does not hand the other team a
      // point-blank shot a second later.
      if (carrier.role === 'keeper') {
        const midX = PITCH.x + PITCH.width / 2;
        const clearX = midX + (random() - 0.5) * 260;
        const clearY = random() < 0.5 ? PITCH.y + 150 : PITCH.y + PITCH.height - 150;
        kickClearance(ball, carrier, clearX, clearY);
        events |= EVENT_PASS;
      } else {
        carryBall(ball, carrier, carrier.facingX, carrier.facingY);
        for (const player of players) {
          if (player.team === carrier.team) continue;
          // The shield is the longer of the team's possession and a short
          // touch for the carrier: a pass receiver gets a moment to settle,
          // but a presser already on them can win it back quickly.
          const shieldedFor = state.elapsed - Math.max(state.ownerSince, state.playerSince - 0.45);
          if (tackleCheck(ball, carrier, player, shieldedFor)) {
            events |= EVENT_TACKLE;
            break;
          }
        }
      }
    } else if (ballTrappable(ball)) {
      const taker = dribbleCheck(ball, players);
      if (taker) {
        // A new team on the ball starts a fresh shield; a teammate receiving
        // a pass keeps the possession clock running.
        if (taker.team !== state.possessionTeam) {
          state.ownerSince = state.elapsed;
          state.possessionTeam = taker.team;
        }
        state.playerSince = state.elapsed;
        ball.owner = taker;
      }
    }

    if (!ball.owner) {
      const goal = moveBall(ball, dt);
      if (goal !== GOAL_NONE) {
        const scorer = goal === GOAL_HOME ? 'home' : 'away';
        if (!demo) {
          state.score[scorer] += 1;
          state.lastGoal = scorer;
        }
        state.excitement = 1;
        spawnConfetti(ball.x, ball.y);
        state.phase = 'goal';
        state.phaseTimer = MATCH.goalPause;
        events |= EVENT_GOAL;
      } else {
        // No goal: a fast ball can still be parried by a body in its way. A
        // keeper who gets to one catches it cleanly and plays it out short;
        // anyone else parries it loose.
        const blocker = blockCheck(ball, players);
        if (blocker && blocker.role === 'keeper') {
          ball.owner = blocker;
          state.ownerSince = state.elapsed;
          state.playerSince = state.elapsed;
          state.possessionTeam = blocker.team;
          ball.vx = 0;
          ball.vy = 0;
          ball.z = 0;
          ball.vz = 0;
        }
      }
    }
    return events;
  }

  /** Who is ahead, for the full-time screen. */
  function result() {
    if (state.score.home > state.score.away) return 'home';
    if (state.score.away > state.score.home) return 'away';
    return 'draw';
  }

  reset();
  return { state, reset, step, result };
}

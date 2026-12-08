// Everything Pocket Pitch looks like: the stands and their crowd, the striped pitch
// with its markings, the goals and nets, the players in their kits, the ball in the
// air, and the scoreboard, banners and screens over it all. Drawing only — it never
// changes the world, it only reads it.
import { BALL, CANVAS, GOAL, PITCH, PLAYER, TEAMS } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

const MID_X = PITCH.x + PITCH.width / 2;
const MID_Y = PITCH.y + PITCH.height / 2;
const GOAL_TOP = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
const GOAL_BOTTOM = GOAL_TOP + GOAL.mouth;

const CROWD_COLORS = ['#f2c14e', '#e07a5f', '#81b29a', '#f4f1de', '#e76f51', '#a3b18a', '#f2cc8f', '#d9d9d9'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowdRandom = createRandom(20261208);
  const crowd = [];
  for (let i = 0; i < 170; i += 1) {
    // The ring of seats around the pitch: top, bottom, left and right stands.
    const side = i % 4;
    let x;
    let y;
    if (side === 0) {
      // Top stand: below the header line (title and hints sit at y ≈ 26),
      // so no seat ever sits behind a letter.
      x = PITCH.x - 70 + crowdRandom() * (PITCH.width + 140);
      y = 40 + crowdRandom() * 38;
    } else if (side === 1) {
      x = PITCH.x - 70 + crowdRandom() * (PITCH.width + 140);
      y = PITCH.y + PITCH.height + 18 + crowdRandom() * 56;
    } else if (side === 2) {
      x = 18 + crowdRandom() * 56;
      y = PITCH.y - 20 + crowdRandom() * (PITCH.height + 40);
    } else {
      x = PITCH.x + PITCH.width + 18 + crowdRandom() * 56;
      y = PITCH.y - 20 + crowdRandom() * (PITCH.height + 40);
    }
    crowd.push({ x, y, color: CROWD_COLORS[Math.floor(crowdRandom() * CROWD_COLORS.length)], phase: crowdRandom() * Math.PI * 2, size: 3 + crowdRandom() * 2.5 });
  }
  let time = 0;

  function drawStands(state) {
    ctx.fillStyle = '#0d1526';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle = '#16233d';
    roundRect(ctx, 8, 8, CANVAS.width - 16, CANVAS.height - 16, 18);
    ctx.fill();
    const jump = state.excitement;
    for (const dot of crowd) {
      const bounce = jump > 0.05 ? Math.abs(Math.sin(time * 9 + dot.phase)) * jump * 9 : 0;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - bounce, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Mowing stripes.
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
      ctx.fillRect(PITCH.x + (i * PITCH.width) / 8, PITCH.y, PITCH.width / 8 + 1, PITCH.height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(MID_X, PITCH.y);
    ctx.lineTo(MID_X, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(MID_X, MID_Y, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(MID_X, MID_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, goal areas and spots, both ends.
    for (const left of [true, false]) {
      const bx = left ? PITCH.x : PITCH.x + PITCH.width - 150;
      ctx.strokeRect(bx, MID_Y - 150, 150, 300);
      const gx = left ? PITCH.x : PITCH.x + PITCH.width - 62;
      ctx.strokeRect(gx, MID_Y - 92, 62, 184);
      const sx = left ? PITCH.x + 104 : PITCH.x + PITCH.width - 104;
      ctx.beginPath();
      ctx.arc(sx, MID_Y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(left ? PITCH.x : PITCH.x + PITCH.width, MID_Y, 52, left ? -Math.PI / 2 : Math.PI / 2, left ? Math.PI / 2 : (Math.PI * 3) / 2);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [PITCH.x, PITCH.y, 0, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2, Math.PI],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI, (Math.PI * 3) / 2],
      [PITCH.x, PITCH.y + PITCH.height, (Math.PI * 3) / 2, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a1);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const left of [true, false]) {
      const gx = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(gx, GOAL_TOP, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + (i * GOAL.depth) / 4, GOAL_TOP);
        ctx.lineTo(gx + (i * GOAL.depth) / 4, GOAL_BOTTOM);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx, GOAL_TOP + (i * GOAL.mouth) / 6);
        ctx.lineTo(gx + GOAL.depth, GOAL_TOP + (i * GOAL.mouth) / 6);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(left ? PITCH.x - 4 : PITCH.x + PITCH.width - 2, GOAL_TOP - 4, 6, 8);
      ctx.fillRect(left ? PITCH.x - 4 : PITCH.x + PITCH.width - 2, GOAL_BOTTOM - 4, 6, 8);
      ctx.fillRect(gx, GOAL_TOP - 4, GOAL.depth, 4);
      ctx.fillRect(gx, GOAL_BOTTOM, GOAL.depth, 4);
    }
  }

  function drawPlayer(player, isControlled) {
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PLAYER.radius * 0.75, PLAYER.radius * 0.95, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const team = TEAMS[player.team];
    if (isControlled) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      // A marker above the player you drive.
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(player.x - 7, player.y - PLAYER.radius - 14);
      ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 14);
      ctx.lineTo(player.x, player.y - PLAYER.radius - 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Facing tick: where the player is running.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.facingX * (PLAYER.radius - 3), player.y + player.facingY * (PLAYER.radius - 3));
    ctx.stroke();
    // Shirt number: 1 for the keeper, 7 and 9 up front.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(player.role === 'keeper' ? '1' : player.lane === 'top' ? '7' : '9', player.x, player.y + 0.5);
    // Stamina: a small bar under every player, green while fresh, red when spent.
    const w = 26;
    const frac = player.stamina / 100;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(player.x - w / 2, player.y + PLAYER.radius + 5, w, 4);
    ctx.fillStyle = frac > 0.4 ? '#37c978' : frac > 0.15 ? '#ffd23e' : '#e04a3a';
    ctx.fillRect(player.x - w / 2, player.y + PLAYER.radius + 5, w * frac, 4);
  }

  function drawBall(ball) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 380) {
      // Speed lines: the ball reads while it travels.
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - (ball.vy / speed) * 26);
      ctx.lineTo(ball.x - (ball.vx / speed) * 6, ball.y - (ball.vy / speed) * 6);
      ctx.stroke();
    }
    // The shadow stays on the grass while the ball itself rises with its height.
    const lift = ball.z * 0.55;
    const scale = 1 + ball.z / 260;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL.radius * 0.8, BALL.radius * 0.9, BALL.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - lift;
    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#343a40';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#343a40';
    ctx.beginPath();
    ctx.arc(ball.x, by, 2.6 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 4 * scale, by - 3 * scale, 1.4, 0, Math.PI * 2);
    ctx.arc(ball.x + 4 * scale, by + 2 * scale, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConfetti(state) {
    for (const c of state.confetti) {
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    const w = 380;
    const h = 66;
    const x = (CANVAS.width - w) / 2;
    const y = 12;
    ctx.fillStyle = 'rgba(10,16,30,0.88)';
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Team chips.
    ctx.fillStyle = TEAMS.home.kit;
    roundRect(ctx, x + 14, y + 14, 62, 24, 6);
    ctx.fill();
    ctx.fillStyle = TEAMS.away.kit;
    roundRect(ctx, x + w - 76, y + 14, 62, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(TEAMS.home.short, x + 45, y + 27);
    ctx.fillText(TEAMS.away.short, x + w - 45, y + 27);
    // The score, big enough to read when the sheet is shrunk.
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${state.score.home}  –  ${state.score.away}`, x + w / 2, y + 26);
    // The clock under the score.
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = state.clock <= 10 && state.phase === 'play' ? '#ffd23e' : '#dbe4f0';
    ctx.fillText(`⏱ ${clockText(state.clock)}`, x + w / 2, y + 53);
    // Match label at the top left, controls hint at the top right.
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('POCKET PITCH', 20, 26);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('WASD move · Space shoot · X pass · Shift sprint · M mute', CANVAS.width - 20, 26);
  }

  function drawGoalBanner(state) {
    const scorer = state.lastGoal === 'home' ? TEAMS.home : TEAMS.away;
    ctx.fillStyle = 'rgba(10,16,30,0.55)';
    ctx.fillRect(0, 250, CANVAS.width, 150);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('GOAL!', CANVAS.width / 2, 320);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${scorer.name} score — ${state.score.home} : ${state.score.away}`, CANVAS.width / 2, 368);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10,16,30,0.78)';
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(state, best) {
    // A light veil: the pitch, the teams and the ball stay visible behind the panel.
    ctx.fillStyle = 'rgba(8,12,24,0.38)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    panel(290, 130, 700, 440);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('POCKET PITCH', CANVAS.width / 2, 210);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('3-a-side street soccer — first whistle to full time in two minutes', CANVAS.width / 2, 252);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#dbe4f0';
    const lines = [
      'Move: WASD / arrows — or hold the left mouse button and steer',
      'Shoot: Space or right-click   ·   Pass: X or left-click   ·   Sprint: Shift',
      'You are Azure Comets (blue), attacking right. Beat the Crimson Foxes.',
      'Pause: P   ·   Mute: M',
    ];
    lines.forEach((line, i) => ctx.fillText(line, CANVAS.width / 2, 300 + i * 30));
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press Enter or click to kick off', CANVAS.width / 2, 458);
    if (best > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Most goals in a match: ${best}`, CANVAS.width / 2, 500);
    }
    void state;
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(8,12,24,0.66)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    panel(340, 170, 600, 360);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('FULL TIME', CANVAS.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(`${TEAMS.home.short} ${state.score.home}  –  ${state.score.away} ${TEAMS.away.short}`, CANVAS.width / 2, 320);
    const winner = state.score.home > state.score.away
      ? 'Azure Comets win the street!'
      : state.score.away > state.score.home
        ? 'Crimson Foxes take it — run it back.'
        : 'All square — a draw under the lights.';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#dbe4f0';
    ctx.fillText(winner, CANVAS.width / 2, 372);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press Enter or click for a rematch', CANVAS.width / 2, 440);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,12,24,0.6)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', CANVAS.width / 2, 350);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#dbe4f0';
    ctx.fillText('Press P or Enter to carry on', CANVAS.width / 2, 396);
  }

  function draw(state, screen, best) {
    time += 1 / 60;
    ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
    drawStands(state);
    drawPitch();
    drawGoals();
    for (const player of state.players) {
      drawPlayer(player, screen === SCREEN_PLAY && player === state.controlled);
    }
    drawBall(state.ball);
    drawConfetti(state);
    drawScoreboard(state);
    if (state.phase === 'kickoff' && screen === SCREEN_PLAY) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('KICK-OFF', CANVAS.width / 2, PITCH.y + PITCH.height + 40);
    }
    if (screen === SCREEN_GOAL || state.phase === 'goal') drawGoalBanner(state);
    else if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_FULLTIME) drawFullTime(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw };
}

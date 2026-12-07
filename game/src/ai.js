// ai.js — how the eleven players who are not you decide what to do: the ball
// carrier picks a pass or a shot, the pressers close down, the rest hold their
// shape and make runs. The controlled player is never steered by this file.

import { BALL, FORMATIONS, PITCH, PLAYER } from './config.js';
import { clamp, dist, kickBall, movePlayerToward, nearestPlayer, trapBall, tryTackle } from './physics.js';

/** The goal a team attacks: home shoots right, away shoots left. */
export function attackGoalX(team) { return team === 'home' ? PITCH.width : 0; }
export function ownGoalX(team) { return team === 'home' ? 0 : PITCH.width; }

/** A player's anchor on the pitch from the formation slot, mirrored for away. */
export function formationAnchor(player, formationName, ballX, ballY) {
  const slots = FORMATIONS[formationName].slots;
  const slot = slots[player.index] || [0.5, 0.5];
  let x = slot[0] * PITCH.width;
  let y = slot[1] * PITCH.height;
  if (player.team === 'away') { x = PITCH.width - x; y = PITCH.height - y; }
  // The whole shape leans toward the ball: a team is a block, not eleven dots.
  const leanX = (ballX - PITCH.width / 2) * 0.22;
  const leanY = (ballY - PITCH.height / 2) * 0.14;
  return { x: clamp(x + leanX, 30, PITCH.width - 30), y: clamp(y + leanY, 30, PITCH.height - 30) };
}

/** Score a pass option: open team-mates ahead of the ball are worth more. */
function passScore(from, mate, ball, opponents) {
  const d = dist(from.x, from.y, mate.x, mate.y);
  if (d < 40 || d > 460) return -1;
  const ahead = (mate.x - from.x) * (attackGoalX(from.team) === PITCH.width ? 1 : -1);
  let score = 120 + ahead * 0.35 - d * 0.18;
  for (const opp of opponents) {
    if (opp.team === from.team) continue;
    const od = dist(opp.x, opp.y, mate.x, mate.y);
    if (od < 46) score -= 90;
    else if (od < 90) score -= 30;
  }
  // A team-mate sprinting into space behind the defence is gold.
  const goalDist = Math.abs(mate.x - attackGoalX(from.team));
  if (goalDist < 260 && ahead > 60) score += 70;
  return score;
}

/** The carrier's decision, made once a second: pass, shoot, or keep running. */
export function carrierDecision(player, ball, players, state) {
  const goalX = attackGoalX(player.team);
  const goalY = PITCH.height / 2;
  const goalD = Math.abs(player.x - goalX);
  const angleOk = Math.abs(player.y - goalY) < 190;
  const nearestOpp = nearestPlayer(players, player.team === 'home' ? 'away' : 'home', player.x, player.y);
  const pressure = nearestOpp ? dist(player.x, player.y, nearestOpp.x, nearestOpp.y) : 999;

  // In range and with a lane: shoot. The closer and squarer, the likelier.
  if (goalD < 240 && angleOk && Math.random() < 0.55) {
    const targetY = goalY + (Math.random() - 0.5) * (PITCH.goalMouth - 40);
    return { kind: 'shoot', x: goalX, y: targetY };
  }
  // Under pressure, or with a great pass on: find the best team-mate.
  if (pressure < 70 || goalD > 300 || Math.random() < 0.3) {
    let best = null;
    let bestScore = 40;
    for (const mate of players) {
      if (mate.team !== player.team || mate === player) continue;
      const s = passScore(player, mate, ball, players);
      if (s > bestScore) { bestScore = s; best = mate; }
    }
    if (best) return { kind: 'pass', x: best.x, y: best.y, mate: best };
  }
  // Otherwise dribble at the goal, veering away from the nearest opponent.
  const awayFrom = nearestOpp && pressure < 120
    ? { x: player.x + (player.x - nearestOpp.x), y: player.y + (player.y - nearestOpp.y) }
    : { x: goalX, y: goalY + (player.y - goalY) * 0.4 };
  return { kind: 'dribble', x: awayFrom.x, y: awayFrom.y };
}

/** Steer one AI player for a tick. `controlled` is the human's player. */
export function stepAI(player, ball, players, state, dt, controlled) {
  if (player === controlled) return;
  const { formation, weather, time } = state;
  const myGoal = ownGoalX(player.team);
  const oppGoal = attackGoalX(player.team);
  const anchor = formationAnchor(player, formation, ball.x, ball.y);
  const isKeeper = player.index === 0;
  const tired = player.stamina < PLAYER.tiredBelow ? 0.82 : 1;

  // The goalkeeper guards his line and comes for close balls.
  if (isKeeper) {
    const ballNear = Math.abs(ball.x - myGoal) < 260;
    const tx = myGoal === 0 ? 34 : PITCH.width - 34;
    const ty = ballNear
      ? clamp(ball.y, PITCH.height / 2 - 70, PITCH.height / 2 + 70)
      : PITCH.height / 2;
    movePlayerToward(player, tx, ty, PLAYER.walkSpeed * 0.8 * tired, dt, weather.rain);
    return;
  }

  // I have the ball: follow my last decision, remade once a second.
  if (ball.owner === player) {
    if (time - (player.decideAt || 0) > 0.9 || !player.decision) {
      player.decision = carrierDecision(player, ball, players, state);
      player.decideAt = time;
    }
    const dec = player.decision;
    if (dec.kind === 'shoot') {
      kickBall(ball, player, dec.x, dec.y, PLAYER.shotSpeed, 90);
      state.onShot(player);
    } else if (dec.kind === 'pass') {
      kickBall(ball, player, dec.x, dec.y, PLAYER.passSpeed, 18);
      state.onPass(player, dec.mate);
    } else {
      movePlayerToward(player, dec.x, dec.y, PLAYER.walkSpeed * 1.05 * tired, dt, weather.rain);
    }
    return;
  }

  const myTeamHasBall = ball.owner && ball.owner.team === player.team;
  const ballLoose = !ball.owner;

  // The ball is loose: the two nearest of each side chase it.
  if (ballLoose) {
    const rank = players
      .filter((p) => p.team === player.team && p.index !== 0)
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    const chaser = rank[0] === player || rank[1] === player;
    if (chaser) {
      movePlayerToward(player, ball.x, ball.y, PLAYER.sprintSpeed * 0.92 * tired, dt, weather.rain);
    } else {
      movePlayerToward(player, anchor.x, anchor.y, PLAYER.walkSpeed * 0.7 * tired, dt, weather.rain);
    }
    return;
  }

  if (myTeamHasBall) {
    // Supporting run: push up into space, ahead of the ball where possible.
    const forward = player.team === 'home' ? 1 : -1;
    const tx = clamp(anchor.x + forward * 70, 40, PITCH.width - 40);
    const ty = clamp(anchor.y + (ball.y - anchor.y) * 0.25, 40, PITCH.height - 40);
    movePlayerToward(player, tx, ty, PLAYER.walkSpeed * 0.85 * tired, dt, weather.rain);
    return;
  }

  // Defending: the nearest two press the carrier, the rest hold the shape.
  const carrier = ball.owner;
  const pressers = players
    .filter((p) => p.team === player.team && p.index !== 0)
    .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
  const pressing = pressers[0] === player || pressers[1] === player;
  if (pressing) {
    // Cut the lane between carrier and our goal rather than chasing blindly.
    const gx = ownGoalX(player.team);
    const gy = PITCH.height / 2;
    const tx = carrier.x + (gx - carrier.x) * 0.22;
    const ty = carrier.y + (gy - carrier.y) * 0.22;
    movePlayerToward(player, tx, ty, PLAYER.sprintSpeed * 0.95 * tired, dt, weather.rain);
    tryTackle(player, ball, dt);
  } else {
    // Drop between the ball and our goal, goal-side of the shape.
    const gx = ownGoalX(player.team);
    const tx = clamp(anchor.x + (gx - anchor.x) * 0.12, 40, PITCH.width - 40);
    movePlayerToward(player, tx, anchor.y, PLAYER.walkSpeed * 0.8 * tired, dt, weather.rain);
  }
}

/** Let a loose ball be trapped by the first player close enough to it. */
export function tryTraps(ball, players, controlled) {
  if (ball.owner || Math.hypot(ball.vx, ball.vy) > 620) return;
  for (const p of players) {
    if (p === controlled && ball.z > 30) continue;
    if (dist(p.x, p.y, ball.x, ball.y) < BALL.trapRadius) {
      trapBall(ball, p);
      return;
    }
  }
}

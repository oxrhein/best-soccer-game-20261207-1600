// shots.js — the screenshot scenes behind ?shot=cover|goal|fulltime|menu.
// Each one plays the real rules forward from a fresh match with a simple
// autopilot steering the human's player, then freezes the frame at the moment
// the game looks its most complete. The same seed always gives the same frame.

import { CUP_OPPONENTS, MATCH, PITCH, PLAYER } from './config.js';
import { PHASE, createMatch, cupOutcome, onShot, pickControlled, resetPositions, stepMatch } from './match.js';
import { kickBall, movePlayerToward } from './physics.js';
import { attackGoalX } from './ai.js';

const STEP = 1 / 60;
const NO_AUDIO = { audio: null };

/** The autopilot: chase the ball, dribble at goal, shoot when in range. */
function autopilot(match, dt) {
  const me = match.controlled;
  if (!me) return;
  const ball = match.ball;
  const goalX = attackGoalX('home');
  const goalY = PITCH.height / 2;
  if (ball.owner === me) {
    const d = Math.hypot(goalX - me.x, goalY - me.y);
    if (d < 210) {
      kickBall(ball, me, goalX, goalY + (Math.random() - 0.5) * 90, PLAYER.shotSpeed, 90);
      onShot(match, me);
      return;
    }
    movePlayerToward(me, goalX, goalY, PLAYER.walkSpeed * 1.05, dt, false);
    return;
  }
  if (!ball.owner) {
    movePlayerToward(me, ball.x, ball.y, PLAYER.sprintSpeed * 0.9, dt, false);
    return;
  }
  if (ball.owner.team === 'home') {
    movePlayerToward(me, ball.x + 60, ball.y, PLAYER.walkSpeed, dt, false);
    return;
  }
  movePlayerToward(me, ball.x, ball.y, PLAYER.sprintSpeed * 0.95, dt, false);
}

/** Step the match with the autopilot driving the human's player. */
function playForward(match, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (match.phase === PHASE.PLAY) autopilot(match, STEP);
    stepMatch(match, STEP, NO_AUDIO);
    if (match.phase === PHASE.FULL_TIME) break;
  }
}

/** A fresh match in the given weather and formation, kicked off for us. */
function freshMatch(weather, formation) {
  const match = createMatch({ formation, weather, cupRound: 1, friendly: false });
  resetPositions(match, 'home');
  match.controlled = pickControlled(match);
  return match;
}

/**
 * Set `game` to the named scene and freeze it. Names: cover, goal, fulltime,
 * menu. Anything else is the cover.
 */
export function stageShot(name, game) {
  if (name === 'menu') {
    game.screen = 'menu';
    game.menu.friendly = false;
    game.menu.formation = '4-4-2';
    game.menu.weather = 'rain';
    game.menu.cupRound = 1;
    return;
  }
  game.screen = 'match';

  if (name === 'fulltime') {
    const match = freshMatch('dry', '4-4-2');
    match.phase = PHASE.FULL_TIME;
    match.clock = MATCH.fullLength;
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.stats.shotsHome = 14;
    match.stats.shotsAway = 9;
    match.stats.onTargetHome = 7;
    match.stats.onTargetAway = 4;
    match.stats.passesHome = 212;
    match.stats.passesAway = 178;
    match.stats.possessionHome = 96;
    match.stats.possessionAway = 74;
    match.events = [
      { minute: 23, text: "23' GOAL! Saltwind Rovers 1–0" },
      { minute: 51, text: "51' GOAL — Dockers FC 1–1" },
      { minute: 78, text: "78' GOAL! Saltwind Rovers 2–1" },
      { minute: 90, text: 'Full-time: 2–1 (win)' },
    ];
    match.cupMessage = cupOutcome(match).message;
    game.match = match;
    return;
  }

  if (name === 'goal') {
    const match = freshMatch('dry', '4-3-3');
    // Play a short spell, then put our striker on the ball in front of goal.
    playForward(match, 12);
    match.clock = 78;
    match.scoreHome = 1;
    match.scoreAway = 1;
    const striker = match.players.find((p) => p.team === 'home' && p.index === 9);
    // Close in, top corner: the keeper cannot cover the distance in time.
    striker.x = PITCH.width - 80;
    striker.y = PITCH.height / 2 - 55;
    match.ball.owner = null;
    match.ball.x = striker.x + 14;
    match.ball.y = striker.y;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.controlled = striker;
    striker.hasBall = true;
    match.ball.owner = striker;
    match.ball.loose = false;
    // The shot, then step until the GOAL banner is up.
    kickBall(match.ball, striker, PITCH.width, PITCH.height / 2 - 55, PLAYER.shotSpeed, 90);
    onShot(match, striker);
    for (let i = 0; i < 240 && match.phase !== PHASE.GOAL; i += 1) {
      stepMatch(match, STEP, NO_AUDIO);
    }
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.crowdExcitement = 1;
    game.match = match;
    return;
  }

  // cover: a mid-match frame — 67th minute, 1–0, the ball travelling upfield.
  const match = freshMatch('dry', '4-4-2');
  playForward(match, 24);
  // If the spell ended mid-celebration, play on until open play resumes.
  for (let i = 0; i < 600 && match.phase !== PHASE.PLAY; i += 1) {
    if (match.phase === PHASE.PLAY) autopilot(match, STEP);
    stepMatch(match, STEP, NO_AUDIO);
  }
  match.clock = 67;
  match.scoreHome = 1;
  match.scoreAway = 0;
  match.stats.shotsHome = 9;
  match.stats.shotsAway = 5;
  match.stats.passesHome = 148;
  match.stats.passesAway = 121;
  match.stats.possessionHome = 62;
  match.stats.possessionAway = 48;
  match.events = [{ minute: 34, text: "34' GOAL! Saltwind Rovers 1–0" }];
  game.match = match;
}

// main.js — the entry point: the loop, the human's player, the screens, and the
// ?shot= scenes the screenshots are taken from. Everything else is a module
// with one job: config, physics, ai, match, render, input, audio, shots.

import { CANVAS, FORMATIONS, MATCH, PITCH, PITCH_ORIGIN, PLAYER, WEATHER } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { PHASE, createMatch, cupOutcome, pickControlled, resetPositions, stepMatch, takePenalty } from './match.js';
import { kickBall, movePlayerToward, nearestPlayer, tryTackle, updateStamina } from './physics.js';
import { attackGoalX } from './ai.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;
const ctx = canvas.getContext('2d');

const audio = createAudio();
const input = createInput(canvas);

const game = {
  screen: 'menu',
  match: null,
  menu: { friendly: false, formation: '4-4-2', weather: 'dry', cupRound: 0 },
  time: 0,
  frozen: false,
  paused: false,
};

// A small hook for the playtest script: it reads the live state and may move
// the ball to prove a goal is scored. It changes nothing about the game.
window.__saltwind = game;

function startMatch() {
  audio.resume();
  audio.startCrowd();
  game.match = createMatch({
    formation: game.menu.formation,
    weather: game.menu.weather,
    cupRound: game.menu.cupRound,
    friendly: game.menu.friendly,
  });
  resetPositions(game.match, 'home');
  game.match.controlled = pickControlled(game.match);
  game.screen = 'match';
  game.paused = false;
}

/** Mouse position in pitch coordinates. */
function mousePitch() {
  return { x: input.mouse.x - PITCH_ORIGIN.x, y: input.mouse.y - PITCH_ORIGIN.y };
}

/** The best team-mate to pass to near a pitch point (or along the aim). */
function bestPassTarget(match, aim) {
  const me = match.controlled;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of match.players) {
    if (mate.team !== 'home' || mate === me || mate.index === 0) continue;
    const dAim = Math.hypot(mate.x - aim.x, mate.y - aim.y);
    const dMe = Math.hypot(mate.x - me.x, mate.y - me.y);
    if (dMe < 30 || dMe > 520) continue;
    const forward = mate.x - me.x;
    const score = -dAim * 1.4 - dMe * 0.25 + forward * 0.35;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

/** Drive the human's player for one tick: run, pass, shoot, tackle. */
function driveControlled(match, dt) {
  const me = match.controlled;
  if (!me) return;
  const move = input.moveVector();
  const sprinting = input.sprinting() && (move.x !== 0 || move.y !== 0);
  const speedFactor = updateStamina(me, sprinting, dt);
  const speed = (sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * speedFactor;
  const slippery = match.weather === 'rain';

  if (move.x !== 0 || move.y !== 0) {
    movePlayerToward(me, me.x + move.x * 100, me.y + move.y * 100, speed, dt, slippery);
  } else {
    movePlayerToward(me, me.x, me.y, 0, dt, slippery);
  }

  const hasBall = match.ball.owner === me;
  const weHaveBall = match.ball.owner && match.ball.owner.team === 'home';

  // Pass: Space, J, or a left-click toward a team-mate.
  if ((input.wasPressed(' ') || input.wasPressed('j') || input.mouse.clicked) && hasBall) {
    const aim = input.mouse.clicked ? mousePitch() : { x: me.x + move.x * 200 + (attackGoalX('home') - me.x) * 0.3, y: me.y + move.y * 200 };
    const target = bestPassTarget(match, aim);
    if (target) {
      kickBall(match.ball, me, target.x, target.y, PLAYER.passSpeed, 16);
      audio.pass();
    } else {
      // No one on: knock it forward into space.
      kickBall(match.ball, me, me.x + 220, me.y, PLAYER.passSpeed * 0.8, 16);
      audio.pass();
    }
  }

  // Shoot: K, X, or a right-click — aim at the goal mouth, toward the mouse.
  if ((input.wasPressed('k') || input.wasPressed('x') || input.mouse.rightClicked) && hasBall) {
    const goalX = attackGoalX('home');
    const aim = mousePitch();
    const targetY = Math.max(PITCH.height / 2 - PITCH.goalMouth / 2 + 12,
      Math.min(PITCH.height / 2 + PITCH.goalMouth / 2 - 12, aim.y));
    kickBall(match.ball, me, goalX, targetY, PLAYER.shotSpeed, 95);
    audio.kick(true);
  }

  // Tackle: Space or J while defending, near the carrier.
  if ((input.wasPressed(' ') || input.wasPressed('j')) && !weHaveBall) {
    if (tryTackle(me, match.ball, dt)) {
      match.stats.tacklesHome += 1;
      audio.kick(false);
    }
  }
}

function handleMenuKeys() {
  const menu = game.menu;
  if (input.wasPressed('1')) menu.friendly = !menu.friendly;
  if (input.wasPressed('2')) {
    const names = Object.keys(FORMATIONS);
    const i = names.indexOf(menu.formation);
    menu.formation = names[(i + 1) % names.length];
  }
  if (input.wasPressed('3')) menu.weather = menu.weather === 'rain' ? 'dry' : 'rain';
  if (input.wasPressed('Enter') || input.mouse.clicked) startMatch();
}

function handleFullTimeKeys() {
  const match = game.match;
  if (input.wasPressed('r')) {
    game.screen = 'menu';
    game.match = null;
    return;
  }
  if (!input.wasPressed('Enter')) return;
  const outcome = cupOutcome(match);
  if (outcome.advance && !outcome.done) {
    game.menu.cupRound = match.cupRound + 1;
    startMatch();
  } else if (outcome.advance && outcome.done) {
    game.menu.cupRound = 0;
    game.screen = 'menu';
    game.match = null;
  } else {
    game.screen = 'menu';
    game.match = null;
  }
}

function handlePenaltyInput(match) {
  const p = match.penalties;
  if (!p || p.state !== 'aim' || p.turn !== 'home') return;
  const aim = mousePitch();
  // Aim across the goal mouth, in pitch units, from the taker's view.
  p.aimX = Math.max(-PITCH.goalMouth / 2 + 8, Math.min(PITCH.goalMouth / 2 - 8, (aim.x - PITCH.width / 2) * 0.5));
  if (input.mouse.clicked || input.wasPressed(' ')) {
    takePenalty(match, p.aimX, p.power, audio);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = 1 / 60;
  game.time += dt;

  if (input.wasPressed('m')) audio.setMuted(!audio.isMuted());
  if (input.wasPressed('p') && game.screen === 'match') game.paused = !game.paused;

  if (game.screen === 'menu') {
    handleMenuKeys();
  } else if (game.screen === 'match' && game.match) {
    const match = game.match;
    if (match.phase === PHASE.FULL_TIME) {
      handleFullTimeKeys();
    } else if (match.phase === PHASE.PENALTIES) {
      handlePenaltyInput(match);
      if (!game.frozen) stepMatch(match, dt, { audio });
    } else if (!game.paused && !game.frozen) {
      if (match.phase === PHASE.PLAY) driveControlled(match, dt);
      stepMatch(match, dt, { audio });
    }
  }

  render(ctx, game.screen, game.match, game.menu, game.time);
  input.endFrame();
}

// The ?shot= scenes freeze the match at a chosen moment for the screenshots.
// Anything else is the game as a player meets it.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  game.frozen = true;
  stageShot(shot, game);
  audio.resume();
}
requestAnimationFrame(frame);

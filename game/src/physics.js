// physics.js — the ball and the bodies: movement, friction, tackling, and the
// two goal mouths. Everything is plain numbers in pitch space; rendering and
// decisions live elsewhere.

import { BALL, PITCH, PLAYER } from './config.js';

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

/** A player on the pitch: position, velocity, stamina, role and tackle timer. */
export function makePlayer(team, index, x, y) {
  return {
    team, index, x, y, vx: 0, vy: 0,
    homeX: x, homeY: y,
    stamina: PLAYER.staminaMax,
    tackleTimer: 0,
    hasBall: false,
    speedBoost: 1,
  };
}

/** The ball: position, velocity, who last touched it, and who owns it now. */
export function makeBall() {
  return {
    x: PITCH.width / 2, y: PITCH.height / 2,
    vx: 0, vy: 0, z: 0, vz: 0,
    owner: null, lastTouch: null, loose: true,
  };
}

/**
 * Step one player toward `tx, ty` at up to `speed`, with acceleration and the
 * rain's heavier turning. Returns nothing; the player is moved in place.
 */
export function movePlayerToward(p, tx, ty, speed, dt, slippery) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
  } else {
    const grip = slippery ? PLAYER.turnGrip * 0.6 : PLAYER.turnGrip;
    const wantX = (dx / d) * speed;
    const wantY = (dy / d) * speed;
    p.vx += (wantX - p.vx) * Math.min(1, grip * dt);
    p.vy += (wantY - p.vy) * Math.min(1, grip * dt);
  }
  p.x = clamp(p.x + p.vx * dt, PLAYER.radius, PITCH.width - PLAYER.radius);
  p.y = clamp(p.y + p.vy * dt, PLAYER.radius, PITCH.height - PLAYER.radius);
  if (p.tackleTimer > 0) p.tackleTimer -= dt;
}

/** Drain stamina while sprinting, recover while jogging; returns speed factor. */
export function updateStamina(p, sprinting, dt) {
  if (sprinting && p.stamina > 0) {
    p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  }
  return p.stamina < PLAYER.tiredBelow ? 0.82 : 1;
}

/**
 * Step the ball: friction, wall bounces off the touchlines, and the goal
 * mouths. Returns 'home' | 'away' | null when the ball crosses a goal line.
 */
export function stepBall(ball, dt, friction) {
  if (ball.owner) {
    ball.x = ball.owner.x + ball.owner.vx * 0.02;
    ball.y = ball.owner.y + ball.owner.vy * 0.02;
    ball.vx = 0;
    ball.vy = 0;
    return null;
  }
  // friction is a per-second decay rate: rain keeps the ball sliding longer.
  const decay = Math.exp(-friction * 2.2 * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 340 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  const half = PITCH.goalMouth / 2;
  const cy = PITCH.height / 2;
  // Left goal (away team attacks left; home defends it): ball past x = 0.
  if (ball.x < -BALL.radius) {
    if (Math.abs(ball.y - cy) < half) return 'away';
    ball.x = BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.width + BALL.radius) {
    if (Math.abs(ball.y - cy) < half) return 'home';
    ball.x = PITCH.width - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < BALL.radius) { ball.y = BALL.radius; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > PITCH.height - BALL.radius) { ball.y = PITCH.height - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.55; }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  return null;
}

/** Kick the ball from `from` toward (`tx`, `ty`) at `speed`, with lift. */
export function kickBall(ball, from, tx, ty, speed, lift) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.loose = true;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift || 0;
  ball.lastTouch = from;
}

/** Give the ball to a player: it sticks to their feet until kicked or lost. */
export function trapBall(ball, player) {
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = player;
  ball.loose = false;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.lastTouch = player;
  player.hasBall = true;
}

/**
 * A tackle: the defender lunges at the ball carrier. Returns true when the
 * ball is won (a clean poke) — a mistimed lunge just slows the defender.
 */
export function tryTackle(defender, ball, dt) {
  if (defender.tackleTimer > 0 || !ball.owner || ball.owner.team === defender.team) return false;
  const d = dist(defender.x, defender.y, ball.owner.x, ball.owner.y);
  if (d > PLAYER.tackleRange + 14) return false;
  defender.tackleTimer = PLAYER.tackleCooldown;
  const carrierSpeed = Math.hypot(ball.owner.vx, ball.owner.vy);
  const winChance = 0.62 + (carrierSpeed < 60 ? 0.18 : 0) - (defender.stamina < 30 ? 0.12 : 0);
  if (Math.random() < winChance) {
    const carrier = ball.owner;
    carrier.hasBall = false;
    ball.owner = null;
    ball.loose = true;
    // The ball squirts loose toward the defender's own half.
    const dir = defender.team === 'home' ? 1 : -1;
    ball.vx = dir * 160 + (Math.random() - 0.5) * 120;
    ball.vy = (Math.random() - 0.5) * 220;
    ball.lastTouch = defender;
    return true;
  }
  // Mistimed: the defender stumbles and the carrier keeps the ball.
  defender.vx *= 0.3;
  defender.vy *= 0.3;
  return false;
}

/** The nearest player of `team` to a point, optionally skipping one player. */
export function nearestPlayer(players, team, x, y, skip) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || p === skip) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

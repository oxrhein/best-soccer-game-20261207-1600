// match.js — the match itself: the clock, the score, the cup ladder, the
// statistics, extra time and the penalty shoot-out. It owns no pixels and no
// keys; render.js draws what it holds, main.js drives it.

import {
  BALL, CUP_OPPONENTS, CUP_ROUNDS, FORMATIONS, MATCH, PITCH, PLAYER, TEAMS,
} from './config.js';
import { makeBall, makePlayer, nearestPlayer, stepBall, trapBall } from './physics.js';
import { attackGoalX, ownGoalX, stepAI, tryTraps } from './ai.js';

export const PHASE = {
  MENU: 'menu',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  HALF_TIME: 'halftime',
  FULL_TIME: 'fulltime',
  EXTRA_TIME: 'extratime',
  PENALTIES: 'penalties',
  CUP_OVER: 'cupover',
};

/** A fresh match: eleven per side, the ball at the centre spot, 0-0. */
export function createMatch(options) {
  const formation = options.formation || '4-4-2';
  const weather = options.weather || 'dry';
  const cupRound = options.cupRound ?? 0;
  const opponent = CUP_OPPONENTS[cupRound] || CUP_OPPONENTS[0];
  const awayTeam = options.friendly
    ? { ...TEAMS.away }
    : { name: opponent.name, short: opponent.short, colour: opponent.colour, trim: opponent.trim, numbers: 'white' };

  const players = [];
  const slots = FORMATIONS[formation].slots;
  for (let i = 0; i < 11; i += 1) {
    const s = slots[i];
    players.push(makePlayer('home', i, s[0] * PITCH.width, s[1] * PITCH.height));
  }
  const awayFormation = ['4-4-2', '4-3-3', '3-5-2', '5-3-2'][cupRound % 4];
  const awaySlots = FORMATIONS[awayFormation].slots;
  for (let i = 0; i < 11; i += 1) {
    const s = awaySlots[i];
    players.push(makePlayer('away', i, PITCH.width - s[0] * PITCH.width, PITCH.height - s[1] * PITCH.height));
  }

  return {
    homeTeam: TEAMS.home,
    awayTeam,
    formation,
    weather,
    cupRound,
    cupName: options.friendly ? 'Friendly — Saltwind Park' : CUP_ROUNDS[cupRound],
    friendly: !!options.friendly,
    players,
    ball: makeBall(),
    phase: PHASE.KICKOFF,
    phaseTimer: MATCH.kickoffCountdown,
    clock: 0, // match minutes, 0..90 (+30 in extra time)
    scoreHome: 0,
    scoreAway: 0,
    scorer: null,
    half: 1,
    extraTime: false,
    time: 0, // real seconds since kickoff, for AI decisions
    controlled: null,
    stats: {
      shotsHome: 0, shotsAway: 0, onTargetHome: 0, onTargetAway: 0,
      passesHome: 0, passesAway: 0, tacklesHome: 0, tacklesAway: 0,
      possessionHome: 0, possessionAway: 0,
    },
    penalties: null,
    crowdExcitement: 0,
    events: [],
    lastGoalMinute: 0,
  };
}

/** Put everyone back on their formation spots for a kickoff. */
export function resetPositions(match, kickingOff) {
  const slots = FORMATIONS[match.formation].slots;
  for (const p of match.players) {
    if (p.team === 'home') {
      const s = slots[p.index];
      p.x = s[0] * PITCH.width;
      p.y = s[1] * PITCH.height;
    } else {
      const awaySlots = FORMATIONS[['4-4-2', '4-3-3', '3-5-2', '5-3-2'][match.cupRound % 4]].slots;
      const s = awaySlots[p.index];
      p.x = PITCH.width - s[0] * PITCH.width;
      p.y = PITCH.height - s[1] * PITCH.height;
    }
    p.vx = 0; p.vy = 0; p.hasBall = false; p.decision = null;
  }
  match.ball = makeBall();
  if (kickingOff === 'home') {
    const striker = match.players.find((p) => p.team === 'home' && p.index === 9);
    striker.x = PITCH.width / 2 - 26;
    striker.y = PITCH.height / 2;
    const mate = match.players.find((p) => p.team === 'home' && p.index === 10);
    mate.x = PITCH.width / 2 + 26;
    mate.y = PITCH.height / 2;
    trapBall(match.ball, striker);
  } else if (kickingOff === 'away') {
    const striker = match.players.find((p) => p.team === 'away' && p.index === 9);
    striker.x = PITCH.width / 2 + 26;
    striker.y = PITCH.height / 2;
    trapBall(match.ball, striker);
  }
  match.controlled = pickControlled(match);
}

/** The human controls the outfield player nearest the ball. */
export function pickControlled(match) {
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== 'home' || p.index === 0) continue;
    const d = Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function logEvent(match, text) {
  match.events.push({ minute: Math.floor(match.clock), text });
  if (match.events.length > 24) match.events.shift();
}

/** A shot was taken: count it, and on-target when it is heading for the mouth. */
export function onShot(match, player) {
  const goalX = attackGoalX(player.team);
  const goalY = PITCH.height / 2;
  const dx = goalX - player.x;
  const dy = goalY - player.y;
  const d = Math.hypot(dx, dy) || 1;
  const reachY = player.y + (dy / d) * Math.abs(dx);
  const onTarget = Math.abs(reachY - goalY) < PITCH.goalMouth / 2;
  if (player.team === 'home') {
    match.stats.shotsHome += 1;
    if (onTarget) match.stats.onTargetHome += 1;
  } else {
    match.stats.shotsAway += 1;
    if (onTarget) match.stats.onTargetAway += 1;
  }
}

/** A pass was made: count it for the passing team. */
export function onPass(match, player) {
  if (player.team === 'home') match.stats.passesHome += 1;
  else match.stats.passesAway += 1;
}

/** A goal! Credit it, celebrate, and set up the restart. */
export function onGoal(match, scoringTeam, audio) {
  const minute = Math.floor(match.clock);
  match.lastGoalMinute = minute;
  if (scoringTeam === 'home') {
    match.scoreHome += 1;
    match.scorer = `GOAL! Saltwind Rovers ${match.scoreHome}–${match.scoreAway}`;
    if (audio) audio.cheer();
  } else {
    match.scoreAway += 1;
    match.scorer = `GOAL — ${match.awayTeam.name} ${match.scoreHome}–${match.scoreAway}`;
    if (audio) audio.groan();
  }
  logEvent(match, `${minute}' ${match.scorer}`);
  match.crowdExcitement = 1;
  match.phase = PHASE.GOAL;
  match.phaseTimer = MATCH.goalCelebration;
  if (audio) audio.whistle(1);
}

/** The clock at the end of a half: half-time, extra time, or the whistle. */
function endOfHalf(match, audio) {
  if (match.half === 1) {
    match.half = 2;
    match.phase = PHASE.HALF_TIME;
    match.phaseTimer = MATCH.halfTimeLength;
    resetPositions(match, match.scoreHome >= match.scoreAway ? 'away' : 'home');
    if (audio) audio.whistle(2);
    logEvent(match, `Half-time: ${match.scoreHome}–${match.scoreAway}`);
    return;
  }
  if (match.scoreHome !== match.scoreAway || match.friendly) {
    finishMatch(match, audio);
    return;
  }
  // A drawn cup tie goes to extra time, then penalties.
  if (!match.extraTime) {
    match.extraTime = true;
    match.phase = PHASE.EXTRA_TIME;
    match.phaseTimer = MATCH.kickoffCountdown;
    resetPositions(match, 'home');
    logEvent(match, 'Extra time — golden goal decides it');
    if (audio) audio.whistle(2);
    return;
  }
  startPenalties(match, audio);
}

function finishMatch(match, audio) {
  match.phase = PHASE.FULL_TIME;
  match.phaseTimer = 0;
  if (audio) audio.whistle(3);
  const result = match.scoreHome > match.scoreAway ? 'win' : match.scoreHome < match.scoreAway ? 'loss' : 'draw';
  logEvent(match, `Full-time: ${match.scoreHome}–${match.scoreAway} (${result})`);
}

/** Five kicks each, taken in turns; sudden death after that. */
function startPenalties(match, audio) {
  match.penalties = {
    kicks: [],
    turn: 'home',
    round: 1,
    homeMade: 0, awayMade: 0,
    homeTaken: 0, awayTaken: 0,
    state: 'aim',
    aimX: 0,
    power: 0,
    powerDir: 1,
    result: null,
    over: false,
    winner: null,
  };
  match.phase = PHASE.PENALTIES;
  match.phaseTimer = 0;
  if (audio) audio.whistle(2);
  logEvent(match, 'Penalties — five kicks each');
}

/** Resolve one penalty kick once the player locks the aim and power. */
export function takePenalty(match, aimX, power, audio) {
  const p = match.penalties;
  if (!p || p.state !== 'aim' || p.over) return;
  const keeperReach = 52 + Math.random() * 40;
  const onTarget = Math.abs(aimX) < PITCH.goalMouth / 2 - 12;
  const scored = onTarget && Math.abs(aimX) > keeperReach && power > 0.25 && power < 0.96;
  const team = p.turn;
  if (team === 'home') { p.homeTaken += 1; if (scored) p.homeMade += 1; }
  else { p.awayTaken += 1; if (scored) p.awayMade += 1; }
  p.kicks.push({ team, scored, aimX, power });
  p.result = scored ? 'SCORED!' : (onTarget ? 'SAVED!' : 'WIDE!');
  p.state = 'result';
  p.resultTimer = 1.6;
  if (audio) { if (scored) audio.cheer(); else audio.groan(); }
  if (scored) match.crowdExcitement = 1;
  logEvent(match, `Penalty ${team === 'home' ? 'SAL' : match.awayTeam.short}: ${p.result}`);
}

function advancePenalties(match) {
  const p = match.penalties;
  if (!p) return;
  p.state = 'aim';
  p.result = null;
  p.aimX = 0;
  p.power = 0;
  // The shoot-out is over when both sides have had five and the scores differ,
  // or when one side can no longer be caught.
  const homeLeft = 5 - p.homeTaken;
  const awayLeft = 5 - p.awayTaken;
  if (p.homeTaken >= 5 && p.awayTaken >= 5) {
    if (p.homeMade !== p.awayMade) { endPenalties(match, p.homeMade > p.awayMade ? 'home' : 'away'); return; }
    p.round += 1; // sudden death: one kick each until someone leads
  } else if (p.homeTaken >= 5 && p.homeMade < p.awayMade - awayLeft) {
    endPenalties(match, 'away'); return;
  } else if (p.awayTaken >= 5 && p.awayMade < p.homeMade - homeLeft) {
    endPenalties(match, 'home'); return;
  }
  p.turn = p.turn === 'home' ? 'away' : 'home';
  if (p.turn === 'away') {
    // The away taker is the computer: pick an aim and a power, then kick.
    p.aimX = (Math.random() * 2 - 1) * (PITCH.goalMouth / 2 - 20);
    p.power = 0.55 + Math.random() * 0.3;
    takePenalty(match, p.aimX, p.power, null);
  }
}

function endPenalties(match, winner) {
  const p = match.penalties;
  p.over = true;
  p.winner = winner;
  if (winner === 'home') {
    match.scoreHome += 1; // the shoot-out winner takes the tie
  } else {
    match.scoreAway += 1;
  }
  match.phase = PHASE.FULL_TIME;
  match.phaseTimer = 0;
  logEvent(match, `Penalties ${p.homeMade}–${p.awayMade}: ${winner === 'home' ? 'Saltwind Rovers win the shoot-out!' : `${match.awayTeam.name} win the shoot-out`}`);
}

/** Advance the match by dt real seconds. `hooks` carries audio + AI state. */
export function stepMatch(match, dt, hooks) {
  const { audio } = hooks;
  match.time += dt;
  if (match.crowdExcitement > 0) match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.25);

  if (match.phase === PHASE.PENALTIES) {
    const p = match.penalties;
    if (p && p.state === 'result') {
      p.resultTimer -= dt;
      if (p.resultTimer <= 0) advancePenalties(match);
    }
    if (p && p.state === 'aim' && p.turn === 'home') {
      p.power += p.powerDir * dt * 1.6;
      if (p.power > 1) { p.power = 1; p.powerDir = -1; }
      if (p.power < 0) { p.power = 0; p.powerDir = 1; }
    }
    return;
  }

  if (match.phase === PHASE.KICKOFF || match.phase === PHASE.EXTRA_TIME) {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      match.phase = PHASE.PLAY;
      if (audio) audio.whistle(1);
    }
    return;
  }

  if (match.phase === PHASE.GOAL) {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      resetPositions(match, match.scoreHome > match.scoreAway ? 'away' : 'home');
      match.phase = PHASE.KICKOFF;
      match.phaseTimer = MATCH.kickoffCountdown;
    }
    return;
  }

  if (match.phase === PHASE.HALF_TIME) {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      match.phase = PHASE.KICKOFF;
      match.phaseTimer = MATCH.kickoffCountdown;
    }
    return;
  }

  if (match.phase !== PHASE.PLAY) return;

  // The clock: 90 minutes over 150 real seconds, plus 30 in extra time.
  const limit = match.extraTime ? MATCH.fullLength + MATCH.extraTimeLength : MATCH.fullLength;
  match.clock += MATCH.minutesPerSecond * dt;
  if (match.clock >= limit) {
    match.clock = limit;
    endOfHalf(match, audio);
    return;
  }

  // Possession: whoever owns the ball owns the minute.
  if (match.ball.owner) {
    if (match.ball.owner.team === 'home') match.stats.possessionHome += dt;
    else match.stats.possessionAway += dt;
  }

  // The ball, the traps, and the goals.
  const friction = match.weather === 'rain' ? 0.16 : 0.42;
  const goal = stepBall(match.ball, dt, friction);
  if (goal) {
    onGoal(match, goal, audio);
    return;
  }
  tryTraps(match.ball, match.players, match.controlled);

  // Everyone else thinks; the human's player is steered by main.js.
  const aiState = {
    formation: match.formation,
    weather: { rain: match.weather === 'rain' },
    time: match.time,
    onShot: (player) => onShot(match, player),
    onPass: (player) => onPass(match, player),
  };
  for (const p of match.players) stepAI(p, match.ball, match.players, aiState, dt, match.controlled);

  // The goalkeeper is not the controlled player, but the AI handles him too.
  // Re-pick the controlled player when the ball changes hands.
  if (!match.controlled || match.controlled.hasBall === false) {
    const best = pickControlled(match);
    if (best && best !== match.controlled) match.controlled = best;
  }
}

/** What the cup looks like after this match: advance, or go home. */
export function cupOutcome(match) {
  if (match.friendly) return { advance: false, done: true, message: 'Friendly over — back to the harbour.' };
  if (match.scoreHome > match.scoreAway) {
    if (match.cupRound >= 6) return { advance: true, done: true, message: 'CHAMPIONS! Saltwind Rovers lift the Harbour Cup!' };
    return { advance: true, done: false, message: `Through to ${CUP_ROUNDS[match.cupRound + 1]}!` };
  }
  return { advance: false, done: true, message: 'Knocked out — the cup run ends here.' };
}

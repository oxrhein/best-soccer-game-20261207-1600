// render.js — everything the eye sees: the harbour pitch, the stands and the
// crowd, the two kits, the ball, the scoreboard and clock, and every screen
// from the menu to the full-time whistle. All drawing is plain canvas 2D.

import { CANVAS, CUP_OPPONENTS, CUP_ROUNDS, FORMATIONS, MATCH, PITCH, PITCH_ORIGIN, SQUAD_NAMES, SQUAD_NUMBERS, WEATHER } from './config.js';
import { PHASE } from './match.js';
import { clamp } from './physics.js';

const OX = PITCH_ORIGIN.x;
const OY = PITCH_ORIGIN.y;

function px(x) { return OX + x; }
function py(y) { return OY + y; }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, match, time) {
  // Four stands of dots around the pitch; on a goal the home end jumps.
  const excited = match.crowdExcitement;
  const cols = ['#f59e0b', '#38bdf8', '#f472b6', '#a3e635', '#e2e8f0', '#f87171'];
  const crowd = (x0, y0, x1, y1, n, seed) => {
    for (let i = 0; i < n; i += 1) {
      const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
      const frac = s - Math.floor(s);
      const x = x0 + frac * (x1 - x0);
      const s2 = Math.sin(seed * 3.7 + i * 11.13) * 24634.6345;
      const y = y0 + (s2 - Math.floor(s2)) * (y1 - y0);
      const jump = excited > 0 && Math.sin(time * 14 + i) > 0.2 ? -7 * excited : 0;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.arc(x, y + jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, CANVAS.width, OY - 8);
  ctx.fillRect(0, OY + PITCH.height + 8, CANVAS.width, CANVAS.height - OY - PITCH.height - 8);
  ctx.fillRect(0, OY - 8, OX - 8, PITCH.height + 16);
  ctx.fillRect(OX + PITCH.width + 8, OY - 8, CANVAS.width - OX - PITCH.width - 8, PITCH.height + 16);
  crowd(10, 8, CANVAS.width - 10, OY - 14, 260, 1);
  crowd(10, OY + PITCH.height + 14, CANVAS.width - 10, CANVAS.height - 8, 260, 2);
  crowd(8, OY, OX - 14, OY + PITCH.height, 150, 3);
  crowd(OX + PITCH.width + 14, OY, CANVAS.width - 8, OY + PITCH.height, 150, 4);
  // The harbour beyond the far stand: masts and a lighthouse, Saltwind's home.
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, CANVAS.width, 6);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const x = 60 + i * 140;
    ctx.beginPath();
    ctx.moveTo(x, 6);
    ctx.lineTo(x, -2);
    ctx.stroke();
  }
}

function drawPitch(ctx, match, time) {
  // Mown stripes, then the markings: touchlines, halfway line, centre circle,
  // penalty boxes, six-yard boxes, spots and corner arcs.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#16a34a';
    ctx.fillRect(OX + (i * PITCH.width) / 10, OY, PITCH.width / 10, PITCH.height);
  }
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.strokeRect(OX, OY, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(OX + PITCH.width / 2, OY);
  ctx.lineTo(OX + PITCH.width / 2, OY + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(OX + PITCH.width / 2, OY + PITCH.height / 2, PITCH.centreCircle, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(OX + PITCH.width / 2, OY + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [0, 1]) {
    const x0 = side === 0 ? OX : OX + PITCH.width - PITCH.penaltyBoxW;
    ctx.strokeRect(x0, OY + (PITCH.height - PITCH.penaltyBoxH) / 2, PITCH.penaltyBoxW, PITCH.penaltyBoxH);
    const sx0 = side === 0 ? OX : OX + PITCH.width - PITCH.sixYardW;
    ctx.strokeRect(sx0, OY + (PITCH.height - PITCH.sixYardH) / 2, PITCH.sixYardW, PITCH.sixYardH);
    const spotX = side === 0 ? OX + PITCH.spotDistance : OX + PITCH.width - PITCH.spotDistance;
    ctx.beginPath();
    ctx.arc(spotX, OY + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [OY, OY + PITCH.height]) {
      ctx.beginPath();
      ctx.arc(OX + (side === 0 ? 0 : PITCH.width), cy, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
  // The two goals: white frames standing off the goal lines.
  for (const side of [0, 1]) {
    const gx = side === 0 ? OX - PITCH.goalDepth : OX + PITCH.width;
    const gy = OY + (PITCH.height - PITCH.goalMouth) / 2;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(gx, gy, PITCH.goalDepth, 5);
    ctx.fillRect(gx, gy + PITCH.goalMouth - 5, PITCH.goalDepth, 5);
    ctx.fillRect(side === 0 ? gx : gx + PITCH.goalDepth - 5, gy, 5, PITCH.goalMouth);
    ctx.strokeStyle = 'rgba(226,232,240,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * PITCH.goalDepth) / 5, gy);
      ctx.lineTo(gx + (i * PITCH.goalDepth) / 5, gy + PITCH.goalMouth);
      ctx.stroke();
    }
  }
  // Rain: diagonal streaks and a darker, slick sheen.
  if (match.weather === 'rain') {
    ctx.fillStyle = 'rgba(15,23,42,0.10)';
    ctx.fillRect(OX, OY, PITCH.width, PITCH.height);
    ctx.strokeStyle = 'rgba(226,232,240,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 60; i += 1) {
      const rx = OX + ((i * 173 + Math.floor(time * 900)) % PITCH.width);
      const ry = OY + ((i * 97) % PITCH.height);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 14);
      ctx.stroke();
    }
  }
}

function drawPlayer(ctx, p, team, isControlled, time) {
  const x = px(p.x);
  const y = py(p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 8, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // The controlled player gets a ring and a name tag.
  if (isControlled) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', x, y - 24);
  }
  // Kit: a circle with the trim, the number, and a direction tick.
  ctx.fillStyle = team.colour;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = team.numbers;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(SQUAD_NUMBERS[p.index]), x, y + 0.5);
  // Stamina bar under tired players.
  if (p.stamina < 45) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 13, y + 17, 26, 4);
    ctx.fillStyle = p.stamina < 25 ? '#ef4444' : '#f59e0b';
    ctx.fillRect(x - 13, y + 17, 26 * (p.stamina / 100), 4);
  }
  // The ball carrier gets a small shadow of the ball at his feet.
  ctx.textBaseline = 'alphabetic';
}

function drawBall(ctx, ball, time) {
  const x = px(ball.x);
  const y = py(ball.y) - ball.z * 0.35;
  const shadowScale = clamp(1 - ball.z / 220, 0.4, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(px(ball.x) + 2, py(ball.y) + 5, 8 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // A classic black-and-white ball: white disc, black pentagon, spinning seam.
  // Drawn a touch larger than its physics radius so it reads at speed.
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(x, y, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, 9.5, 0, Math.PI * 2);
  ctx.stroke();
  const spin = time * (Math.hypot(ball.vx, ball.vy) / 60 + 0.5);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(x + Math.cos(spin) * 3, y + Math.sin(spin) * 3, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - Math.cos(spin) * 5, y - Math.sin(spin) * 5, 2, 0, Math.PI * 2);
  ctx.fill();
}

function clockText(match) {
  const mins = Math.floor(match.clock);
  const label = match.extraTime ? `${mins}' ET` : `${mins}'`;
  return label;
}

function drawScoreboard(ctx, match) {
  const w = 460;
  const x = (CANVAS.width - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(2,6,23,0.92)';
  roundRect(ctx, x, y, w, 44, 8);
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 44, 8);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const home = match.homeTeam.short;
  const away = match.awayTeam.short;
  ctx.fillText(`${home}  ${match.scoreHome} – ${match.scoreAway}  ${away}`, CANVAS.width / 2, y + 16);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = match.phase === PHASE.PLAY ? '#4ade80' : '#facc15';
  const phaseLabel = match.phase === PHASE.PLAY ? clockText(match)
    : match.phase === PHASE.GOAL ? 'GOAL!'
    : match.phase === PHASE.HALF_TIME ? 'HALF-TIME'
    : match.phase === PHASE.KICKOFF ? 'KICK-OFF'
    : match.phase === PHASE.PENALTIES ? 'PENALTIES'
    : match.phase === PHASE.FULL_TIME ? 'FULL-TIME'
    : clockText(match);
  ctx.fillText(`${phaseLabel}   ·   ${match.cupName}`, CANVAS.width / 2, y + 36);
  ctx.textBaseline = 'alphabetic';
}

function drawStatsStrip(ctx, match) {
  const totalPoss = match.stats.possessionHome + match.stats.possessionAway || 1;
  const homePct = Math.round((match.stats.possessionHome / totalPoss) * 100);
  const y = CANVAS.height - 26;
  ctx.fillStyle = 'rgba(2,6,23,0.85)';
  ctx.fillRect(0, y - 8, CANVAS.width, 34);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Shots ${match.stats.shotsHome}–${match.stats.shotsAway}   On target ${match.stats.onTargetHome}–${match.stats.onTargetAway}   Passes ${match.stats.passesHome}–${match.stats.passesAway}`, 16, y + 8);
  ctx.textAlign = 'right';
  ctx.fillText(`Possession ${homePct}%–${100 - homePct}%   ${match.weather === 'rain' ? '🌧 Rain — slippery ball' : '☀ Dry — fast grass'}   ${match.formation}`, CANVAS.width - 16, y + 8);
  ctx.textAlign = 'left';
}

function banner(ctx, title, sub, colour) {
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  ctx.fillRect(0, 250, CANVAS.width, 150);
  ctx.fillStyle = colour;
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, CANVAS.width / 2, 320);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '22px sans-serif';
  ctx.fillText(sub, CANVAS.width / 2, 360);
  ctx.textAlign = 'left';
}

function drawMenu(ctx, menu, time) {
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  // A harbour skyline behind the menu: the lighthouse, the masts, the tide.
  ctx.fillStyle = '#075985';
  ctx.fillRect(0, 430, CANVAS.width, 290);
  ctx.fillStyle = '#f59e0b';
  for (let i = 0; i < 40; i += 1) {
    const x = (i * 97) % CANVAS.width;
    const y = 470 + ((i * 53) % 200);
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(1206, 220, 22, 210);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(1217, 210, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SALTWIND ROVERS', CANVAS.width / 2, 130);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText('7-Match Harbour Cup  ·  11v11  ·  4 formations  ·  rain, extra time & penalties', CANVAS.width / 2, 172);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '18px sans-serif';
  ctx.fillText('A seaside club with one tide left: win seven ties and lift the cup.', CANVAS.width / 2, 205);

  // Mode, formation and weather pickers — click them, or use 1/2/3 and arrows.
  const rows = [
    { label: 'MODE', value: menu.friendly ? 'Friendly — one match at Saltwind Park' : `Harbour Cup — ${CUP_ROUNDS[menu.cupRound]}`, hint: '[1] toggle Cup / Friendly' },
    { label: 'FORMATION', value: FORMATIONS[menu.formation].label, hint: '[2] cycle formation' },
    { label: 'WEATHER', value: WEATHER[menu.weather].label, hint: '[3] toggle rain' },
  ];
  rows.forEach((row, i) => {
    const y = 260 + i * 62;
    ctx.fillStyle = 'rgba(2,6,23,0.55)';
    roundRect(ctx, 300, y, 680, 48, 8);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 300, y, 680, 48, 8);
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, 320, y + 20);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(row.value, 320, y + 40);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(row.hint, 960, y + 29);
    ctx.textAlign = 'left';
  });
  // The cup ladder: all seven ties, the one we are on lit up.
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('THE CUP LADDER — 7 ties to the trophy', 300, 470);
  CUP_ROUNDS.forEach((round, i) => {
    const opp = CUP_OPPONENTS[i];
    const x = 300 + (i % 4) * 175;
    const y = 486 + Math.floor(i / 4) * 44;
    const current = !menu.friendly && menu.cupRound === i;
    ctx.fillStyle = current ? '#facc15' : 'rgba(2,6,23,0.55)';
    roundRect(ctx, x, y, 165, 34, 6);
    ctx.fill();
    ctx.fillStyle = current ? '#111827' : '#e2e8f0';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`${i + 1}. ${opp.short} — ${round.split('—')[0].trim()}`, x + 8, y + 21);
  });
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  const blink = Math.sin(time * 4) > -0.2;
  if (blink) ctx.fillText('Press ENTER or click to kick off', CANVAS.width / 2, 620);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('Move: WASD / arrows  ·  Pass: Space or left-click  ·  Shoot: K or right-click  ·  Sprint: Shift  ·  Pause: P  ·  Mute: M', CANVAS.width / 2, 652);
  ctx.textAlign = 'left';
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(2,6,23,0.88)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  const outcome = match.scoreHome > match.scoreAway ? 'VICTORY AT SALTWIND PARK' : match.scoreHome < match.scoreAway ? 'DEFEAT AT THE HARBOUR' : 'A DRAW ON THE TIDE';
  ctx.fillStyle = match.scoreHome > match.scoreAway ? '#4ade80' : match.scoreHome < match.scoreAway ? '#f87171' : '#facc15';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(outcome, CANVAS.width / 2, 130);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`${match.homeTeam.name}  ${match.scoreHome} – ${match.scoreAway}  ${match.awayTeam.name}`, CANVAS.width / 2, 200);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText(match.cupName, CANVAS.width / 2, 236);
  // The stats table.
  const rows = [
    ['Shots', match.stats.shotsHome, match.stats.shotsAway],
    ['On target', match.stats.onTargetHome, match.stats.onTargetAway],
    ['Passes', match.stats.passesHome, match.stats.passesAway],
    ['Possession', `${Math.round((match.stats.possessionHome / (match.stats.possessionHome + match.stats.possessionAway || 1)) * 100)}%`, `${Math.round((match.stats.possessionAway / (match.stats.possessionHome + match.stats.possessionAway || 1)) * 100)}%`],
  ];
  ctx.font = '18px sans-serif';
  rows.forEach((row, i) => {
    const y = 300 + i * 40;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(390, y - 24, 500, 32);
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'center';
    ctx.fillText(String(row[0]), CANVAS.width / 2, y);
    ctx.textAlign = 'right';
    ctx.fillText(String(row[1]), 560, y);
    ctx.textAlign = 'left';
    ctx.fillText(String(row[2]), 720, y);
  });
  // The scorers and the cup verdict.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '18px sans-serif';
  const events = match.events.filter((e) => e.text.includes('GOAL')).slice(-4);
  events.forEach((e, i) => ctx.fillText(e.text, CANVAS.width / 2, 480 + i * 26));
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(match.cupMessage || '', CANVAS.width / 2, 600);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '17px sans-serif';
  ctx.fillText('Press ENTER for the next tie — or R to return to the menu', CANVAS.width / 2, 640);
  ctx.textAlign = 'left';
}

function drawPenalties(ctx, match) {
  const p = match.penalties;
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PENALTY SHOOT-OUT', CANVAS.width / 2, 100);
  ctx.font = '22px sans-serif';
  ctx.fillText(`${match.homeTeam.short} ${p.homeMade} – ${p.awayMade} ${match.awayTeam.short}   ·   Round ${p.round} of 5`, CANVAS.width / 2, 140);
  // The goal, the keeper and the taker, drawn from the end of the pitch.
  const gx = CANVAS.width / 2 - 220;
  const gy = 220;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(gx, gy, 440, 10);
  ctx.fillRect(gx, gy, 10, 170);
  ctx.fillRect(gx + 430, gy, 10, 170);
  ctx.strokeStyle = 'rgba(226,232,240,0.5)';
  for (let i = 1; i < 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(gx + i * 55, gy + 10);
    ctx.lineTo(gx + i * 55, gy + 170);
    ctx.stroke();
  }
  // The keeper guesses: he dives toward the aim's side.
  const keeperX = CANVAS.width / 2 + (p.aimX || 0) * 0.55;
  ctx.fillStyle = match.awayTeam.colour;
  ctx.beginPath();
  ctx.arc(keeperX, gy + 130, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('1', keeperX, gy + 134);
  // The taker at the spot.
  ctx.fillStyle = match.homeTeam.colour;
  ctx.beginPath();
  ctx.arc(CANVAS.width / 2, 620, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('9', CANVAS.width / 2, 624);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(CANVAS.width / 2, 560, 8, 0, Math.PI * 2);
  ctx.fill();
  if (p.state === 'aim' && p.turn === 'home') {
    ctx.font = '18px sans-serif';
    ctx.fillText('Move the mouse to aim — click to shoot. The bar is power: too much and it sails over.', CANVAS.width / 2, 480);
    // Power bar.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(CANVAS.width / 2 - 200, 500, 400, 18);
    ctx.fillStyle = p.power > 0.9 ? '#ef4444' : p.power > 0.6 ? '#facc15' : '#4ade80';
    ctx.fillRect(CANVAS.width / 2 - 200, 500, 400 * p.power, 18);
    // Aim marker on the goal line.
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(CANVAS.width / 2 + p.aimX * 2.4, gy + 40, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.state === 'result' && p.result) {
    ctx.font = 'bold 40px sans-serif';
    ctx.fillStyle = p.result === 'SCORED!' ? '#4ade80' : '#f87171';
    ctx.fillText(p.result, CANVAS.width / 2, 480);
  }
  // The kicks so far, as a row of dots.
  p.kicks.forEach((kick, i) => {
    const x = CANVAS.width / 2 - 130 + i * 26;
    ctx.fillStyle = kick.scored ? '#4ade80' : '#f87171';
    ctx.beginPath();
    ctx.arc(x, 660, 9, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.textAlign = 'left';
}

/** Draw the whole frame for the current screen. */
export function render(ctx, screen, match, menu, time) {
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  if (screen === 'menu') {
    drawMenu(ctx, menu, time);
    return;
  }
  if (!match) return;
  if (match.phase === PHASE.PENALTIES) {
    drawPenalties(ctx, match);
    return;
  }
  if (match.phase === PHASE.FULL_TIME) {
    drawFullTime(ctx, match);
    return;
  }
  drawCrowd(ctx, match, time);
  drawPitch(ctx, match, time);
  for (const p of match.players) {
    const team = p.team === 'home' ? match.homeTeam : match.awayTeam;
    drawPlayer(ctx, p, team, p === match.controlled && match.phase === PHASE.PLAY, time);
  }
  drawBall(ctx, match.ball, time);
  drawScoreboard(ctx, match);
  drawStatsStrip(ctx, match);
  if (match.phase === PHASE.KICKOFF || match.phase === PHASE.EXTRA_TIME) {
    banner(ctx, 'KICK-OFF', `${match.homeTeam.name} vs ${match.awayTeam.name} — ${match.cupName}`, '#38bdf8');
  } else if (match.phase === PHASE.GOAL) {
    banner(ctx, match.scoreHome > match.scoreAway || match.scorer?.startsWith('GOAL!') ? 'GOAL!' : 'GOAL', match.scorer || '', match.scorer?.startsWith('GOAL!') ? '#4ade80' : '#f87171');
  } else if (match.phase === PHASE.HALF_TIME) {
    banner(ctx, 'HALF-TIME', `${match.homeTeam.name} ${match.scoreHome} – ${match.scoreAway} ${match.awayTeam.name} — the crowd stretches its legs`, '#facc15');
  }
}

// config.js — every number that shapes SALTWIND ROVERS: the pitch, the clock,
// the two kits, the four formations, the seven cup opponents and the weather.
// Nothing here is read from anywhere else; the game is fully self-contained.

export const PITCH = {
  width: 1050,
  height: 680,
  goalDepth: 34,
  goalMouth: 150,
  centreCircle: 90,
  penaltyBoxW: 150,
  penaltyBoxH: 340,
  sixYardW: 62,
  sixYardH: 200,
  spotDistance: 105,
};

// The canvas the game draws into. The pitch sits inside it with room for the
// stands (crowd) on all four sides and the scoreboard strip on top.
export const CANVAS = { width: 1280, height: 720 };
export const PITCH_ORIGIN = { x: 115, y: 62 };
export const PITCH_SCALE = 1.0;

export const PLAYER = {
  radius: 13,
  walkSpeed: 168,
  sprintSpeed: 238,
  accel: 900,
  turnGrip: 7.5,
  tackleRange: 26,
  tackleCooldown: 1.1,
  passSpeed: 520,
  shotSpeed: 780,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 9,
  tiredBelow: 25,
};

export const BALL = {
  radius: 7,
  // Per-second velocity retention on dry grass; rain makes the ball slide.
  frictionDry: 0.42,
  frictionRain: 0.16,
  maxSpeed: 900,
  trapRadius: 22,
};

export const MATCH = {
  // One real second of play is 0.6 match-minutes, so a full 90 takes 150 s.
  minutesPerSecond: 0.6,
  halfLength: 45,
  fullLength: 90,
  extraTimeLength: 30,
  kickoffCountdown: 2.2,
  goalCelebration: 3.2,
  halfTimeLength: 6,
};

export const TEAMS = {
  home: {
    name: 'Saltwind Rovers',
    short: 'SAL',
    colour: '#0e7490',
    trim: '#f8fafc',
    numbers: 'white',
  },
  away: {
    name: 'Dockers FC',
    short: 'DOC',
    colour: '#b91c1c',
    trim: '#fde68a',
    numbers: 'white',
  },
};

// The seven clubs of the Harbour Cup, in the order the cup meets them.
export const CUP_OPPONENTS = [
  { name: 'Tidepool United', short: 'TID', colour: '#166534', trim: '#fef08a' },
  { name: 'Dockers FC', short: 'DOC', colour: '#b91c1c', trim: '#fde68a' },
  { name: 'Harbour Lights', short: 'HAR', colour: '#7c3aed', trim: '#f8fafc' },
  { name: 'Gullwing City', short: 'GUL', colour: '#ea580c', trim: '#111827' },
  { name: 'North Pier Rovers', short: 'NPR', colour: '#1d4ed8', trim: '#f8fafc' },
  { name: 'Stormbreak Athletic', short: 'STO', colour: '#334155', trim: '#facc15' },
  { name: 'Anchor Town', short: 'ANC', colour: '#9f1239', trim: '#f8fafc' },
];

export const CUP_ROUNDS = [
  'Round 1 — Harbour Derby',
  'Round 2 — Dockside Clash',
  'Quarter-final',
  'Semi-final — First Leg',
  'Semi-final — Second Leg',
  'Harbour Cup Final — First Leg',
  'Harbour Cup Final — Second Leg',
];

// Formation slots as fractions of the pitch (x: 0 = own goal, 1 = enemy goal;
// y: 0 = top touchline, 1 = bottom). Index 0 is always the goalkeeper.
export const FORMATIONS = {
  '4-4-2': {
    label: '4-4-2 — balanced, two strikers',
    slots: [
      [0.04, 0.50],
      [0.20, 0.14], [0.16, 0.38], [0.16, 0.62], [0.20, 0.86],
      [0.42, 0.12], [0.38, 0.38], [0.38, 0.62], [0.42, 0.88],
      [0.68, 0.35], [0.68, 0.65],
    ],
  },
  '4-3-3': {
    label: '4-3-3 — front three, high press',
    slots: [
      [0.04, 0.50],
      [0.20, 0.14], [0.16, 0.38], [0.16, 0.62], [0.20, 0.86],
      [0.40, 0.28], [0.34, 0.50], [0.40, 0.72],
      [0.66, 0.18], [0.72, 0.50], [0.66, 0.82],
    ],
  },
  '3-5-2': {
    label: '3-5-2 — wing-backs, packed midfield',
    slots: [
      [0.04, 0.50],
      [0.18, 0.22], [0.14, 0.50], [0.18, 0.78],
      [0.42, 0.08], [0.36, 0.30], [0.34, 0.50], [0.36, 0.70], [0.42, 0.92],
      [0.68, 0.35], [0.68, 0.65],
    ],
  },
  '5-3-2': {
    label: '5-3-2 — five at the back, counter-attack',
    slots: [
      [0.04, 0.50],
      [0.20, 0.08], [0.17, 0.30], [0.15, 0.50], [0.17, 0.70], [0.20, 0.92],
      [0.42, 0.28], [0.38, 0.50], [0.42, 0.72],
      [0.68, 0.35], [0.68, 0.65],
    ],
  },
};

export const WEATHER = {
  dry: { label: 'Dry — fast grass', ballFriction: BALL.frictionDry, rain: false },
  rain: { label: 'Rain — slippery ball, heavy legs', ballFriction: BALL.frictionRain, rain: true },
};

export const SQUAD_NAMES = [
  'M. Okafor', 'J. Ferreira', 'T. Lindqvist', 'R. Adeyemi', 'K. Tanaka',
  'S. Moreau', 'D. Petrov', 'L. Andersen', 'F. Haddad', 'G. Rossi', 'A. Silva',
];
export const SQUAD_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

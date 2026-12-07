// audio.js — every sound the game makes is synthesised with WebAudio: no audio
// files, no network. A referee's whistle, a boot on the ball, and a crowd that
// murmurs through the match and erupts when the ball crosses the line.

export function createAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let crowdNodes = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function resume() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  /** A looped crowd murmur: filtered noise, quiet, so the match feels lived-in. */
  function startCrowd() {
    if (!ensure() || crowdNodes) return;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.035;
    noise.connect(filter).connect(crowdGain).connect(master);
    noise.start();
    crowdNodes = { noise, filter };
  }

  function stopCrowd() {
    if (!crowdNodes) return;
    try { crowdNodes.noise.stop(); } catch { /* already stopped */ }
    crowdNodes = null;
    crowdGain = null;
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (!ensure()) return;
    const length = Math.ceil(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(master);
    src.start();
  }

  return {
    resume,
    startCrowd,
    stopCrowd,
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() { return muted; },

    /** A short thump when a boot meets the ball; harder for a shot. */
    kick(hard) {
      if (!ensure()) return;
      tone(hard ? 130 : 95, 0.09, 'sine', hard ? 0.5 : 0.3);
      noiseBurst(0.05, hard ? 0.25 : 0.12, 900);
    },

    pass() {
      if (!ensure()) return;
      tone(180, 0.06, 'triangle', 0.18);
    },

    /** The referee's whistle: one blast, two blasts, or the long full-time blast. */
    whistle(blasts) {
      if (!ensure()) return;
      for (let i = 0; i < blasts; i += 1) {
        tone(2350, 0.22, 'square', 0.10, i * 0.30);
        tone(2480, 0.22, 'square', 0.08, i * 0.30);
      }
      if (blasts >= 3) tone(2350, 0.7, 'square', 0.10, blasts * 0.30);
    },

    /** The crowd erupts: a swell of noise plus a rising chant of voices. */
    cheer() {
      if (!ensure()) return;
      noiseBurst(2.4, 0.55, 800);
      noiseBurst(1.6, 0.4, 1400);
      if (crowdGain) crowdGain.gain.setValueAtTime(0.16, ctx.currentTime);
      if (crowdGain) crowdGain.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 3.5);
      tone(392, 0.5, 'sawtooth', 0.05, 0.1);
      tone(523, 0.5, 'sawtooth', 0.05, 0.35);
      tone(659, 0.7, 'sawtooth', 0.06, 0.6);
    },

    /** A disappointed groan from the away end when we score. */
    groan() {
      if (!ensure()) return;
      noiseBurst(1.2, 0.2, 300);
      tone(220, 0.9, 'sawtooth', 0.05);
      tone(196, 0.9, 'sawtooth', 0.05, 0.15);
    },

    /** A short drum-thump when the crowd chants "RO-VERS! RO-VERS!" */
    chantBeat() {
      if (!ensure()) return;
      tone(90, 0.12, 'sine', 0.35);
      tone(90, 0.12, 'sine', 0.35, 0.28);
    },
  };
}

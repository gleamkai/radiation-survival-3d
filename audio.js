// Procedural Web Audio API Sound Effects (works 100% offline)
const SoundFX = (() => {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.14) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playNoise(duration, filterFreq = 1200, gainVal = 0.12) {
    const c = ensureCtx();
    if (!c) return;
    const bufferSize = Math.floor(c.sampleRate * duration);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = c.createBufferSource();
    noise.buffer = buffer;

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = c.createGain();
    const now = c.currentTime;
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    noise.start(now);
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    sword() {
      playNoise(0.11, 1800, 0.14);
      playTone(420, 140, 0.12, 'triangle', 0.11);
    },
    spear() {
      playNoise(0.09, 2600, 0.11);
      playTone(620, 220, 0.13, 'sawtooth', 0.08);
    },
    bow(charged = false) {
      playTone(charged ? 320 : 260, charged ? 720 : 500, 0.14, 'triangle', 0.13);
      playNoise(0.07, 2200, 0.07);
    },
    gun() {
      playNoise(0.16, 950, 0.24);
      playTone(170, 42, 0.15, 'sawtooth', 0.2);
      setTimeout(() => playNoise(0.08, 2400, 0.08), 30);
    },
    rifle() {
      playNoise(0.06, 1750, 0.16);
      playTone(290, 95, 0.06, 'square', 0.11);
    },
    sniper() {
      playNoise(0.22, 1400, 0.26);
      playTone(520, 62, 0.25, 'sawtooth', 0.22);
      setTimeout(() => playTone(180, 48, 0.18, 'triangle', 0.14), 45);
    },
    bazooka() {
      playNoise(0.28, 600, 0.2);
      playTone(210, 75, 0.28, 'sawtooth', 0.14);
    },
    explosion() {
      playNoise(0.45, 340, 0.3);
      playTone(135, 32, 0.45, 'sawtooth', 0.24);
    },
    equipSuit() {
      playNoise(0.12, 1600, 0.09);
      playTone(360, 620, 0.12, 'triangle', 0.12);
      setTimeout(() => playTone(620, 880, 0.14, 'sine', 0.12), 100);
    },
    chop() {
      playNoise(0.08, 700, 0.15);
      playTone(150, 75, 0.08, 'triangle', 0.14);
    },
    craft() {
      playTone(392, 523, 0.1, 'triangle', 0.14);
      setTimeout(() => playTone(523, 659, 0.12, 'triangle', 0.14), 90);
      setTimeout(() => playTone(659, 784, 0.18, 'sine', 0.16), 190);
    },
    bossRoar() {
      playTone(120, 48, 0.65, 'sawtooth', 0.24);
      playNoise(0.55, 420, 0.22);
      setTimeout(() => playTone(95, 38, 0.45, 'square', 0.16), 180);
    },
    bossSlam() {
      playNoise(0.38, 280, 0.28);
      playTone(110, 28, 0.42, 'sawtooth', 0.26);
    },
    flame() {
      playNoise(0.11, 520, 0.13);
      playTone(140, 90, 0.1, 'sawtooth', 0.06);
    },
    laser() {
      playTone(1250, 320, 0.12, 'sine', 0.14);
      playTone(920, 240, 0.11, 'triangle', 0.09);
    },
    thunder() {
      playNoise(0.28, 1900, 0.24);
      playTone(320, 52, 0.3, 'sawtooth', 0.22);
      setTimeout(() => playTone(740, 180, 0.14, 'square', 0.12), 40);
    },
    minigun() {
      playNoise(0.045, 1900, 0.13);
      playTone(240, 85, 0.045, 'square', 0.09);
    },
    hit() {
      playTone(180, 65, 0.09, 'square', 0.12);
    },
    playerHurt() {
      playTone(220, 80, 0.18, 'sawtooth', 0.15);
    },
    dash() {
      playNoise(0.14, 900, 0.1);
      playTone(300, 150, 0.12, 'sine', 0.07);
    },
    eat() {
      playTone(380, 560, 0.08, 'triangle', 0.11);
      setTimeout(() => playTone(460, 680, 0.09, 'triangle', 0.11), 85);
    },
    pickup() {
      playTone(580, 880, 0.1, 'sine', 0.11);
    },
    upgrade() {
      playTone(440, 660, 0.12, 'triangle', 0.14);
      setTimeout(() => playTone(660, 990, 0.18, 'triangle', 0.15), 110);
    },
    geiger() {
      playTone(1600 + Math.random() * 700, 400, 0.02, 'square', 0.045);
    },
    coreDestroy() {
      playNoise(0.5, 450, 0.25);
      playTone(190, 42, 0.55, 'sawtooth', 0.2);
      setTimeout(() => playTone(523, 784, 0.28, 'triangle', 0.14), 220);
    },
    victory() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, i) => {
        setTimeout(() => playTone(n, n * 1.02, 0.26, 'triangle', 0.15), i * 130);
      });
    },
    gameOver() {
      const notes = [340, 290, 230, 160];
      notes.forEach((n, i) => {
        setTimeout(() => playTone(n, n * 0.94, 0.26, 'sawtooth', 0.12), i * 160);
      });
    },
  };
})();

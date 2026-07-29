const Sound = {
  ctx: null,
  enabled: true,
  bgOsc: null,
  bgGain: null,

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
  },

  unlock() {
    this.init();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },

  playTone(freq, duration, type = 'sine', volume = 0.3, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  },

  playCatch() {
    this.unlock();
    this.playTone(523, 0.08, 'sine', 0.25);
    this.playTone(784, 0.12, 'sine', 0.2, 0.06);
    this.playTone(1047, 0.15, 'triangle', 0.15, 0.12);
  },

  playBomb() {
    this.unlock();
    this.playTone(120, 0.35, 'sawtooth', 0.35);
    this.playTone(60, 0.5, 'square', 0.25, 0.05);
    this.playNoise(0.4, 0.3);
  },

  playCombo(level) {
    this.unlock();
    const base = 600 + Math.min(level, 10) * 40;
    for (let i = 0; i < 4; i++) {
      this.playTone(base + i * 100, 0.1, 'sine', 0.2, i * 0.07);
    }
  },

  playGameOver() {
    this.unlock();
    this.playTone(440, 0.2, 'sine', 0.25);
    this.playTone(349, 0.25, 'sine', 0.22, 0.18);
    this.playTone(262, 0.4, 'sine', 0.2, 0.38);
  },

  playClick() {
    this.unlock();
    this.playTone(800, 0.05, 'sine', 0.15);
  },

  playGameStart() {
    this.unlock();
    this.playTone(330, 0.12, 'sine', 0.2);
    this.playTone(440, 0.12, 'sine', 0.2, 0.1);
    this.playTone(554, 0.2, 'sine', 0.25, 0.2);
  },

  playNoise(duration, volume = 0.2) {
    if (!this.enabled || !this.ctx) return;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    source.connect(gain);
    gain.connect(this.ctx.destination);
    source.start();
  },

  startBgMusic() {
    if (!this.enabled || !this.ctx) return;
    this.stopBgMusic();
    this.unlock();

    this.bgGain = this.ctx.createGain();
    this.bgGain.gain.setValueAtTime(0.04, this.ctx.currentTime);
    this.bgGain.connect(this.ctx.destination);

    const notes = [261.63, 329.63, 392.0, 329.63];
    let noteIndex = 0;

    const playNext = () => {
      if (!this.bgGain) return;
      const osc = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[noteIndex % notes.length], this.ctx.currentTime);
      noteGain.gain.setValueAtTime(0.5, this.ctx.currentTime);
      noteGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.2);
      osc.connect(noteGain);
      noteGain.connect(this.bgGain);
      osc.start();
      osc.stop(this.ctx.currentTime + 1.3);
      noteIndex++;
      this.bgTimer = setTimeout(playNext, 1400);
    };
    playNext();
  },

  stopBgMusic() {
    if (this.bgTimer) {
      clearTimeout(this.bgTimer);
      this.bgTimer = null;
    }
    if (this.bgGain) {
      this.bgGain.disconnect();
      this.bgGain = null;
    }
  },
};

window.Sound = Sound;

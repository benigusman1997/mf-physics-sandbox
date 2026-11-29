// CRUMBLEWORKS — sound effects. One job: tiny WebAudio thuds, cracks,
// booms and jingles, synthesized in code. No audio files, no network.
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,

    ensure() {
      if (audio.ctx) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audio.ctx = new AC();
      } catch {
        audio.ctx = null;
      }
    },

    tone(freq, dur, type, gain) {
      if (!audio.ctx || audio.muted) return;
      try {
        const osc = audio.ctx.createOscillator();
        const g = audio.ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(gain || 0.12, audio.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
        osc.connect(g);
        g.connect(audio.ctx.destination);
        osc.start();
        osc.stop(audio.ctx.currentTime + dur);
      } catch {
        // Audio is decoration; a failure never breaks the game.
      }
    },

    noise(dur, gain) {
      if (!audio.ctx || audio.muted) return;
      try {
        const len = Math.floor(audio.ctx.sampleRate * dur);
        const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = audio.ctx.createBufferSource();
        const g = audio.ctx.createGain();
        g.gain.value = gain || 0.2;
        src.buffer = buffer;
        src.connect(g);
        g.connect(audio.ctx.destination);
        src.start();
      } catch {
        // See above.
      }
    },

    thud(strength) {
      audio.tone(90, 0.12, 'sine', 0.1 + strength * 0.12);
    },
    crack() {
      audio.noise(0.08, 0.22);
      audio.tone(320, 0.06, 'square', 0.06);
    },
    boom() {
      audio.noise(0.5, 0.4);
      audio.tone(55, 0.5, 'sine', 0.3);
    },
    pop() {
      audio.tone(520, 0.08, 'triangle', 0.1);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => audio.tone(f, 0.22, 'triangle', 0.12), i * 110);
      });
    },
    click() {
      audio.tone(880, 0.04, 'square', 0.04);
    },
  };
  return audio;
}

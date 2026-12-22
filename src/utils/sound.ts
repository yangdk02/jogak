export type SoundEffect =
  | 'click'
  | 'cardSelect'
  | 'cardPlay'
  | 'pass'
  | 'clear'
  | 'bomb'
  | 'revolution'
  | 'diceRoll'
  | 'diceLock'
  | 'yutThrow'
  | 'score'
  | 'yacht'
  | 'win'
  | 'lose'
  | 'chat'
  | 'join'
  | 'myTurn';

class RetroSoundEngine {
  private ctx: AudioContext | null = null;
  private matchResultAudio = new Map<'win' | 'lose', AudioBuffer>();
  private enabled = true;
  private volume = 0.55;

  configure(enabled: boolean, volumePercent: number) {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volumePercent / 100));
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || this.volume <= 0.01) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainScale = 0.09,
    delay = 0,
    slideTo?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    const peak = this.volume * gainScale;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  private woodTap(delay: number, pitch: number, strength: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    const at = ctx.currentTime + delay;
    const duration = 0.055;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    noise.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = pitch * 3.2;
    filter.Q.value = 0.85;
    gain.gain.setValueAtTime(this.volume * strength, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(at);
    this.tone(pitch, duration, 'triangle', strength * 0.62, delay, pitch * 0.68);
  }

  playMatchResult(result: 'win' | 'lose') {
    const ctx = this.getContext();
    if (!ctx) return;

    const cached = this.matchResultAudio.get(result);
    const clip = cached ? Promise.resolve(cached) :
      fetch(`/audio/match-${result}.mp3`)
        .then((response) => {
          if (!response.ok) throw new Error('Could not load match audio');
          return response.arrayBuffer();
        })
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => {
          this.matchResultAudio.set(result, buffer);
          return buffer;
        });

    void clip.then((buffer) => {
      if (!this.enabled || this.volume <= 0.01 || ctx.state !== 'running') return;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = this.volume;
      source.connect(gain).connect(ctx.destination);
      source.start();
    }).catch(() => this.play(result));
  }

  play(fx: SoundEffect) {
    switch (fx) {
      case 'click':
        this.tone(660, 0.045, 'square', 0.05, 0, 760);
        break;
      case 'cardSelect':
        this.tone(520, 0.05, 'triangle', 0.1, 0, 680);
        break;
      case 'cardPlay':
        this.tone(330, 0.06, 'triangle', 0.12, 0, 490);
        this.tone(587, 0.07, 'square', 0.05, 0.03);
        break;
      case 'pass':
        this.tone(340, 0.08, 'triangle', 0.08, 0, 240);
        break;
      case 'clear':
        this.tone(523, 0.06, 'square', 0.05, 0);
        this.tone(659, 0.06, 'square', 0.05, 0.05);
        this.tone(784, 0.1, 'square', 0.05, 0.1);
        break;
      case 'bomb':
        this.tone(180, 0.18, 'sawtooth', 0.12, 0, 45);
        this.tone(130, 0.22, 'square', 0.1, 0.04, 38);
        this.tone(520, 0.09, 'square', 0.06, 0.12, 880);
        break;
      case 'revolution':
        this.tone(392, 0.08, 'square', 0.07, 0);
        this.tone(523, 0.08, 'square', 0.07, 0.07);
        this.tone(659, 0.08, 'square', 0.07, 0.14);
        this.tone(1046, 0.22, 'square', 0.07, 0.21);
        break;
      case 'diceRoll': {
        const taps = [
          { t: 0.0, f: 300, g: 0.035 },
          { t: 0.14, f: 420, g: 0.03 },
          { t: 0.27, f: 340, g: 0.065 },
          { t: 0.36, f: 500, g: 0.04 },
          { t: 0.48, f: 390, g: 0.05 },
          { t: 0.59, f: 460, g: 0.03 },
        ];
        taps.forEach((tap) => {
          this.tone(tap.f, 0.04, 'triangle', tap.g * 1.4, tap.t, tap.f * 0.72);
        });
        break;
      }
      case 'diceLock':
        this.tone(740, 0.05, 'triangle', 0.1, 0, 880);
        break;
      case 'yutThrow':
        this.woodTap(0, 570, 0.12);
        this.woodTap(0.068, 745, 0.09);
        this.woodTap(0.48, 380, 0.28);
        this.woodTap(0.505, 515, 0.23);
        this.woodTap(0.535, 430, 0.24);
        this.woodTap(0.564, 600, 0.22);
        this.woodTap(0.603, 490, 0.08);
        break;
      case 'score':
        this.tone(587, 0.07, 'square', 0.05, 0);
        this.tone(880, 0.12, 'square', 0.05, 0.06);
        break;
      case 'yacht':
        [523, 659, 784, 1046, 1318].forEach((n, i) => {
          this.tone(n, 0.12, 'square', 0.065, i * 0.075);
        });
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((n, i) => {
          this.tone(n, 0.14, 'square', 0.06, i * 0.09);
        });
        break;
      case 'lose':
        [392, 349, 311, 261].forEach((n, i) => {
          this.tone(n, 0.15, 'triangle', 0.1, i * 0.1);
        });
        break;
      case 'chat':
        this.tone(820, 0.045, 'triangle', 0.07, 0, 980);
        break;
      case 'join':
        this.tone(440, 0.06, 'triangle', 0.08, 0);
        this.tone(660, 0.09, 'triangle', 0.08, 0.055);
        break;
      case 'myTurn':
        this.tone(740, 0.09, 'triangle', 0.1, 0.04);
        this.tone(1109, 0.19, 'sine', 0.14, 0.11);
        this.tone(2218, 0.065, 'sine', 0.025, 0.11);
        break;
    }
  }
}

export const sound = new RetroSoundEngine();

/**
 * Sintetizador de áudio ambiente suave (Web Audio API) para a visualização da Rede Neural 3D.
 * - Zero arquivos externos pesados (não falha em build ou offline)
 * - Volume máximo seguro (teto 0.45) com fade-in e fade-out suaves
 * - Respeita bloqueio de autoplay do navegador e pausa automaticamente ao sair da tela
 */

const MAX_SAFE_GAIN = 0.35;

export class NeuralAmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private lfoOsc: OscillatorNode | null = null;
  private isPlaying = false;
  private isMuted = false;
  private volume = 0.45; // 0..1 mapeado para 0..MAX_SAFE_GAIN

  public static isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(
      window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    );
  }

  private ensureContext(): AudioContext | null {
    if (!NeuralAmbientAudioEngine.isSupported()) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  private computeTargetGain(): number {
    if (this.isMuted || !this.isPlaying) return 0.0001;
    const clamped = Math.max(0, Math.min(1, this.volume));
    return Math.max(0.0001, clamped * MAX_SAFE_GAIN);
  }

  private buildGraph(ctx: AudioContext): void {
    if (this.oscillators.length > 0) return;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(520, ctx.currentTime);
    lowpass.Q.setValueAtTime(0.8, ctx.currentTime);

    lowpass.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Acorde ambiente calmo (C3, G3, D4) — sensação espaçosa e relaxante
    const freqs: Array<{ hz: number; type: OscillatorType; weight: number }> = [
      { hz: 130.81, type: 'sine', weight: 0.45 },
      { hz: 196.0, type: 'sine', weight: 0.32 },
      { hz: 293.66, type: 'triangle', weight: 0.16 },
    ];

    const createdOscs: OscillatorNode[] = [];
    for (const item of freqs) {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = item.type;
      osc.frequency.setValueAtTime(item.hz, ctx.currentTime);
      oscGain.gain.setValueAtTime(item.weight, ctx.currentTime);
      osc.connect(oscGain);
      oscGain.connect(lowpass);
      osc.start();
      createdOscs.push(osc);
    }

    // LFO muito lento (~0.12 Hz, ciclo de ~8s) para respiração suave do filtro
    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.12, ctx.currentTime);
    lfoDepth.gain.setValueAtTime(140, ctx.currentTime);
    lfo.connect(lfoDepth);
    lfoDepth.connect(lowpass.frequency);
    lfo.start();

    this.masterGain = masterGain;
    this.oscillators = createdOscs;
    this.lfoOsc = lfo;
  }

  public async start(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;

    try {
      this.buildGraph(ctx);
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state !== 'running') {
        return false;
      }

      this.isPlaying = true;
      if (this.masterGain) {
        const now = ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.linearRampToValueAtTime(this.computeTargetGain(), now + 0.8);
      }
      return true;
    } catch {
      return false;
    }
  }

  public pause(): void {
    this.isPlaying = false;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.35);
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(this.computeTargetGain(), now + 0.25);
    }
  }

  public setVolume(normalizedVolume: number): void {
    this.volume = Math.max(0, Math.min(1, normalizedVolume));
    if (this.volume > 0 && this.isMuted) {
      this.isMuted = false;
    }
    if (this.ctx && this.masterGain && this.isPlaying) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(this.computeTargetGain(), now + 0.15);
    }
  }

  public dispose(): void {
    this.isPlaying = false;
    for (const osc of this.oscillators) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignora
      }
    }
    this.oscillators = [];
    if (this.lfoOsc) {
      try {
        this.lfoOsc.stop();
        this.lfoOsc.disconnect();
      } catch {
        // Ignora
      }
      this.lfoOsc = null;
    }
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // Ignora
      }
      this.ctx = null;
    }
    this.masterGain = null;
  }
}

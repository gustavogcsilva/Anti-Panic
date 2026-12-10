/**
 * Sintetizador de canto de pássaros suave e relaxante (Web Audio API) para a Rede Neural 3D.
 * - Zero arquivos externos pesados (funciona offline e sem falhas de build)
 * - Modulação orgânica de frequência (pitch glide + vibrato sutil), envelope suave sem cliques
 *   e pausas naturais aleatórias entre chamados (1.8s a 4.4s)
 * - Volume máximo seguro (teto 0.22) e respeito ao bloqueio de autoplay do navegador
 */

const MAX_SAFE_GAIN = 0.22;

export class NeuralAmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private chirpTimerId: number | null = null;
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

  private ensureMasterChain(ctx: AudioContext): void {
    if (this.masterGain && this.filterNode) return;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, ctx.currentTime);
    filter.Q.setValueAtTime(0.7, ctx.currentTime);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);

    filter.connect(master);
    master.connect(ctx.destination);

    this.filterNode = filter;
    this.masterGain = master;
  }

  private clearChirpTimer(): void {
    if (this.chirpTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.chirpTimerId);
      this.chirpTimerId = null;
    }
  }

  /**
   * Emite uma frase curta de canto de pássaro com 1 a 3 notas orgânicas,
   * modulação suave de frequência e envelope exponencial sem estridência.
   */
  private triggerBirdPhrase(): void {
    if (!this.isPlaying || this.isMuted || !this.ctx || !this.filterNode) return;
    if (this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const baseTime = ctx.currentTime + 0.04;
    const noteCount = 1 + Math.floor(Math.random() * 3); // 1 a 3 notas por chamado
    const baseFreq = 1150 + Math.random() * 650; // Faixa suave e calorosa (1150–1800 Hz)

    let cursor = baseTime;
    for (let i = 0; i < noteCount; i += 1) {
      const duration = 0.09 + Math.random() * 0.11; // 90ms a 200ms
      const startFreq = baseFreq * (1 + (Math.random() - 0.35) * 0.18);
      const endFreq = startFreq * (Math.random() > 0.4 ? 1.18 : 0.86);

      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const vibrato = ctx.createOscillator();
      const vibratoDepth = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, cursor);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(600, Math.min(2300, endFreq)),
        cursor + duration
      );

      // Vibrato orgânico sutil
      vibrato.type = 'sine';
      vibrato.frequency.setValueAtTime(24 + Math.random() * 14, cursor);
      vibratoDepth.gain.setValueAtTime(28 + Math.random() * 20, cursor);
      vibrato.connect(vibratoDepth);
      vibratoDepth.connect(osc.frequency);

      // Envelope suave (sem cliques nem picos estridentes)
      noteGain.gain.setValueAtTime(0.0001, cursor);
      noteGain.gain.exponentialRampToValueAtTime(0.32, cursor + duration * 0.3);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, cursor + duration);

      osc.connect(noteGain);
      noteGain.connect(this.filterNode);

      osc.start(cursor);
      vibrato.start(cursor);
      osc.stop(cursor + duration + 0.02);
      vibrato.stop(cursor + duration + 0.02);

      cursor += duration + 0.06 + Math.random() * 0.09;
    }
  }

  private scheduleNextBirdPhrase(): void {
    this.clearChirpTimer();
    if (!this.isPlaying || this.isMuted || typeof window === 'undefined') return;

    const pauseMs = 1800 + Math.floor(Math.random() * 2600); // Pausas naturais de 1.8s a 4.4s
    this.chirpTimerId = window.setTimeout(() => {
      this.triggerBirdPhrase();
      this.scheduleNextBirdPhrase();
    }, pauseMs);
  }

  public async start(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;

    try {
      this.ensureMasterChain(ctx);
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
        this.masterGain.gain.linearRampToValueAtTime(this.computeTargetGain(), now + 0.6);
      }

      if (!this.isMuted) {
        this.triggerBirdPhrase();
        this.scheduleNextBirdPhrase();
      }
      return true;
    } catch {
      return false;
    }
  }

  public pause(): void {
    this.isPlaying = false;
    this.clearChirpTimer();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.3);
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.clearChirpTimer();
    } else if (this.isPlaying) {
      this.triggerBirdPhrase();
      this.scheduleNextBirdPhrase();
    }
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
      if (this.isPlaying) {
        this.scheduleNextBirdPhrase();
      }
    }
    if (this.ctx && this.masterGain && this.isPlaying) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(this.computeTargetGain(), now + 0.15);
    }
  }

  public getState(): { isPlaying: boolean; isMuted: boolean; volume: number } {
    return {
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      volume: this.volume,
    };
  }

  public dispose(): void {
    this.isPlaying = false;
    this.clearChirpTimer();
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // Ignora
      }
      this.ctx = null;
    }
    this.masterGain = null;
    this.filterNode = null;
  }
}

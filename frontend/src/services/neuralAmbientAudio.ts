/**
 * Sintetizador de ambientes sonoros calmos (Web Audio API) para a Rede Neural 3D.
 * 100% leve, offline-ready, sem som de pássaros e com opção de Mudo salva em localStorage.
 */

export type AmbientSoundPreset = 'mute' | 'soft_pad' | 'light_rain' | 'calm_breeze';

export interface AmbientSoundPresetOption {
  id: AmbientSoundPreset;
  label: string;
  shortLabel: string;
}

export const AMBIENT_SOUND_PRESETS: AmbientSoundPresetOption[] = [
  { id: 'mute', label: 'Mudo (Silencioso)', shortLabel: 'Mudo' },
  { id: 'soft_pad', label: 'Frequência Suave / Pad Calmo', shortLabel: 'Pad Calmo' },
  { id: 'light_rain', label: 'Chuva Leve / Ruído Rosa Suave', shortLabel: 'Chuva Leve' },
  { id: 'calm_breeze', label: 'Brisa / Respiração Guiada', shortLabel: 'Brisa Guiada' },
];

const AMBIENT_PRESET_STORAGE_KEY = 'respira_neural_ambient_preset';

export function getSavedAmbientPreset(): AmbientSoundPreset {
  if (typeof window === 'undefined') return 'mute';
  try {
    const raw = window.localStorage.getItem(AMBIENT_PRESET_STORAGE_KEY);
    if (
      raw === 'mute' ||
      raw === 'soft_pad' ||
      raw === 'light_rain' ||
      raw === 'calm_breeze'
    ) {
      return raw;
    }
    return 'mute';
  } catch {
    return 'mute';
  }
}

export function saveAmbientPreset(preset: AmbientSoundPreset): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AMBIENT_PRESET_STORAGE_KEY, preset);
  } catch {
    // Ignora cota de localStorage
  }
}

export class NeuralAmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeStoppables: Array<{ stop: () => void }> = [];
  private isPlaying = false;
  private isMuted = true;
  private preset: AmbientSoundPreset = 'mute';
  private volume = 0.35;

  public static isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    return Boolean(w.AudioContext || w.webkitAudioContext);
  }

  private ensureContext(): AudioContext | null {
    if (!NeuralAmbientAudioEngine.isSupported()) return null;
    if (this.ctx) return this.ctx;
    const w = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const AudioCtx = w.AudioContext || w.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(this.ctx.destination);
    return this.ctx;
  }

  private stopActiveSources(): void {
    for (const s of this.activeStoppables) {
      try {
        s.stop();
      } catch {
        // Já parado
      }
    }
    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // Já desconectado
      }
    }
    this.activeStoppables = [];
    this.activeNodes = [];
  }

  private buildPresetGraph(ctx: AudioContext, master: GainNode, preset: AmbientSoundPreset): void {
    this.stopActiveSources();
    if (preset === 'mute') return;

    if (preset === 'soft_pad') {
      // Frequência suave / Pad calmo (duas senoides harmônicas graves/médias muito leves)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const subGain = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.value = 174; // tom suave grave
      osc2.type = 'sine';
      osc2.frequency.value = 261.63; // quinta harmônica suave
      subGain.gain.value = 0.12;
      osc1.connect(subGain);
      osc2.connect(subGain);
      subGain.connect(master);
      osc1.start();
      osc2.start();
      this.activeStoppables.push(osc1, osc2);
      this.activeNodes.push(osc1, osc2, subGain);
      return;
    }

    // Buffer de ruído rosa filtrado para Chuva Leve ou Brisa Guiada
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.06;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = preset === 'light_rain' ? 750 : 420;

    const subGain = ctx.createGain();
    subGain.gain.value = preset === 'light_rain' ? 0.25 : 0.22;

    noise.connect(filter);
    filter.connect(subGain);
    subGain.connect(master);

    if (preset === 'calm_breeze') {
      // LFO lento (~0.12 Hz = ~8s por ciclo de respiração)
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.12;
      lfoGain.gain.value = 0.1;
      lfo.connect(lfoGain);
      lfoGain.connect(subGain.gain);
      lfo.start();
      this.activeStoppables.push(lfo);
      this.activeNodes.push(lfo, lfoGain);
    }

    noise.start();
    this.activeStoppables.push(noise);
    this.activeNodes.push(noise, filter, subGain);
  }

  public async setPreset(preset: AmbientSoundPreset): Promise<boolean> {
    this.preset = preset;
    saveAmbientPreset(preset);

    if (preset === 'mute') {
      this.setMuted(true);
      this.pause();
      return false;
    }

    this.isMuted = false;
    return this.start();
  }

  public async start(): Promise<boolean> {
    if (this.preset === 'mute' || this.isMuted) {
      this.isPlaying = false;
      return false;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }

    this.buildPresetGraph(ctx, this.masterGain, this.preset);
    this.masterGain.gain.setTargetAtTime(this.volume, ctx.currentTime, 0.25);
    this.isPlaying = true;
    return true;
  }

  public pause(): void {
    this.isPlaying = false;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    }
    this.stopActiveSources();
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.isPlaying = false;
      this.stopActiveSources();
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.15
      );
    }
  }

  public setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.ctx && this.masterGain && !this.isMuted && this.isPlaying) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.15);
    }
  }

  public getState(): {
    isPlaying: boolean;
    isMuted: boolean;
    volume: number;
    preset: AmbientSoundPreset;
  } {
    return {
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      volume: this.volume,
      preset: this.preset,
    };
  }

  public dispose(): void {
    this.pause();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

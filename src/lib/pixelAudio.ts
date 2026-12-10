// Lightweight 8-bit chiptune cartoon sound synthesizer (Web Audio API)

export type PixelSfxKind =
  | 'tap'
  | 'like'
  | 'superlike'
  | 'skip'
  | 'match'
  | 'reveal'
  | 'coin'
  | 'tick'
  | 'gift'
  | 'pop'
  | 'levelup';

const STORAGE_KEY = 'mogvibe_pixel_sfx';

let audioCtx: AudioContext | null = null;

export function isPixelSfxEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return saved !== 'off';
}

export function setPixelSfxEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined' || !isPixelSfxEnabled()) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'square',
  gainPeak = 0.045
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  const t0 = ctx.currentTime + startOffset;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.01);
}

export function playPixelSfx(kind: PixelSfxKind): void {
  const ctx = getContext();
  if (!ctx) return;

  try {
    switch (kind) {
      case 'tap':
        playTone(ctx, 520, 0, 0.055, 'triangle', 0.035);
        break;
      case 'tick':
        playTone(ctx, 740, 0, 0.035, 'square', 0.025);
        break;
      case 'skip':
        playTone(ctx, 360, 0, 0.07, 'triangle', 0.04);
        playTone(ctx, 240, 0.055, 0.09, 'triangle', 0.035);
        break;
      case 'like':
        playTone(ctx, 523.25, 0, 0.07, 'square', 0.035);
        playTone(ctx, 659.25, 0.06, 0.08, 'square', 0.035);
        playTone(ctx, 783.99, 0.12, 0.11, 'triangle', 0.04);
        break;
      case 'superlike':
        playTone(ctx, 587.33, 0, 0.06, 'square', 0.035);
        playTone(ctx, 783.99, 0.055, 0.07, 'square', 0.035);
        playTone(ctx, 987.77, 0.11, 0.08, 'square', 0.035);
        playTone(ctx, 1174.66, 0.17, 0.14, 'triangle', 0.045);
        break;
      case 'match':
        playTone(ctx, 523.25, 0, 0.08, 'square', 0.04);
        playTone(ctx, 659.25, 0.08, 0.08, 'square', 0.04);
        playTone(ctx, 783.99, 0.16, 0.08, 'square', 0.04);
        playTone(ctx, 1046.5, 0.25, 0.22, 'triangle', 0.05);
        break;
      case 'reveal':
        playTone(ctx, 440, 0, 0.07, 'triangle', 0.04);
        playTone(ctx, 659.25, 0.07, 0.08, 'triangle', 0.04);
        playTone(ctx, 880, 0.14, 0.16, 'square', 0.035);
        break;
      case 'coin':
      case 'gift':
        playTone(ctx, 987.77, 0, 0.065, 'square', 0.035);
        playTone(ctx, 1318.51, 0.065, 0.15, 'square', 0.038);
        break;
      case 'pop':
        playTone(ctx, 640, 0, 0.045, 'triangle', 0.035);
        playTone(ctx, 860, 0.04, 0.06, 'triangle', 0.03);
        break;
      case 'levelup':
        playTone(ctx, 523.25, 0, 0.07, 'square', 0.038);
        playTone(ctx, 659.25, 0.065, 0.07, 'square', 0.038);
        playTone(ctx, 783.99, 0.13, 0.07, 'square', 0.038);
        playTone(ctx, 1046.5, 0.195, 0.09, 'square', 0.04);
        playTone(ctx, 1318.51, 0.28, 0.2, 'triangle', 0.048);
        break;
    }
  } catch {
    // Ignore audio context edge errors
  }
}

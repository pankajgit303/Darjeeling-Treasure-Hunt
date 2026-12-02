import confetti from 'canvas-confetti';
import { Howler } from 'howler';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      audioCtx = new Ctor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playToneSequence(notes: number[], duration = 0.14, muted = false): void {
  if (muted) return;
  Howler.mute(muted);
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + idx * 0.11);
    gain.gain.setValueAtTime(0.001, now + idx * 0.11);
    gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.11 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.11);
    osc.stop(now + idx * 0.11 + duration + 0.02);
  });
}

export function playTrainWhistle(muted = false): void {
  if (muted) return;
  playToneSequence([523.25, 659.25], 0.28, muted);
}

export function playTreasureFanfare(muted = false): void {
  playToneSequence([523.25, 659.25, 783.99, 1046.5], 0.24, muted);
  try {
    confetti({
      particleCount: 85,
      spread: 70,
      origin: { y: 0.58 },
      colors: ['#FFB800', '#10B981', '#F5F1E8', '#8B5CF6'],
    });
  } catch {
    // Ignore confetti failures in headless DOM without canvas context
  }
}

export function playClickChime(muted = false): void {
  playToneSequence([740], 0.08, muted);
}

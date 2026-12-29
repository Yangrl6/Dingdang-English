/**
 * Plays crisp Web Audio API feedback chimes (chime-only, no spoken Chinese voice prompt).
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playToneSequence(notes: { freq: number; start: number; dur: number; gain: number }[]): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(n.freq, now + n.start);
    g.gain.setValueAtTime(0.0001, now + n.start);
    g.gain.linearRampToValueAtTime(n.gain, now + n.start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.02);
  }
}

export function playSuccessFeedback(): void {
  // Bright cheerful ascending chime (C5 -> E5 -> G5 -> C6)
  playToneSequence([
    { freq: 523.25, start: 0, dur: 0.16, gain: 0.12 },
    { freq: 659.25, start: 0.08, dur: 0.18, gain: 0.12 },
    { freq: 783.99, start: 0.16, dur: 0.2, gain: 0.13 },
    { freq: 1046.5, start: 0.24, dur: 0.34, gain: 0.14 },
  ]);
}

export function playRetryFeedback(): void {
  // Gentle, encouraging warm descending tone (E4 -> C4)
  playToneSequence([
    { freq: 329.63, start: 0, dur: 0.2, gain: 0.11 },
    { freq: 261.63, start: 0.14, dur: 0.3, gain: 0.1 },
  ]);
}

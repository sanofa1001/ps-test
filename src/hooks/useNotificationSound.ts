import { useCallback } from "react";

export type NotificationSoundType = "success" | "error" | "warning";

let audioCtx: AudioContext | null = null;

function getCtx() {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  }
  return audioCtx;
}

function beep(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType,
  gain: number
) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.value = gain;
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + duration);
}

/** Plays a short notification tone (works without hook). */
export function playNotificationSound(type: NotificationSoundType) {
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();

  if (type === "success") {
    // Success: Clear bright tones with maximum volume
    beep(ctx, 523.25, 0.15, "sine", 1.0);  // C5 - max volume (1.0)
    beep(ctx, 659.25, 0.13, "sine", 1.0); // E5 - max volume (1.0)
  } else if (type === "error") {
    // Error: Distinct low tones with maximum presence
    beep(ctx, 180, 0.25, "square", 1.0);   // Low tone - max volume (1.0)
    beep(ctx, 140, 0.23, "square", 1.0);   // Lower tone - max volume (1.0)
  } else {
    // Warning: High alert tones with maximum intensity
    beep(ctx, 880, 0.12, "triangle", 1.0); // High tone - max volume (1.0)
    beep(ctx, 660, 0.12, "triangle", 1.0); // Mid-high tone - max volume (1.0)
  }
}

export function useNotificationSound() {
  return useCallback((type: NotificationSoundType) => {
    playNotificationSound(type);
  }, []);
}

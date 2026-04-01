import { useEffect, useRef, useState } from "react";

export interface UseSessionTimerOptions {
  isActive: boolean;
  isLimited: boolean;
  limitMinutes?: number;
  startOffsetMinutes?: number;
  onSessionEnd?: () => void;
}

export interface SessionTimerState {
  displayTime: string;
  elapsedSeconds: number;
  remainingSeconds: number | null;
  isExpired: boolean;
}

export function useSessionTimer({
  isActive,
  isLimited,
  limitMinutes = 0,
  startOffsetMinutes = 0,
  onSessionEnd,
}: UseSessionTimerOptions): SessionTimerState {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const startTimeRef = useRef<number | null>(null);
  const hasNotifiedRef = useRef(false);

  useEffect(() => {
    if (!isActive) {
      startTimeRef.current = null;
      hasNotifiedRef.current = false;
      setElapsedSeconds(0);
      return;
    }

    if (startTimeRef.current === null) {
      startTimeRef.current = Date.now();
      hasNotifiedRef.current = false;
    }

    const timer = setInterval(() => {
      if (startTimeRef.current === null) return;

      const now = Date.now();
      const diffMs = now - startTimeRef.current;
      const diffSeconds = Math.floor(diffMs / 1000);

      setElapsedSeconds(diffSeconds);

      // Check for limit expiration
      if (isLimited && limitMinutes > 0) {
        const totalLimitSeconds = limitMinutes * 60;
        if (diffSeconds >= totalLimitSeconds && !hasNotifiedRef.current) {
          hasNotifiedRef.current = true;
          onSessionEnd?.();
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isActive, isLimited, limitMinutes, onSessionEnd]);

  const offsetSeconds = startOffsetMinutes * 60;
  const totalElapsedSeconds = offsetSeconds + elapsedSeconds;

  const displaySeconds = isLimited
    ? Math.max(0, limitMinutes * 60 - elapsedSeconds)
    : totalElapsedSeconds;

  const hours = Math.floor(displaySeconds / 3600);
  const minutes = Math.floor((displaySeconds % 3600) / 60);
  const seconds = displaySeconds % 60;

  const displayTime = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  return {
    displayTime,
    elapsedSeconds: totalElapsedSeconds,
    remainingSeconds: isLimited ? Math.max(0, limitMinutes * 60 - elapsedSeconds) : null,
    isExpired: isLimited && elapsedSeconds >= limitMinutes * 60,
  };
}

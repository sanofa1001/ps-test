import { useEffect, useState, useRef } from 'react';

import { IPC } from '../../common/constants';
import { sessionsApi } from '../services/api';
import { notify } from '../lib/notify';

function formatTime(totalSec: number) {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const endingDevices = new Set<number>();

export function useDeviceTimer(playStationId: number, isBusy: boolean) {
  const [label, setLabel] = useState('0:00:00');
  const [isPaused, setIsPaused] = useState(false);
  const [isCountdown, setIsCountdown] = useState(false);
  const [sessionLoaded, setSessionLoaded] = useState(false);

  const sessionRef = useRef<{ StartTime: string; EndTime: string | null } | null>(null);

  useEffect(() => {
    if (!isBusy) {
      setLabel('0:00:00');
      setIsPaused(false);
      setIsCountdown(false);
      setSessionLoaded(false);
      sessionRef.current = null;
      return;
    }

    let isCancelled = false;

    // Fetch the active session once when device becomes busy
    const loadSession = async () => {
      try {
        const session = await sessionsApi.getActive(playStationId);
        if (!isCancelled && session) {
          sessionRef.current = {
            StartTime: session.StartTime,
            EndTime: session.EndTime,
          };
          setIsCountdown(session.EndTime != null);
          setSessionLoaded(true);
        }
      } catch (err) {
        console.error('Failed to load session for device timer', err);
      }
    };

    void loadSession();

    return () => {
      isCancelled = true;
    };
  }, [playStationId, isBusy]);

  useEffect(() => {
    if (!isBusy || !sessionLoaded || !sessionRef.current) return;

    let ended = false; // Flag to prevent multiple fires within same instance

    const tick = async () => {
      const session = sessionRef.current;
      if (!session) return;

      if (session.EndTime) {
        // Countdown Mode (Limited / Retroactive)
        const endTimeMs = new Date(session.EndTime).getTime();
        const diffSec = Math.floor((endTimeMs - Date.now()) / 1000);
        const remainingSec = Math.max(0, diffSec);

        setLabel(formatTime(remainingSec));

        if (remainingSec === 0 && !ended) {
          ended = true;
          // Trigger Auto End - only once globally per device
          if (!endingDevices.has(playStationId)) {
            endingDevices.add(playStationId);
            try {
              console.log(`[AutoEnd] Triggering end for device ${playStationId}`);
              await window.ipcRenderer.invoke(IPC.End, { PlayStationID: playStationId });
              console.log(`[AutoEnd] Successfully ended session for device ${playStationId}`);
              // Show notification and play sound
              notify.success('✅ انتهت الجلسة - الوقت انقضى');
              // Clear the session ref to stop the timer
              sessionRef.current = null;
              setSessionLoaded(false);
            } catch (err) {
              console.error('[AutoEnd] Auto end failed', err);
              notify.error('خطأ في إنهاء الجلسة');
            } finally {
              // Wait a bit before allowing another end call, just in case UI hasn't caught up
              setTimeout(() => endingDevices.delete(playStationId), 5000);
            }
          }
        }
      } else {
        // Count Up Mode (Open)
        const startTimeMs = new Date(session.StartTime).getTime();
        const elapsedSec = Math.max(0, Math.floor((Date.now() - startTimeMs) / 1000));
        setLabel(formatTime(elapsedSec));
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);

    return () => {
      window.clearInterval(id);
    };
  }, [playStationId, isBusy, sessionLoaded]);

  return { label, isPaused, isCountdown };
}

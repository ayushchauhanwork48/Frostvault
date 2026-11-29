import { useEffect, useRef } from 'react';

interface UseInactivityLockOptions {
  enabled: boolean;
  timeoutMinutes: number;
  onLock: () => void;
}

export function useInactivityLock({
  enabled,
  timeoutMinutes,
  onLock,
}: UseInactivityLockOptions): void {
  const lastActivityRef = useRef<number>(Date.now());
  const onLockRef = useRef(onLock);

  useEffect(() => {
    onLockRef.current = onLock;
  }, [onLock]);

  useEffect(() => {
    if (!enabled || timeoutMinutes <= 0) {
      return;
    }

    const timeoutMs = timeoutMinutes * 60 * 1000;
    lastActivityRef.current = Date.now();

    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const checkInactivity = () => {
      if (Date.now() - lastActivityRef.current >= timeoutMs) {
        onLockRef.current();
      }
    };

    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'keydown',
      'touchstart',
      'scroll',
    ];

    for (const evt of events) {
      window.addEventListener(evt, markActivity, { passive: true });
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkInactivity();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const intervalId = window.setInterval(checkInactivity, 10_000);

    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, markActivity);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [enabled, timeoutMinutes]);
}

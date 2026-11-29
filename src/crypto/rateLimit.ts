import type { UnlockRateLimitState } from '../types/note';

const MAX_LOCKOUT_SECONDS = 900;

export function getCooldownSeconds(failedAttempts: number): number {
  if (failedAttempts < 3) return 0;
  if (failedAttempts === 3) return 5;
  if (failedAttempts === 4) return 15;
  if (failedAttempts === 5) return 30;
  if (failedAttempts === 6) return 60;
  return Math.min(MAX_LOCKOUT_SECONDS, 60 * Math.pow(2, failedAttempts - 6));
}

export function recordFailedAttempt(
  state: UnlockRateLimitState,
  now = Date.now(),
): UnlockRateLimitState {
  const failedAttempts = state.failedAttempts + 1;
  const cooldownSec = getCooldownSeconds(failedAttempts);
  return {
    failedAttempts,
    lockedUntil: cooldownSec > 0 ? now + cooldownSec * 1000 : 0,
  };
}

export function resetRateLimit(): UnlockRateLimitState {
  return {
    failedAttempts: 0,
    lockedUntil: 0,
  };
}

export function getRemainingLockoutMs(
  state: UnlockRateLimitState,
  now = Date.now(),
): number {
  if (!state.lockedUntil || state.lockedUntil <= now) {
    return 0;
  }
  return state.lockedUntil - now;
}

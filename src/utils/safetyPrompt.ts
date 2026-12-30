import type { PendingExternalAction } from '../components/SitePopupAdModal';

const SAFETY_TIPS_SEEN_KEY = '8420_safety_tips_seen_v1';

export interface SafetyPromptRequest {
  pendingLink?: PendingExternalAction | null;
  onContinue: () => void;
}

type PendingSafetyListener = (req: SafetyPromptRequest) => void;

const listeners = new Set<PendingSafetyListener>();
let memorySeenFallback = false;

export function hasSeenContactSafetyTips(): boolean {
  if (memorySeenFallback) return true;
  try {
    return window.localStorage.getItem(SAFETY_TIPS_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markContactSafetyTipsSeen(): void {
  memorySeenFallback = true;
  try {
    window.localStorage.setItem(SAFETY_TIPS_SEEN_KEY, '1');
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function subscribeSafetyTipsPrompt(listener: PendingSafetyListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Triggers the one-time visual safety tips popup on the very first contact action
 * (for buyers contacting sellers/businesses and sellers contacting buyers alike).
 * Once dismissed via "Got it — Continue", future contact clicks run immediately.
 */
export function runWithOneTimeSafetyCheck(
  onContinue: () => void,
  pendingLink?: PendingExternalAction | null
): void {
  if (hasSeenContactSafetyTips() || listeners.size === 0) {
    onContinue();
    return;
  }
  const [firstListener] = Array.from(listeners);
  if (firstListener) {
    firstListener({ onContinue, pendingLink: pendingLink || null });
  } else {
    onContinue();
  }
}

/**
 * Session helpers for coordinating the one-time Brand Portal opening animation
 * so it triggers only immediately after a user logs into the Brand Portal.
 */
const BRAND_PENDING_INTRO_KEY = "verve_brand_pending_intro";

let introConsumedInCurrentLoad = false;

export function markBrandLoginIntroPending(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(BRAND_PENDING_INTRO_KEY, "1");
    window.localStorage.setItem(BRAND_PENDING_INTRO_KEY, "1");
  } catch {
    // Ignore storage quota or privacy-mode failures
  }
}

export function clearBrandLoginIntroPending(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(BRAND_PENDING_INTRO_KEY);
    window.localStorage.removeItem(BRAND_PENDING_INTRO_KEY);
  } catch {
    // Ignore storage failures
  }
}

/**
 * Consumes and returns true once when entering the Brand Portal right after login.
 * Subsequent page switches, reloads, or direct visits to /brand/dashboard return false.
 */
export function consumeBrandLoginIntro(): boolean {
  if (typeof window === "undefined") return false;
  if (introConsumedInCurrentLoad) {
    return true;
  }

  try {
    const hasPending =
      window.sessionStorage.getItem(BRAND_PENDING_INTRO_KEY) === "1" ||
      window.localStorage.getItem(BRAND_PENDING_INTRO_KEY) === "1";

    if (!hasPending) {
      return false;
    }

    introConsumedInCurrentLoad = true;
    clearBrandLoginIntroPending();
    return true;
  } catch {
    return false;
  }
}

export function resetInMemoryBrandIntroGuard(): void {
  introConsumedInCurrentLoad = false;
}

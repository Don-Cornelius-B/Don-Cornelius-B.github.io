const KEY = 'portfolio-city-hint-seen';

/** The first-visit hint is shown once. localStorage can throw, so every access is guarded. */
export function hintSeen(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function markHintSeen(): void {
  try {
    window.localStorage.setItem(KEY, '1');
  } catch {
    /* ignore: the hint may show again next visit */
  }
}

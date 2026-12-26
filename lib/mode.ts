export type Mode = 'explorer' | 'recruiter';

export const MODE_KEY = 'portfolio-mode';
export const MODE_ROUTE: Record<Mode, string> = { explorer: '/city/', recruiter: '/resume/' };

export function parseMode(value: unknown): Mode | null {
  return value === 'explorer' || value === 'recruiter' ? value : null;
}

/** localStorage can throw (private mode, blocked cookies), so every access is guarded. */
export function readMode(): Mode | null {
  try {
    return parseMode(window.localStorage.getItem(MODE_KEY));
  } catch {
    return null;
  }
}

export function saveMode(mode: Mode): void {
  try {
    window.localStorage.setItem(MODE_KEY, mode);
  } catch {
    /* ignore: the choice just isn't remembered */
  }
}

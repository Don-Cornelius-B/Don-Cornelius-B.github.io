/** Marker used for every piece of content Don still has to supply. Visible on purpose. */
export const TODO_PREFIX = 'TODO(Don)';

export const todo = (what: string): string => `${TODO_PREFIX}: ${what}`;

export const isTodo = (s: string): boolean => s.includes(TODO_PREFIX);

/** Walks any value and returns the path + text of every string that contains a TODO(Don) marker. */
export function collectTodos(value: unknown, path = ''): { path: string; text: string }[] {
  if (typeof value === 'string') return isTodo(value) ? [{ path, text: value }] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => collectTodos(v, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => collectTodos(v, path ? `${path}.${k}` : k));
  }
  return [];
}

/** Counts records that still carry `confirmed: false` (carried over from v1, awaiting Don's OK). */
export function collectUnconfirmed(value: unknown, path = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => collectUnconfirmed(v, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const own = obj.confirmed === false ? [path || '(root)'] : [];
    return [...own, ...Object.entries(obj).flatMap(([k, v]) => collectUnconfirmed(v, path ? `${path}.${k}` : k))];
  }
  return [];
}

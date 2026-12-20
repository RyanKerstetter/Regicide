/** Storage helpers that never throw (private browsing, disabled storage, quota...). */

export function readJson<T>(store: 'local' | 'session', key: string): T | null {
  try {
    const s = store === 'local' ? localStorage : sessionStorage;
    const raw = s.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeJson(store: 'local' | 'session', key: string, value: unknown) {
  try {
    const s = store === 'local' ? localStorage : sessionStorage;
    s.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export function removeKey(store: 'local' | 'session', key: string) {
  try {
    const s = store === 'local' ? localStorage : sessionStorage;
    s.removeItem(key);
  } catch {
    /* ignore */
  }
}

export const KEYS = {
  settings: 'overthrow.settings',
  name: 'overthrow.name',
  host: 'overthrow.hostSession',
  client: 'overthrow.clientSession',
} as const;

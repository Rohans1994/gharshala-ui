/**
 * Access-token storage, one slot per portal role.
 *
 * - `parent` tokens persist in localStorage so families stay signed in across reloads.
 * - `tutor`, `activity_provider` and `admin` tokens are held in memory only (as before the
 *   backend split): closing/reloading the tab signs those portals out.
 *
 * Tokens are opaque to the UI: they are JWTs issued and verified by gharshala-backend.
 */
export type AuthRole = 'parent' | 'tutor' | 'activity_provider' | 'admin';

const PERSISTED_ROLES: ReadonlySet<AuthRole> = new Set(['parent']);
const storageKey = (role: AuthRole) => `gharshala.auth.${role}`;

const memoryTokens = new Map<AuthRole, string>();

export const AUTH_EXPIRED_EVENT = 'gharshala:auth-expired';

export const tokenStore = {
  get(role: AuthRole): string | null {
    const inMemory = memoryTokens.get(role);
    if (inMemory) return inMemory;
    if (PERSISTED_ROLES.has(role)) {
      try {
        const stored = localStorage.getItem(storageKey(role));
        if (stored) memoryTokens.set(role, stored);
        return stored;
      } catch {
        return null;
      }
    }
    return null;
  },

  set(role: AuthRole, token: string): void {
    memoryTokens.set(role, token);
    if (PERSISTED_ROLES.has(role)) {
      try {
        localStorage.setItem(storageKey(role), token);
      } catch {
        // storage unavailable (private mode / quota) – keep the in-memory copy
      }
    }
  },

  clear(role: AuthRole): void {
    memoryTokens.delete(role);
    try {
      localStorage.removeItem(storageKey(role));
    } catch {
      // ignore
    }
  },

  has(role: AuthRole): boolean {
    return Boolean(this.get(role));
  },
};

/** Fired by the API client when the backend rejects a role's token (expired / revoked). */
export function notifyAuthExpired(role: AuthRole): void {
  tokenStore.clear(role);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT, { detail: { role } }));
  }
}

export function onAuthExpired(handler: (role: AuthRole) => void): () => void {
  const listener = (event: Event) => handler((event as CustomEvent<{ role: AuthRole }>).detail.role);
  window.addEventListener(AUTH_EXPIRED_EVENT, listener);
  return () => window.removeEventListener(AUTH_EXPIRED_EVENT, listener);
}

/**
 * Client-side auth session: the JWT returned by POST /api/v1/auth/login
 * (or /register) is kept in localStorage and attached to API calls by
 * lib/api.ts. The user object mirrors GET /api/v1/auth/me.
 */
export type AuthUser = {
  id: string;
  name: string;
  email: string;
  /** ISO timestamp of account creation — the real "Member Since" date. */
  created_at: string;
};

const TOKEN_KEY = "medvision-token-v1";
const USER_KEY = "medvision-user-v1";

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function setSession(token: string, user: AuthUser) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    /* storage unavailable — session simply will not persist */
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
}

export function isLoggedIn(): boolean {
  return getToken() !== null;
}

/** Where protected pages send signed-out visitors. */
export function loginRedirect(notice?: string): string {
  return notice ? `/login?notice=${encodeURIComponent(notice)}` : "/login";
}

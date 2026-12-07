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

/** Fired on window whenever the stored session changes (sign-in, sign-out,
 *  profile edit) so mounted components — the Header account chip above
 *  all — can refresh without a page reload. */
export const SESSION_EVENT = "medvision:session";

function notifySessionChanged() {
  try {
    window.dispatchEvent(new Event(SESSION_EVENT));
  } catch {
    /* non-browser context — nothing to notify */
  }
}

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
  notifySessionChanged();
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
  notifySessionChanged();
}

/** Replace the stored user after a profile edit (e.g. a name change) and
 *  let the UI refresh itself from the new value. */
export function updateStoredUser(user: AuthUser) {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    /* ignore */
  }
  notifySessionChanged();
}

export function isLoggedIn(): boolean {
  return getToken() !== null;
}

/** Where protected pages send signed-out visitors. */
export function loginRedirect(): string {
  return "/login";
}

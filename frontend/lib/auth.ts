export type AuthUser = {
  id: string;
  name: string;
  email: string;
  created_at: string;
};

const TOKEN_KEY = "medvision-token-v1";
const USER_KEY = "medvision-user-v1";

export const SESSION_EVENT = "medvision:session";

function notifySessionChanged() {
  try {
    window.dispatchEvent(new Event(SESSION_EVENT));
  } catch {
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
  }
  notifySessionChanged();
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
  }
  notifySessionChanged();
}

export function updateStoredUser(user: AuthUser) {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
  }
  notifySessionChanged();
}

export function isLoggedIn(): boolean {
  return getToken() !== null;
}

export function loginRedirect(): string {
  return "/login";
}

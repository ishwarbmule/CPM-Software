"use client";

export type ApiError = { error: { code: string; message: string } };

export class ApiCallError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

/**
 * Bearer token fallback. In embedded preview contexts the browser may refuse
 * to store cookies entirely (cross-site iframe), so the signed session token
 * is also kept in localStorage and sent as an Authorization header.
 *
 * Tokens are keyed per commercial edition (demo / one-time / saas / saas-super)
 * so parallel sign-ins never overwrite each other. The legacy demo key is kept
 * for existing sessions.
 */
export type ClientEdition = "demo" | "one-time" | "saas" | "saas-super";

function tokenKey(edition: ClientEdition): string {
  switch (edition) {
    case "one-time":
      return "decpm_token_one-time";
    case "saas":
      return "decpm_token_saas";
    case "saas-super":
      return "decpm_token_saas_super";
    default:
      return "decpm_session_token"; // legacy demo key
  }
}

/** Which edition's storage this browser context should use, from the URL path. */
export function clientEdition(): ClientEdition {
  if (typeof window === "undefined") return "demo";
  const p = window.location.pathname;
  if (p.startsWith("/real/saas/super")) return "saas-super";
  if (p.startsWith("/real/saas")) return "saas";
  if (p.startsWith("/real/one-time")) return "one-time";
  return "demo";
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(tokenKey(clientEdition()));
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    window.localStorage.setItem(tokenKey(clientEdition()), token);
  } catch {
    /* storage unavailable - cookie flow still applies */
  }
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(tokenKey(clientEdition()));
  } catch {
    /* ignore */
  }
}

export async function api<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const extra = (init?.headers ?? {}) as Record<string, string>;
  const res = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : null),
      ...extra,
      ...(token ? { Authorization: `Bearer ${token}` } : null),
    },
  });
  const data = (await res.json().catch(() => null)) as T | ApiError | null;
  if (!res.ok) {
    if (res.status === 401) clearStoredToken();
    const e = data as ApiError | null;
    throw new ApiCallError(e?.error?.code ?? "ERROR", e?.error?.message ?? "Request failed. Try again.");
  }
  return data as T;
}

export const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function money(v: number | null | undefined): string {
  if (v == null) return "-";
  return inr.format(v);
}

export function compactMoney(v: number | null | undefined): string {
  if (v == null) return "-";
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 10000000) return `${sign}\u20B9${(abs / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `${sign}\u20B9${(abs / 100000).toFixed(2)} L`;
  if (abs >= 1000) return `${sign}\u20B9${(abs / 1000).toFixed(1)} K`;
  return `${sign}\u20B9${abs.toFixed(0)}`;
}

export function fmtDate(d: string | Date | null | undefined): string {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function fmtDateTime(d: string | Date | null | undefined): string {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function hoursElapsed(from: string | Date | null | undefined, pausedMinutes = 0): string {
  if (!from) return "0h 00m";
  const ms = Date.now() - new Date(from).getTime() - pausedMinutes * 60000;
  const mins = Math.max(0, Math.floor(ms / 60000));
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m`;
}

export async function uploadFile(file: File): Promise<{ url: string; sizeBytes: number; mimeType: string }> {
  const form = new FormData();
  form.append("file", file);
  return api("/api/uploads", { method: "POST", body: form });
}

export type Session = {
  authenticated: boolean;
  /** Commercial edition this session belongs to (demo | one-time | saas). */
  edition?: string;
  /** Why authentication failed (saas edition: EXPIRED, SUSPENDED, REVOKED...). */
  reason?: string;
  user?: { id: string; name: string; role: string; username: string };
  firm?: { id: string; name: string; taxType: "GST" | "NON_GST" };
  assignedProjectIds?: string[];
  unreadNotifications?: number;
};

export const ROLE_LABELS: Record<string, string> = {
  CEO: "CEO (Admin)",
  MANAGER: "Project Manager",
  SITE_ENGINEER: "Site Engineer",
  SUPERVISOR: "Supervisor",
  MACHINE_OPERATOR: "Machine Operator",
  FINANCE: "Finance / Accounts",
  AUDITOR: "Auditor (Read-only)",
  ANALYST: "CPM Analyst",
};

import { randomBytes } from "crypto";
import type { Request, Response } from "express";
import { loadStore, saveStore } from "./store.ts";
import { verifyPassword } from "./auth.ts";

const SESSION_EXPIRY = Number.MAX_SAFE_INTEGER;
const COOKIE_MAX_AGE_SECONDS = 2_147_483_647;
const COOKIE = "stride_admin_session";

export async function verifyAdminCredentials(identifier: string, password: string) {
  const account = loadStore().adminAccount;
  const normalizedIdentifier = identifier.trim();
  return Boolean(
    account &&
      (normalizedIdentifier === account.username ||
        (account.email &&
          normalizedIdentifier.toLowerCase() === account.email.toLowerCase())) &&
      (await verifyPassword(password, account.passwordHash)),
  );
}

export function createAdminSession() {
  const store = loadStore();
  const token = randomBytes(32).toString("hex");
  store.adminSessions = store.adminSessions.filter(
    (session) => session.expiresAt > Date.now(),
  ).slice(-19);
  store.adminSessions.push({
    token,
    userId: store.adminAccount?.username ?? "admin",
    expiresAt: SESSION_EXPIRY,
  });
  saveStore(store);
  return token;
}

export function getAdminSession(req: Request) {
  const token = getAdminSessionToken(req);
  if (!token) return false;
  const store = loadStore();
  store.adminSessions = store.adminSessions.filter(
    (session) => session.expiresAt > Date.now(),
  );
  return store.adminSessions.some((session) => session.token === token);
}

export function getAdminSessionToken(req: Request) {
  return parseCookies(req.headers.cookie)[COOKIE];
}

export function destroyAdminSession(req: Request) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (!token) return;
  const store = loadStore();
  store.adminSessions = store.adminSessions.filter(
    (session) => session.token !== token,
  );
  saveStore(store);
}

export function setAdminSessionCookie(res: Response, token: string) {
  const parts = [
    `${COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${COOKIE_MAX_AGE_SECONDS}`,
  ];
  if (process.env.NODE_ENV === "production") parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

export function clearAdminSessionCookie(res: Response) {
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
  );
}

function parseCookies(header?: string) {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    try {
      cookies[key] = decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      cookies[key] = part.slice(index + 1).trim();
    }
  }
  return cookies;
}

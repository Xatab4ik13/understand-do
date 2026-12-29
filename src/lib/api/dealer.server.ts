import { randomUUID } from "node:crypto";
import { setResponseHeader, useSession as getServerSession } from "@tanstack/react-start/server";
import { dealerIdentity } from "../dealerIdentity";
import { readState, type AdminState } from "./adminStore.server";
import { hashPassword, verifyPassword } from "./adminSecurity.server";

type DealerSession = { dealer?: boolean; dealerId?: string };

function sessionConfig() {
  const password = process.env["SESSION_SECRET"];
  if (!password) throw new Error("SESSION_SECRET is not set");
  return {
    password,
    name: "brand-alum-session",
    maxAge: 60 * 60 * 24 * 30,
    cookie: {
      httpOnly: true,
      secure: process.env["NODE_ENV"] === "production",
      sameSite: "lax" as const,
      path: "/",
    },
  };
}

export async function currentDealer(state: AdminState) {
  setResponseHeader("Cache-Control", "private, no-store");
  const session = await getServerSession<DealerSession>(sessionConfig());
  const dealer = state.dealers.find((d) => d.id === session.data.dealerId && d.enabled);
  return dealer ? dealerIdentity(dealer) : null;
}

// Every check rereads the stored account, so disabling a dealer revokes access immediately.
export async function dealerMode() {
  setResponseHeader("Cache-Control", "private, no-store");
  const session = await getServerSession<DealerSession>(sessionConfig());
  if (session.data.dealerId) {
    const state = await readState();
    const dealer = state.dealers.find((d) => d.id === session.data.dealerId && d.enabled);
    return {
      dealer: Boolean(dealer),
      name: dealer?.name ?? null,
      email: dealer ? dealerIdentity(dealer).email : null,
    };
  }
  return { dealer: session.data.dealer === true, name: null, email: null };
}

export async function loginDealer(login: string, password: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  const session = await getServerSession<DealerSession>(sessionConfig());
  const normalized = login.trim().toLowerCase();
  if (!normalized) {
    // Legacy shared password stays valid until it is removed from the server .env.
    const expected = process.env["DEALER_PASSWORD"];
    if (!expected || password !== expected) return { ok: false as const };
    await session.clear();
    await session.update({ dealer: true });
    return { ok: true as const };
  }
  const state = await readState();
  const dealer = state.dealers.find((d) => d.login === normalized && d.enabled);
  const hash = dealer?.passwordHash ?? (await hashPassword(randomUUID()));
  if (!(await verifyPassword(password, hash)) || !dealer) return { ok: false as const };
  await session.clear();
  await session.update({ dealerId: dealer.id });
  return { ok: true as const };
}

export async function logoutDealer() {
  const session = await getServerSession<DealerSession>(sessionConfig());
  await session.clear();
  return { ok: true as const };
}

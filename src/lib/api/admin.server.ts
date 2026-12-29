import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DEFAULT_PROFILES_CONTENT, type ProfilesContent } from "../profilesContent";
import { DEFAULT_TECHNICAL, type TechnicalContent } from "../technicalContent";
import {
  getRequestHeader,
  setResponseHeader,
  useSession as getServerSession,
} from "@tanstack/react-start/server";
import { directory, readState, updateState, type AdminState } from "./adminStore.server";
import { canManageAccounts, hashPassword, verifyPassword } from "./adminSecurity.server";
import { activeGlasses, validatePricing, type PricingConfig } from "../configurator/pricingConfig";
import { calculate, type Selections } from "../configurator/calculate";
import { PARTITION_TYPES } from "../configurator/types";
import { type PocketSettings } from "../configurator/pocket";
import { dealerIdentity } from "../dealerIdentity";
import { PARTITION_MODELS } from "../configurator/models";

function sessionConfig() {
  const password = process.env["SESSION_SECRET"];
  if (!password || password.length < 32)
    throw new Error("Настройте SESSION_SECRET на сервере (не менее 32 символов)");
  return {
    password,
    name: "brandalum-admin",
    maxAge: 60 * 60 * 8,
    cookie: {
      httpOnly: true,
      secure: process.env["NODE_ENV"] === "production",
      sameSite: "lax" as const,
      path: "/",
    },
  };
}
function privateResponse() {
  setResponseHeader("Cache-Control", "private, no-store");
}
export function requireSameOrigin() {
  const origin = getRequestHeader("origin");
  const host = getRequestHeader("host");
  if (!origin || !host || new URL(origin).host !== host)
    throw new Error("Недопустимый источник запроса");
}
async function currentUser(state: AdminState) {
  privateResponse();
  if ((process.env["SESSION_SECRET"]?.length ?? 0) < 32) return null;
  const session = await getServerSession<{ userId?: string }>(sessionConfig());
  const user = state.users.find((u) => u.id === session.data.userId && u.enabled);
  const role = user ? state.roles[user.id] : undefined;
  return user && role ? { id: user.id, login: user.login, name: user.name, role } : null;
}
export async function requireAdmin(state: AdminState, accounts = false) {
  const user = await currentUser(state);
  if (!user || (accounts && !canManageAccounts(user.role)))
    throw new Error("Нет доступа. Войдите в административную панель.");
  return user;
}
export async function adminView() {
  const state = await readState();
  const user = await currentUser(state);
  const configured =
    state.users.length > 0 ||
    Boolean(process.env["ADMIN_LOGIN"] && (process.env["ADMIN_PASSWORD"]?.length ?? 0) >= 12);
  if (!user)
    return {
      user: null,
      configured,
      pricing: null,
      pocket: null,
      pocketRevision: 0,
      revision: 0,
      updatedAt: null,
      accounts: [],
      dealers: [],
    };
  return {
    user,
    configured,
    pricing: state.pricing,
    pocket: state.pocket,
    pocketRevision: state.pocketRevision,
    revision: state.revision,
    updatedAt: state.updatedAt,
    accounts: canManageAccounts(user.role)
      ? state.users.map((u) => ({
          id: u.id,
          login: u.login,
          name: u.name,
          enabled: u.enabled,
          role: state.roles[u.id] ?? "editor",
        }))
      : [],
    dealers: canManageAccounts(user.role)
      ? state.dealers.map((d) => ({ ...dealerIdentity(d), enabled: d.enabled }))
      : [],
  };
}
export async function loginAdmin(login: string, password: string) {
  requireSameOrigin();
  privateResponse();
  sessionConfig();
  const normalize = login.trim().toLowerCase();
  let state = await readState();
  if (!state.users.length) {
    const initialLogin = process.env["ADMIN_LOGIN"]?.trim().toLowerCase();
    const initialPassword = process.env["ADMIN_PASSWORD"];
    if (!initialLogin || !initialPassword || initialPassword.length < 12)
      return { ok: false, error: "Настройте первый вход на VPS" };
    const hash = await hashPassword(initialPassword);
    if (normalize !== initialLogin || !(await verifyPassword(password, hash)))
      return { ok: false, error: "Неверный логин или пароль" };
    await updateState((draft) => {
      if (draft.users.length) return;
      const id = randomUUID();
      draft.users.push({
        id,
        login: initialLogin,
        name: process.env["ADMIN_NAME"] || "Администратор",
        passwordHash: hash,
        enabled: true,
      });
      draft.roles[id] = "owner";
    });
    state = await readState();
  }
  const user = state.users.find((u) => u.login === normalize && u.enabled);
  const hash = user?.passwordHash ?? (await hashPassword(randomUUID()));
  if (!(await verifyPassword(password, hash)) || !user || !state.roles[user.id])
    return { ok: false, error: "Неверный логин или пароль" };
  const session = await getServerSession<{ userId?: string }>(sessionConfig());
  await session.clear();
  await session.update({ userId: user.id });
  return { ok: true, error: null };
}
export async function logoutAdmin() {
  requireSameOrigin();
  privateResponse();
  const session = await getServerSession(sessionConfig());
  await session.clear();
  return { ok: true };
}
export function checkAllCalculations(pricing: PricingConfig) {
  for (const type of PARTITION_TYPES)
    for (const glass of activeGlasses(pricing))
      for (const model of PARTITION_MODELS)
        for (const height of [1500, 2700]) {
          const s: Selections = {
            openingHeight: height,
            openingWidth: type.sashCount * (height === 1500 ? 800 : 1200),
            glassId: glass.id,
            modelId: model.id,
            profileId: "",
            setIds: type.sashes.map((sash) => sash.allowedSets[0]),
            openings: type.sashes.map((sash) => sash.allowedOpenings[0]),
            handleCount: type.maxHandleCount,
            handlePositions: [],
          };
          const result = calculate(type, s, pricing);
          if (result.errors.some((e) => e.includes("формулы")))
            throw new Error(`Формула не рассчитывает ${type.name}, ${model.code}, ${glass.name}`);
        }
}
export async function savePocket(settings: PocketSettings, revision: number) {
  requireSameOrigin();
  return updateState(async (state) => {
    await requireAdmin(state);
    if (revision !== state.pocketRevision)
      return {
        ok: false as const,
        error: "Другой администратор уже изменил настройки пенала. Обновите страницу.",
      };
    state.pocket = settings;
    state.pocketRevision++;
    state.updatedAt = new Date().toISOString();
    return { ok: true as const };
  });
}
export async function savePricing(pricing: PricingConfig, revision: number) {
  requireSameOrigin();
  return updateState(async (state) => {
    await requireAdmin(state);
    const checked = validatePricing(pricing);
    checkAllCalculations(checked);
    if (revision !== state.revision)
      throw new Error(
        "Другой администратор уже изменил цены. Обновите страницу перед сохранением.",
      );
    state.pricing = checked;
    state.revision++;
    state.updatedAt = new Date().toISOString();
    return { revision: state.revision, updatedAt: state.updatedAt };
  });
}
export async function addAdmin(input: {
  login: string;
  name: string;
  password: string;
  role: "editor" | "owner";
}) {
  requireSameOrigin();
  return updateState(async (state) => {
    await requireAdmin(state, true);
    if (state.users.length >= 50) throw new Error("Достигнут лимит в 50 администраторов");
    const login = input.login.trim().toLowerCase();
    if (state.users.some((u) => u.login === login)) throw new Error("Этот логин уже используется");
    const id = randomUUID();
    state.users.push({
      id,
      login,
      name: input.name.trim(),
      passwordHash: await hashPassword(input.password),
      enabled: true,
    });
    state.roles[id] = input.role;
    return { ok: true };
  });
}
export async function setAdminEnabled(id: string, enabled: boolean) {
  requireSameOrigin();
  return updateState(async (state) => {
    const self = await requireAdmin(state, true);
    if (id === self.id) throw new Error("Нельзя отключить свою учётную запись");
    const user = state.users.find((u) => u.id === id);
    if (!user) throw new Error("Администратор не найден");
    user.enabled = enabled;
    return { ok: true };
  });
}
export async function publicPricing() {
  setResponseHeader("Cache-Control", "no-store");
  const state = await readState();
  return {
    pricing: state.pricing,
    revision: state.revision,
    pocket: state.pocket,
    pocketRevision: state.pocketRevision,
  };
}
export async function addDealer(input: {
  email?: string;
  login: string;
  name: string;
  password: string;
}) {
  requireSameOrigin();
  return updateState(async (state) => {
    await requireAdmin(state, true);
    if (state.dealers.length >= 500) throw new Error("Достигнут лимит в 500 дилеров");
    const login = input.login.trim().toLowerCase();
    if (state.dealers.some((d) => d.login === login))
      throw new Error("Этот логин уже используется");
    state.dealers.push({
      ...(input.email ? { email: input.email } : {}),
      id: randomUUID(),
      login,
      name: input.name.trim(),
      passwordHash: await hashPassword(input.password),
      enabled: true,
    });
    return { ok: true };
  });
}
export async function updateDealer(input: {
  email?: string;
  id: string;
  enabled?: boolean;
  password?: string;
}) {
  requireSameOrigin();
  return updateState(async (state) => {
    await requireAdmin(state, true);
    const dealer = state.dealers.find((d) => d.id === input.id);
    if (!dealer) throw new Error("Дилер не найден");
    if (input.enabled !== undefined) dealer.enabled = input.enabled;
    if (input.email !== undefined) {
      if (input.email) dealer.email = input.email;
      else delete dealer.email;
    }
    if (input.password) dealer.passwordHash = await hashPassword(input.password);
    return { ok: true };
  });
}
export async function removeDealer(id: string) {
  requireSameOrigin();
  return updateState(async (state) => {
    await requireAdmin(state, true);
    state.dealers = state.dealers.filter((d) => d.id !== id);
    return { ok: true };
  });
}
export async function technicalContent() {
  setResponseHeader("Cache-Control", "no-store");
  const state = await readState();
  return { content: state.technical ?? DEFAULT_TECHNICAL, revision: state.technicalRevision };
}
export async function saveTechnical(content: TechnicalContent, revision: number) {
  requireSameOrigin();
  return updateState(async (state) => {
    await requireAdmin(state);
    if (revision !== state.technicalRevision)
      throw new Error("Раздел уже изменил другой администратор. Обновите страницу.");
    const ids = new Set(content.sections.map((s) => s.id));
    if (ids.size !== content.sections.length) throw new Error("Повторяется адрес раздела");
    state.technical = content;
    state.technicalRevision++;
    return { revision: state.technicalRevision };
  });
}
const IMAGE_TYPES: Record<string, { ext: string; check: (b: Buffer) => boolean }> = {
  "image/jpeg": { ext: "jpg", check: (b) => b[0] === 0xff && b[1] === 0xd8 },
  "image/png": { ext: "png", check: (b) => b.subarray(0, 4).toString("hex") === "89504e47" },
  "image/webp": {
    ext: "webp",
    check: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP",
  },
};
export async function uploadImage(file: File, folder: "technical" | "profiles" | "company") {
  requireSameOrigin();
  const state = await readState();
  await requireAdmin(state);
  const kind = IMAGE_TYPES[file.type];
  if (!kind) throw new Error("Загрузите JPG, PNG или WEBP");
  if (file.size > 8 * 1024 * 1024) throw new Error("Файл больше 8 МБ");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!kind.check(bytes)) throw new Error("Файл не похож на изображение");
  const name = `${randomUUID()}.${kind.ext}`;
  const dir = join(directory(), "media", folder);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  await writeFile(join(dir, name), bytes, { mode: 0o600 });
  return { src: `/media/${folder}/${name}` };
}
export async function profilesContent() {
  setResponseHeader("Cache-Control", "no-store");
  const state = await readState();
  return {
    content: state.profilesContent ?? DEFAULT_PROFILES_CONTENT,
    revision: state.profilesRevision,
  };
}
export async function saveProfiles(content: ProfilesContent, revision: number) {
  requireSameOrigin();
  return updateState(async (state) => {
    await requireAdmin(state);
    if (revision !== state.profilesRevision)
      throw new Error("Раздел уже изменил другой администратор. Обновите страницу.");
    if (new Set(content.profiles.map((p) => p.slug)).size !== content.profiles.length)
      throw new Error("Повторяется адрес профиля");
    state.profilesContent = content;
    state.profilesRevision++;
    return { revision: state.profilesRevision };
  });
}

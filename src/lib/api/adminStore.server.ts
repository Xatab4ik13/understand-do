import { DEFAULT_POCKET, pocketSettingsSchema } from "../configurator/pocket";
import { companyContentSchema } from "../companyContent";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { DEFAULT_PRICING, storedPricingSchema } from "../configurator/pricingConfig";
import { technicalContentSchema } from "../technicalContent";
import { profilesContentSchema } from "../profilesContent";

const stateSchema = z.object({
  users: z
    .array(
      z.object({
        id: z.string(),
        login: z.string(),
        name: z.string(),
        passwordHash: z.string(),
        enabled: z.boolean(),
      }),
    )
    .max(50),
  dealers: z
    .array(
      z.object({
        email: z.string().email().max(254).optional(),
        id: z.string(),
        login: z.string(),
        name: z.string(),
        passwordHash: z.string(),
        enabled: z.boolean(),
      }),
    )
    .max(500)
    .default([]),
  roles: z.record(z.enum(["owner", "editor"])),
  pricing: storedPricingSchema,
  pocket: pocketSettingsSchema.default(DEFAULT_POCKET),
  pocketRevision: z.number().int().nonnegative().default(0),
  company: companyContentSchema.optional(),
  companyRevision: z.number().int().nonnegative().default(0),
  technical: technicalContentSchema.optional(),
  technicalRevision: z.number().int().nonnegative().default(0),
  profilesContent: profilesContentSchema.optional(),
  profilesRevision: z.number().int().nonnegative().default(0),
  revision: z.number().int().nonnegative(),
  updatedAt: z.string().nullable(),
});
export type AdminState = z.infer<typeof stateSchema>;
export function directory() {
  return (
    process.env["BRANDALUM_DATA_DIR"] ||
    (process.env["NODE_ENV"] === "production" ? "/var/lib/brandalum" : "/tmp/brandalum-admin-dev")
  );
}
export async function readState(): Promise<AdminState> {
  try {
    const text = await readFile(join(directory(), "admin-state.json"), "utf8");
    if (text.length > 1_000_000) throw new Error("Хранилище превышает допустимый размер");
    return stateSchema.parse(JSON.parse(text));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return {
      users: [],
      dealers: [],
      roles: {},
      pricing: structuredClone(DEFAULT_PRICING),
      revision: 0,
      pocket: structuredClone(DEFAULT_POCKET),
      pocketRevision: 0,
      companyRevision: 0,
      technicalRevision: 0,
      profilesRevision: 0,
      updatedAt: null,
    };
  }
}
// Serialize writes within the site's single PM2 process; use an atomic rename on disk.
let pending: Promise<unknown> = Promise.resolve();
export function updateState<T>(update: (state: AdminState) => Promise<T> | T): Promise<T> {
  const result = pending.then(async () => {
    const state = await readState();
    const value = await update(state);
    const json = JSON.stringify(stateSchema.parse(state));
    if (json.length > 1_000_000) throw new Error("Хранилище превышает допустимый размер");
    const dir = directory();
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const temporary = join(dir, `${randomUUID()}.tmp`);
    await writeFile(temporary, json, { mode: 0o600 });
    await rename(temporary, join(dir, "admin-state.json"));
    return value;
  });
  pending = result.catch(() => {});
  return result;
}

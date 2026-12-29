import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pocketSettingsSchema } from "../configurator/pocket";
import { pricingSchema } from "../configurator/pricingConfig";
import { technicalContentSchema } from "../technicalContent";
import { profilesContentSchema } from "../profilesContent";

export const updatePocket = createServerFn({ method: "POST" })
  .validator(
    z.object({ settings: pocketSettingsSchema, revision: z.number().int().nonnegative() }).strict(),
  )
  .handler(async ({ data }) =>
    (await import("./admin.server")).savePocket(data.settings, data.revision),
  );

export const getAdminView = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./admin.server")).adminView(),
);
export const getPublicPricing = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./admin.server")).publicPricing(),
);
export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({ login: z.string().trim().min(1).max(100), password: z.string().min(1).max(200) })
      .strict(),
  )
  .handler(
    async ({ data }): Promise<{ ok: boolean; error: string | null }> =>
      (await import("./admin.server")).loginAdmin(data.login, data.password),
  );
export const adminLogout = createServerFn({ method: "POST" }).handler(async () =>
  (await import("./admin.server")).logoutAdmin(),
);
export const updatePricing = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ pricing: pricingSchema, revision: z.number().int().nonnegative() }).strict(),
  )
  .handler(async ({ data }) =>
    (await import("./admin.server")).savePricing(data.pricing, data.revision),
  );
export const createAdmin = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({
        login: z
          .string()
          .trim()
          .min(3)
          .max(100)
          .regex(/^[A-Za-z0-9@._-]+$/),
        name: z.string().trim().min(1).max(100),
        password: z.string().min(12).max(200),
        role: z.enum(["owner", "editor"]),
      })
      .strict(),
  )
  .handler(async ({ data }) => (await import("./admin.server")).addAdmin(data));
export const toggleAdmin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid(), enabled: z.boolean() }).strict())
  .handler(async ({ data }) =>
    (await import("./admin.server")).setAdminEnabled(data.id, data.enabled),
  );
const dealerEmail = z
  .string()
  .trim()
  .pipe(z.string().email().max(254).or(z.literal("")))
  .optional();
const dealerLoginSchema = z
  .string()
  .trim()
  .min(3)
  .max(100)
  .regex(/^[A-Za-z0-9@._-]+$/);
export const createDealer = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({
        login: dealerLoginSchema,
        email: dealerEmail,
        name: z.string().trim().min(1).max(100),
        password: z.string().min(8).max(200),
      })
      .strict(),
  )
  .handler(async ({ data }) => (await import("./admin.server")).addDealer(data));
export const editDealer = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({
        id: z.string().uuid(),
        enabled: z.boolean().optional(),
        email: dealerEmail,
        password: z.string().min(8).max(200).optional(),
      })
      .strict(),
  )
  .handler(async ({ data }) => {
    const input: { id: string; enabled?: boolean; email?: string; password?: string } = {
      id: data.id,
    };
    if (data.enabled !== undefined) input.enabled = data.enabled;
    if (data.email !== undefined) input.email = data.email;
    if (data.password !== undefined) input.password = data.password;
    return (await import("./admin.server")).updateDealer(input);
  });
export const deleteDealer = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }).strict())
  .handler(async ({ data }) => (await import("./admin.server")).removeDealer(data.id));
export const getTechnicalContent = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./admin.server")).technicalContent(),
);
export const updateTechnicalContent = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({ content: technicalContentSchema, revision: z.number().int().nonnegative() })
      .strict(),
  )
  .handler(async ({ data }) =>
    (await import("./admin.server")).saveTechnical(data.content, data.revision),
  );
export const uploadTechnicalImage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!(d instanceof FormData)) throw new Error("Ожидается файл");
    const file = d.get("file");
    if (!(file instanceof File)) throw new Error("Файл не выбран");
    const folder = d.get("folder") === "profiles" ? ("profiles" as const) : ("technical" as const);
    return { file, folder };
  })
  .handler(async ({ data }) =>
    (await import("./admin.server")).uploadImage(data.file, data.folder),
  );
export const getProfilesContent = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./admin.server")).profilesContent(),
);
export const updateProfilesContent = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ content: profilesContentSchema, revision: z.number().int().nonnegative() }).strict(),
  )
  .handler(async ({ data }) =>
    (await import("./admin.server")).saveProfiles(data.content, data.revision),
  );

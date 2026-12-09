import { z } from "zod";
import { PROFILES, PROFILE_COLORS, profileImage } from "./profiles";

const src = z.string().regex(/^\/(img\/profiles|media\/profiles)\/[A-Za-z0-9._-]+$/);
export const profilesContentSchema = z
  .object({
    eyebrow: z.string().trim().max(120),
    title: z.string().trim().min(1).max(120),
    profiles: z
      .array(
        z
          .object({
            slug: z.string().regex(/^[a-z0-9-]{1,60}$/),
            name: z.string().trim().min(1).max(160),
            images: z.array(z.object({ src, label: z.string().trim().max(80) }).strict()).max(12),
            scheme: z.union([src, z.literal("")]),
          })
          .strict(),
      )
      .max(60),
  })
  .strict();
export type ProfilesContent = z.infer<typeof profilesContentSchema>;
export type ProfileContent = ProfilesContent["profiles"][number];

export const DEFAULT_PROFILES_CONTENT: ProfilesContent = {
  eyebrow: "Каталог Brand Alum",
  title: "Алюминиевый профиль",
  profiles: PROFILES.map((p) => ({
    slug: p.slug,
    name: p.name,
    images: p.colors.map((c) => ({
      src: profileImage(p.slug, c),
      label: PROFILE_COLORS.find((x) => x.id === c)?.name ?? "",
    })),
    scheme: p.scheme ?? "",
  })),
};

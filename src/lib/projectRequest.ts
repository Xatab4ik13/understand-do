import { z } from "zod";
import {
  PROJECT_MAX_BYTES,
  PROJECT_MAX_FILES,
  projectContactSchema,
  projectFilesError,
} from "./customProject";

// Keep each multipart request below the proxy's 1 MiB request limit.
export const PROJECT_CHUNK_BYTES = 768 * 1024;
export const projectRequestSchema = z
  .object({
    contact: projectContactSchema,
    files: z
      .array(
        z
          .object({
            name: z.string().min(1).max(255),
            size: z.number().int().positive().max(PROJECT_MAX_BYTES),
          })
          .strict(),
      )
      .max(PROJECT_MAX_FILES),
  })
  .strict()
  .superRefine(({ contact, files }, ctx) => {
    const error = projectFilesError(files);
    if (error) ctx.addIssue({ code: "custom", message: error, path: ["files"] });
    if (!files.length && !contact.message.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Прикрепите проект или добавьте комментарий.",
        path: ["contact", "message"],
      });
    }
  });

export type ProjectRequest = z.infer<typeof projectRequestSchema>;
export type ProjectResult = { ok: false; error: string } | { ok: true; uploadId?: string };

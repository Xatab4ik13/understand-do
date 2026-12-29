import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { PROJECT_CHUNK_BYTES, projectRequestSchema } from "../projectRequest";

export const submitProject = createServerFn({ method: "POST" })
  .validator(projectRequestSchema)
  .handler(async ({ data }) => (await import("./project.server")).receiveProject(data));

export const uploadProjectPart = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error("Неверный формат загрузки");
    const chunk = data.get("chunk");
    if (!(chunk instanceof File) || !chunk.size || chunk.size > PROJECT_CHUNK_BYTES)
      throw new Error("Неверный размер части файла");
    return {
      chunk,
      uploadId: z.string().uuid().parse(data.get("uploadId")),
      offset: z.coerce.number().int().nonnegative().parse(data.get("offset")),
    };
  })
  .handler(async ({ data }) => (await import("./project.server")).receiveProject(data));

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { pocketOrderSchema } from "../configurator/pocketQuote";

export const previewPocketOrder = createServerFn({ method: "POST" })
  .validator(pocketOrderSchema)
  .handler(async ({ data }) => (await import("./pocketOrder.server")).preparePocket(data, true));

export const sendPocketOrder = createServerFn({ method: "POST" })
  .validator(pocketOrderSchema.extend({ dealerId: z.string().uuid() }))
  .handler(async ({ data }) => (await import("./pocketOrder.server")).sendPocket(data));

export const downloadPocketPdf = createServerFn({ method: "POST" })
  .validator(pocketOrderSchema.extend({ dealer: z.boolean() }))
  .handler(async ({ data }) => (await import("./pocketOrder.server")).downloadPocket(data));

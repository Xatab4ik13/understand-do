import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { orderSchema } from "../configurator/dealerQuote";

export const previewDealerOrder = createServerFn({ method: "POST" })
  .validator(orderSchema)
  .handler(async ({ data }) => (await import("./dealerOrder.server")).prepareOrder(data));

export const sendDealerOrder = createServerFn({ method: "POST" })
  .validator(orderSchema.extend({ dealerId: z.string().uuid() }))
  .handler(async ({ data }) => (await import("./dealerOrder.server")).sendOrder(data));

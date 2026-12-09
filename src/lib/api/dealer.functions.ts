import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getDealerMode = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./dealer.server")).dealerMode(),
);

export const dealerLogin = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ login: z.string().trim().max(100).default(""), password: z.string().min(1).max(200) }),
  )
  .handler(async ({ data }) =>
    (await import("./dealer.server")).loginDealer(data.login, data.password),
  );

export const dealerLogout = createServerFn({ method: "POST" }).handler(async () =>
  (await import("./dealer.server")).logoutDealer(),
);

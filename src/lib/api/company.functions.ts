import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { companyContentSchema } from "../companyContent";

export const getCompanyContent = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./company.server")).companyContent(),
);

export const companyQuery = () =>
  queryOptions({
    queryKey: ["company-content"],
    queryFn: () => getCompanyContent(),
    staleTime: 0,
    refetchInterval: 30_000,
  });

export const updateCompanyContent = createServerFn({ method: "POST" })
  .validator(
    z.object({ content: companyContentSchema, revision: z.number().int().nonnegative() }).strict(),
  )
  .handler(async ({ data }) =>
    (await import("./company.server")).saveCompany(data.content, data.revision),
  );

export const uploadCompanyPhoto = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const file = data instanceof FormData ? data.get("file") : null;
    if (!(file instanceof File)) throw new Error("Выберите фото");
    return { file };
  })
  .handler(async ({ data }) => (await import("./admin.server")).uploadImage(data.file, "company"));

import { createFileRoute } from "@tanstack/react-router";
import { companyPhotoName } from "@/lib/companyContent";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export const Route = createFileRoute("/media/company/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const ext = companyPhotoName.exec(params.name)?.[1];
        if (!ext) return new Response("Not found", { status: 404 });
        const [{ readFile }, { join }, { directory }] = await Promise.all([
          import("node:fs/promises"),
          import("node:path"),
          import("@/lib/api/adminStore.server"),
        ]);
        try {
          const body = await readFile(join(directory(), "media", "company", params.name));
          return new Response(new Uint8Array(body), {
            headers: {
              "Content-Type": TYPES[ext],
              "Cache-Control": "public, max-age=31536000, immutable",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } catch {
          return new Response("Not found", { status: 404 });
        }
      },
    },
  },
});

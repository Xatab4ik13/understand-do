import { createFileRoute } from "@tanstack/react-router";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export const Route = createFileRoute("/media/technical/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const match = /^[0-9a-f-]{36}\.(jpg|png|webp)$/.exec(params.name);
        const ext = match?.[1];
        if (!ext) return new Response("Not found", { status: 404 });
        const [{ readFile }, { join }, { directory }] = await Promise.all([
          import("node:fs/promises"),
          import("node:path"),
          import("@/lib/api/adminStore.server"),
        ]);
        try {
          const body = await readFile(join(directory(), "media", "technical", params.name));
          return new Response(new Uint8Array(body), {
            headers: {
              "Content-Type": TYPES[ext] ?? "application/octet-stream",
              "Cache-Control": "public, max-age=31536000, immutable",
            },
          });
        } catch {
          return new Response("Not found", { status: 404 });
        }
      },
    },
  },
});

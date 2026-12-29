import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { CatalogHeader } from "@/components/CatalogHeader";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Brand Alum — алюминиевые перегородки и система «Пенал»" },
      {
        name: "description",
        content:
          "Выберите раздвижную перегородку или систему с уходящими в стену створками и рассчитайте стоимость по своим размерам.",
      },
      { property: "og:title", content: "Brand Alum — конфигуратор перегородок" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const systems = [
  {
    to: "/penal",
    image: "/img/pocket/cover.webp",
    title: "Система Пенал",
    description:
      "Створки уходят внутрь стены. Можно заказать створки и пенал вместе или по отдельности.",
  },
  {
    to: "/partitions",
    image: "/img/interiors/interior_1.webp",
    title: "Раздвижные перегородки",
    description: "От одной до четырёх створок. Подберите конструкцию для своего проёма.",
  },
] as const;

function Home() {
  return (
    <div className="min-h-screen bg-background">
      <CatalogHeader />
      <main className="mx-auto max-w-6xl px-5 py-9 md:px-8 md:py-14">
        <p className="mb-3 text-sm font-medium text-muted-foreground">Конфигуратор перегородок</p>
        <h1 className="mb-8 font-display text-4xl font-semibold tracking-tight md:mb-11 md:text-6xl">
          Выберите систему
        </h1>
        <div className="grid gap-6 md:grid-cols-2">
          {systems.map(({ to, image, title, description }) => (
            <Link
              key={to}
              to={to}
              className="group overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm transition-shadow hover:shadow-xl focus-visible:outline-2"
            >
              <div className="aspect-[3/2] overflow-hidden bg-muted sm:aspect-[1.48]">
                <img
                  src={image}
                  alt=""
                  style={to === "/penal" ? { objectPosition: "50% 8%" } : undefined}
                  className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-[1.025]"
                />
              </div>
              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-2xl font-semibold leading-tight tracking-tight lg:text-[1.7rem]">
                    {title}
                  </h2>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted transition-colors group-hover:bg-foreground group-hover:text-background">
                    <ArrowUpRight className="size-5" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}

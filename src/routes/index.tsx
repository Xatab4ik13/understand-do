import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { CatalogHeader } from "@/components/CatalogHeader";
import { ProjectDialog } from "@/components/ProjectDialog";
import { companyQuery } from "@/lib/api/company.functions";
import {
  DEFAULT_CUSTOM_PROJECT,
  DEFAULT_PROJECT_IMAGE,
  type CustomProjectContent,
} from "@/lib/companyContent";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    // The initial render in the browser must use the same card as the HTML from the server.
    const query = companyQuery();
    await context.queryClient.prefetchQuery(query);
    return (
      context.queryClient.getQueryData(query.queryKey)?.content.customProject ??
      DEFAULT_CUSTOM_PROJECT
    );
  },
  head: () => ({
    meta: [
      { title: "Brand Alum — алюминиевые перегородки и система «Пенал»" },
      {
        name: "description",
        content:
          "Рассчитайте стоимость раздвижной перегородки или системы «Пенал» по своим размерам или отправьте индивидуальный проект.",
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

const cardStyle =
  "group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border border-border/70 bg-card text-left shadow-sm transition-shadow hover:shadow-xl focus-visible:outline-2";

function CardContent({ title, description, image }: CustomProjectContent) {
  return (
    <>
      <span className="relative block aspect-[1.48] w-full shrink-0 overflow-hidden bg-muted">
        <img
          src={image || DEFAULT_PROJECT_IMAGE}
          alt=""
          style={image === "/img/pocket/cover.webp" ? { objectPosition: "50% 8%" } : undefined}
          className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-[1.025]"
        />
        <span className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-card/95 shadow-sm transition-colors group-hover:bg-foreground group-hover:text-background">
          <ArrowUpRight className="size-5" aria-hidden="true" />
        </span>
      </span>
      <span className="block w-full p-5 [overflow-wrap:anywhere] xl:p-6">
        <span className="block text-balance font-display text-[1.35rem] font-semibold leading-tight tracking-tight xl:text-2xl">
          {title}
        </span>
        {description && (
          <span className="mt-2 block text-[0.95rem] leading-relaxed text-muted-foreground">
            {description}
          </span>
        )}
      </span>
    </>
  );
}

function Home() {
  const initialProject = Route.useLoaderData();
  const { data } = useQuery(companyQuery());
  const project = data?.content.customProject ?? initialProject;
  return (
    <div className="min-h-screen bg-background">
      <CatalogHeader />
      <main className="mx-auto max-w-6xl px-5 py-9 md:px-8 md:py-14">
        <p className="mb-3 text-sm font-medium text-muted-foreground">Конфигуратор перегородок</p>
        <h1 className="mb-8 font-display text-4xl font-semibold tracking-tight md:mb-11 md:text-6xl">
          Выберите систему
        </h1>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {systems.map((system) => (
            <Link key={system.to} to={system.to} className={cardStyle}>
              <CardContent {...system} />
            </Link>
          ))}
          <ProjectDialog>
            <button
              type="button"
              id="custom-project-card"
              aria-label={project.title}
              className={
                cardStyle +
                " sm:max-lg:col-span-2 sm:max-lg:flex-row sm:max-lg:items-center sm:max-lg:[&>span:first-child]:w-[42%]"
              }
            >
              <CardContent {...project} />
            </button>
          </ProjectDialog>
        </div>
      </main>
    </div>
  );
}

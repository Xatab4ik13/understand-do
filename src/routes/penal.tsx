import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { CatalogHeader } from "@/components/CatalogHeader";
import { PocketConfigurator } from "@/components/pocket/PocketConfigurator";
import { useDealerMode } from "@/hooks/useDealerMode";
import { pricingQueryOptions } from "@/lib/configurator/pricingQuery";

export const Route = createFileRoute("/penal")({
  head: () => ({
    meta: [
      { title: "Система Пенал — конфигуратор Brand Alum" },
      {
        name: "description",
        content:
          "Рассчитайте стоимость одностворчатого или двустворчатого пенала, стеклянных створок и комплектующих. Проверьте размеры каркаса и проёма.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pricingQueryOptions()),
  errorComponent: () => (
    <p className="p-8">Не удалось загрузить параметры пенала. Обновите страницу.</p>
  ),
  component: PocketPage,
});

function PocketPage() {
  const { data } = useSuspenseQuery(pricingQueryOptions());
  const isDealer = useDealerMode();
  return (
    <div className="min-h-screen bg-background">
      <CatalogHeader />
      <main className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />К выбору системы
        </Link>
        <h1 className="mb-8 mt-4 font-display text-3xl font-semibold tracking-tight md:text-5xl">
          Система Пенал
        </h1>
        <PocketConfigurator
          settings={data.pocket}
          pricing={data.pricing}
          revision={data.revision}
          pocketRevision={data.pocketRevision}
          isDealer={isDealer}
        />
      </main>
    </div>
  );
}

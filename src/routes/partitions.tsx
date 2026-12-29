import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { CatalogHeader } from "@/components/CatalogHeader";
import { useDealerMode } from "@/hooks/useDealerMode";
import { useSuspenseQuery } from "@tanstack/react-query";
import { pricingQueryOptions } from "@/lib/configurator/pricingQuery";
import { evaluateExpression } from "@/lib/configurator/expression";
import { PARTITION_TYPES } from "@/lib/configurator/types";
import { formatPrice } from "@/lib/configurator/calculate";
import { TYPE_IMAGES } from "@/lib/configurator/typeImages";
export const Route = createFileRoute("/partitions")({
  head: () => ({
    meta: [
      { title: "Раздвижные перегородки — Brand Alum" },
      {
        name: "description",
        content: "Онлайн-расчёт стоимости алюминиевых стеклянных перегородок Brand Alum",
      },
      { property: "og:title", content: "Brand Alum — алюминиевые стеклянные перегородки" },
      {
        property: "og:description",
        content: "Выберите тип алюминиевой стеклянной перегородки и рассчитайте стоимость.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pricingQueryOptions()),
  errorComponent: () => <p className="p-8">Не удалось загрузить цены. Обновите страницу.</p>,
  notFoundComponent: () => <p className="p-8">Страница не найдена</p>,
  component: Partitions,
});

function Partitions() {
  const {
    data: { pricing },
  } = useSuspenseQuery(pricingQueryOptions());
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
        <h1 className="mb-9 mt-4 font-display text-3xl font-semibold tracking-tight md:text-5xl">
          Раздвижные перегородки
        </h1>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PARTITION_TYPES.map((t) => (
            <Link
              key={t.id}
              to="/configurator/$typeId"
              params={{ typeId: t.id }}
              className="group overflow-hidden rounded-2xl bg-card transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_45px_color-mix(in_oklab,var(--foreground)_10%,transparent)] active:scale-[0.99]"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                <img
                  src={TYPE_IMAGES[t.id]}
                  alt={t.name}
                  className="absolute inset-0 h-full w-full object-contain p-6 transition-transform duration-500 group-hover:scale-[1.035]"
                  loading="lazy"
                />
              </div>

              <div className="p-6">
                <h2 className="text-lg font-semibold leading-snug">{t.name}</h2>
                <p className="mt-1.5 text-sm text-muted-foreground line-clamp-2">{t.description}</p>

                <div className="mt-6 flex items-end justify-between gap-3 border-t border-border/70 pt-4">
                  <div>
                    <div className="text-xs text-muted-foreground">Створок</div>
                    <div className="text-sm font-medium">{t.sashCount}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">от</div>
                    <div className="text-sm font-semibold text-foreground">
                      {(() => {
                        try {
                          const base = evaluateExpression(pricing.dealerFormula, {
                            basePrice: pricing.typePrices[t.id],
                            glassCost: 0,
                            modelsPrice: 0,
                            setsPrice: 0,
                            handlesPrice: 0,
                            nonStandardMarkup: 0,
                            totalSqm: 0,
                            sashCount: t.sashCount,
                          });
                          return formatPrice(base, isDealer, pricing);
                        } catch {
                          return "—";
                        }
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}

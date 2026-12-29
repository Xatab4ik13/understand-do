import { AlertTriangle } from "lucide-react";
import { PocketActions } from "@/components/PocketActions";
import { Card } from "@/components/ui/card";
import { formatRub } from "@/lib/configurator/calculate";
import type { PocketResult, PocketSelection } from "@/lib/configurator/pocket";

type Props = {
  s: PocketSelection;
  result: PocketResult;
  revision: number;
  pocketRevision: number;
  isDealer: boolean;
};

export function PocketSummary({ s, result, revision, pocketRevision, isDealer }: Props) {
  const groups = [
    {
      key: "leaf",
      title: s.count === 1 ? "Створка" : "Две створки",
      total: isDealer ? result.leafWholesale : result.leafRetail,
    },
    {
      key: "frame",
      title: "Пенал и комплектующие",
      total: isDealer ? result.frameWholesale : result.frameRetail,
    },
  ];
  return (
    <aside
      id="pocket-quote"
      className="min-w-0 scroll-mt-28 space-y-3 lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto"
      aria-label="Расчёт"
    >
      <Card className="space-y-5 border-0 bg-foreground p-5 text-background sm:p-6">
        <h2 className="font-display text-xl font-semibold">Расчёт</h2>
        {groups.map(({ key, title, total }) => {
          const items = result.items.filter((item) => item.group === key);
          if (!items.length) return null;
          return (
            <section key={key} className="space-y-3">
              <h3 className="flex flex-wrap items-baseline justify-between gap-1 text-sm font-semibold">
                <span>{title}</span>
                {s.mode === "full" && <span className="tabular-nums">{formatRub(total)}</span>}
              </h3>
              <dl className="space-y-2 text-sm">
                {items.map((item) => (
                  <div
                    key={item.key}
                    data-component={item.key}
                    className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"
                  >
                    <dt className="text-background/75">{item.label}</dt>
                    <dd className="ml-auto tabular-nums">
                      {formatRub(isDealer ? item.wholesale : item.retail)}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          );
        })}
        <div aria-live="polite" aria-atomic="true" className="space-y-2">
          {result.errors.length ? (
            result.errors.map((error) => (
              <p
                key={error}
                className="flex items-start gap-2 rounded-xl bg-background/10 p-3 text-sm"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                {error}
              </p>
            ))
          ) : (
            <dl className="space-y-2 border-t border-background/20 pt-4 text-lg font-semibold tabular-nums">
              {isDealer && (
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <dt>Цена ОПТ</dt>
                  <dd id="pocket-wholesale">{formatRub(result.wholesale)}</dd>
                </div>
              )}
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <dt>{isDealer ? "Цена РРЦ" : "Итого"}</dt>
                <dd id="pocket-retail">{formatRub(result.retail)}</dd>
              </div>
            </dl>
          )}
        </div>
        {result.warnings.map((warning) => (
          <p key={warning} className="text-xs leading-relaxed text-background/75">
            {warning}
          </p>
        ))}
      </Card>
      <PocketActions
        input={{ selection: s, revision, pocketRevision }}
        isDealer={isDealer}
        errors={result.errors}
      />
    </aside>
  );
}

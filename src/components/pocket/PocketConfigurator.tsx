import { useState } from "react";
import { ArrowDown, Check, FileDown } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatRub } from "@/lib/configurator/calculate";
import {
  allowedCloserCounts,
  calculatePocket,
  initialPocketSelection,
  pocketMaxHandles,
  POCKET_MODES,
  type PocketSelection,
  type PocketSettings,
} from "@/lib/configurator/pocket";
import type { PricingConfig } from "@/lib/configurator/pricingConfig";
import { cn } from "@/lib/utils";
import { PocketFrame } from "./PocketFrame";
import { PocketLeaf } from "./PocketLeaf";
import { PocketSummary } from "./PocketSummary";

type Props = {
  settings: PocketSettings;
  pricing: PricingConfig;
  revision: number;
  pocketRevision: number;
  isDealer: boolean;
};
export type PocketControls = Pick<Props, "settings" | "pricing" | "isDealer"> & {
  s: PocketSelection;
  change: (patch: Partial<PocketSelection>) => void;
};

function Dimension({
  id,
  label,
  values,
  value,
  onChange,
}: {
  id: string;
  label: string;
  values: number[];
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select
        value={values.includes(value) ? String(value) : ""}
        onValueChange={(v) => onChange(Number(v))}
      >
        <SelectTrigger id={id} className="tabular-nums">
          <SelectValue placeholder="Выберите" />
        </SelectTrigger>
        <SelectContent className="max-h-[min(16rem,var(--radix-select-content-available-height))]">
          {values.map((n) => (
            <SelectItem key={n} value={String(n)} className="min-h-10 tabular-nums">
              {n} мм
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function PocketConfigurator({
  settings,
  pricing,
  revision,
  pocketRevision,
  isDealer,
}: Props) {
  const [s, setS] = useState(() => initialPocketSelection(settings, pricing));
  const [closersRemoved, setClosersRemoved] = useState(false);
  const result = calculatePocket(s, settings, pricing);

  function change(patch: Partial<PocketSelection>) {
    const next = { ...s, ...patch };
    if (next.count !== s.count) {
      const perLeaf = s.handleCount === s.count;
      next.handleCount = perLeaf
        ? next.count
        : Math.min(s.handleCount, pocketMaxHandles(next.count));
      next.handlePositions = Array.from(
        { length: next.count },
        (_, i) => s.handlePositions[i] ?? [],
      );
    }
    if (next.handlePositions.flat().length > next.handleCount) {
      next.handlePositions = next.handlePositions.map(() => []);
    }
    if (patch.width !== undefined || patch.closers !== undefined) {
      const reset = !allowedCloserCounts(settings, next.width).includes(next.closers);
      if (reset) next.closers = 0;
      setClosersRemoved(reset);
    }
    setS(next);
  }

  const controls = { s, settings, pricing, isDealer, change };
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-5">
        <a
          href="#pocket-quote"
          className="sticky top-[81px] z-20 flex min-h-11 items-center justify-between gap-3 rounded-xl bg-foreground px-4 py-3 text-sm font-medium text-background shadow-sm md:top-[97px] lg:hidden"
        >
          <span className="flex items-center gap-1.5">
            К расчёту <ArrowDown className="size-4" aria-hidden />
          </span>
          {!result.errors.length && (
            <span className="tabular-nums">
              {formatRub(isDealer ? result.wholesale : result.retail)}
            </span>
          )}
        </a>
        <Card className="space-y-6 p-4 sm:p-6">
          <div>
            <h2 className="font-display text-xl font-semibold">Тип пенала</h2>
            <div role="group" aria-label="Тип пенала" className="mt-4 grid grid-cols-2 gap-3">
              {([1, 2] as const).map((count) => (
                <button
                  type="button"
                  key={count}
                  id={`pocket-count-${count}`}
                  aria-pressed={s.count === count}
                  onClick={() => change({ count })}
                  className={cn(
                    "relative flex min-w-0 cursor-pointer flex-col items-center gap-3 rounded-xl border bg-card px-1.5 py-3 text-xs font-medium transition-colors sm:p-4 sm:text-sm",
                    s.count === count
                      ? "border-primary ring-2 ring-primary/15"
                      : "hover:border-primary/50",
                  )}
                >
                  <img
                    src={`/img/pocket/${count === 1 ? "single" : "double"}.webp`}
                    alt=""
                    className="h-24 w-full object-contain sm:h-32"
                  />
                  <span>{count === 1 ? "Одностворчатый" : "Двустворчатый"}</span>
                  {s.count === count && (
                    <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                      <Check className="size-3" strokeWidth={3} aria-hidden />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <fieldset className="min-w-0">
            <legend className="text-sm font-medium">Что входит в заказ</legend>
            <div className="mt-2 grid gap-1 rounded-xl bg-muted p-1 sm:grid-cols-3">
              {(["full", "leaf", "frame"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  id={`pocket-mode-${mode}`}
                  aria-pressed={s.mode === mode}
                  onClick={() => change({ mode })}
                  className={cn(
                    "min-h-10 cursor-pointer rounded-lg px-2 py-2 text-sm font-medium transition-colors",
                    s.mode === mode
                      ? "bg-card shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {POCKET_MODES[mode]}
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <h3 className="text-sm font-medium">Размер одной створки</h3>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:gap-4">
              <Dimension
                id="pocket-width"
                label="Ширина"
                value={s.width}
                values={settings.widths}
                onChange={(width) => change({ width })}
              />
              <Dimension
                id="pocket-height"
                label="Высота"
                value={s.height}
                values={settings.heights}
                onChange={(height) => change({ height })}
              />
            </div>
            {closersRemoved && result.hasFrame && (
              <p role="status" className="mt-2 text-sm">
                Доводчики сняты с заказа. Выбранная ширина не подходит для прежнего комплекта.
              </p>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-muted p-3 sm:gap-4 sm:p-4">
            <div>
              <dt className="text-xs text-muted-foreground">Каркас (Ш × В)</dt>
              <dd
                id="pocket-frame-size"
                className="mt-1 text-sm font-medium tabular-nums sm:text-base"
              >
                {result.frameWidth} × {result.frameHeight} мм
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Проём (Ш × В)</dt>
              <dd
                id="pocket-opening-size"
                className="mt-1 text-sm font-medium tabular-nums sm:text-base"
              >
                {result.openingWidth} × {result.openingHeight} мм
              </dd>
            </div>
          </dl>
          <a
            href="/docs/penal-brandoors.pdf"
            download
            className="inline-flex items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"
          >
            <FileDown className="size-4 shrink-0" aria-hidden />
            Скачать инструкцию по монтажу (PDF)
          </a>
        </Card>

        {result.hasLeaf && <PocketLeaf {...controls} totalSqm={result.totalSqm} />}
        {result.hasFrame && <PocketFrame {...controls} />}
      </div>
      <PocketSummary
        s={s}
        result={result}
        revision={revision}
        pocketRevision={pocketRevision}
        isDealer={isDealer}
      />
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { updatePricing } from "@/lib/api/admin.functions";
import {
  DEFAULT_PRICING,
  FORMULA_VARIABLES,
  validatePricing,
  type PricingConfig,
} from "@/lib/configurator/pricingConfig";
import { calculate, formatRub } from "@/lib/configurator/calculate";
import { PARTITION_TYPES } from "@/lib/configurator/types";
import { GLASSES } from "@/lib/configurator/glasses";
import { PARTITION_MODELS } from "@/lib/configurator/models";
import { SETS } from "@/lib/configurator/sets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type PriceKey = "typePrices" | "glassPrices" | "modelPrices" | "setPrices";
const selectClass = "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm";
export function PricingEditor({ initial, revision }: { initial: PricingConfig; revision: number }) {
  const [draft, setDraft] = useState(() => structuredClone(initial));
  useEffect(() => setDraft(structuredClone(initial)), [initial, revision]);
  const [typeId, setTypeId] = useState("type-2");
  const [height, setHeight] = useState(2100);
  const [width, setWidth] = useState(1800);
  const [glassId, setGlassId] = useState("g5");
  const [modelId, setModelId] = useState("m1");
  const [handles, setHandles] = useState(1);
  const [notice, setNotice] = useState("");
  const type = PARTITION_TYPES.find((t) => t.id === typeId)!;
  const selections = {
    openingHeight: height,
    openingWidth: width,
    glassId,
    modelId,
    profileId: "",
    setIds: type.sashes.map((s) => s.allowedSets[0]),
    openings: type.sashes.map((s) => s.allowedOpenings[0]),
    handleCount: Math.min(handles, type.maxHandleCount),
    handlePositions: [],
  };
  const current = calculate(type, selections, initial);
  const preview = calculate(type, selections, draft);
  const validation = useMemo(() => {
    try {
      validatePricing(draft);
      return "";
    } catch (error) {
      return error instanceof Error ? error.message : "Проверьте формулу и цены";
    }
  }, [draft]);
  const error = validation || preview.errors.join(". ");
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: useServerFn(updatePricing),
    onSuccess: async () => {
      setNotice("Цены и формулы сохранены и применены на сайте");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-view"] }),
        qc.invalidateQueries({ queryKey: ["public-pricing"] }),
      ]);
    },
  });
  const priceGroup = (
    key: PriceKey,
    title: string,
    items: { id: string; name: string }[],
    unit = "₽",
  ) => (
    <section className="rounded-2xl border border-border bg-card p-5 md:p-7">
      <h2 className="mb-5 text-xl font-semibold">{title}</h2>
      <div className="divide-y divide-border">
        {items.map((item) => (
          <div
            key={item.id}
            className="grid grid-cols-[minmax(0,1fr)_110px] items-center gap-4 py-3 sm:grid-cols-[minmax(0,1fr)_150px]"
          >
            <Label htmlFor={`${key}-${item.id}`} className="text-sm leading-relaxed">
              {item.name}
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id={`${key}-${item.id}`}
                type="number"
                min="0"
                max="10000000"
                step="0.01"
                value={draft[key][item.id]}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    [key]: { ...draft[key], [item.id]: Number(e.target.value) },
                  })
                }
              />
              <span className="shrink-0 text-xs text-muted-foreground">{unit}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
      <div className="min-w-0 space-y-6">
        <section className="rounded-2xl border border-border bg-card p-5 md:p-7">
          <h2 className="mb-2 text-xl font-semibold">Формулы расчёта</h2>
          <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
            Сначала проверьте новую цену на примере справа. Изменения появятся на сайте только после
            сохранения.
          </p>
          <div className="space-y-5">
            <div>
              <Label htmlFor="dealer-formula">Дилерская цена</Label>
              <textarea
                id="dealer-formula"
                className="mt-2 min-h-28 w-full rounded-lg border border-input bg-background p-3 font-mono text-sm"
                value={draft.dealerFormula}
                onChange={(e) => setDraft({ ...draft, dealerFormula: e.target.value })}
                spellCheck={false}
              />
            </div>
            <div>
              <Label htmlFor="retail-formula">Розничная цена</Label>
              <textarea
                id="retail-formula"
                className="mt-2 min-h-20 w-full rounded-lg border border-input bg-background p-3 font-mono text-sm"
                value={draft.retailFormula}
                onChange={(e) => setDraft({ ...draft, retailFormula: e.target.value })}
                spellCheck={false}
              />
            </div>
            <details className="rounded-lg bg-muted p-4">
              <summary className="cursor-pointer text-sm font-medium">
                Переменные и правила формулы
              </summary>
              <div className="mt-3 space-y-2 text-sm">
                <p>Разрешены числа с точкой, + − * / и скобки. Код и функции запрещены.</p>
                {Object.entries(FORMULA_VARIABLES).map(([key, text]) => (
                  <p key={key}>
                    <code className="font-semibold">{key}</code> — {text}
                  </p>
                ))}
                <p>
                  В розничной формуле: <code>dealerPrice</code> — итог дилера,{" "}
                  <code>rrcMarkup</code> — розничная наценка (70% = 0.7).
                </p>
                <p>Размеры и количество створок формулы цены не меняют.</p>
              </div>
            </details>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="rrc-markup">Розничная наценка, %</Label>
                <Input
                  id="rrc-markup"
                  className="mt-2"
                  type="number"
                  min="0"
                  max="1000"
                  step="0.1"
                  value={Math.round(draft.rrcMarkup * 1000) / 10}
                  onChange={(e) => setDraft({ ...draft, rrcMarkup: Number(e.target.value) / 100 })}
                />
              </div>
              <div>
                <Label htmlFor="nonstandard-markup">Наценка за нестандарт к стеклу, %</Label>
                <Input
                  id="nonstandard-markup"
                  className="mt-2"
                  type="number"
                  min="0"
                  max="1000"
                  step="0.1"
                  value={Math.round(draft.nonStandardMarkup * 1000) / 10}
                  onChange={(e) =>
                    setDraft({ ...draft, nonStandardMarkup: Number(e.target.value) / 100 })
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="handle-price">Дилерская цена одной ручки, ₽</Label>
              <Input
                id="handle-price"
                className="mt-2 max-w-48"
                type="number"
                min="0"
                max="10000000"
                step="0.01"
                value={draft.handlePrice}
                onChange={(e) => setDraft({ ...draft, handlePrice: Number(e.target.value) })}
              />
            </div>
          </div>
        </section>
        {priceGroup("typePrices", "Базовые цены типов", PARTITION_TYPES)}
        {priceGroup("glassPrices", "Стекло — цена за м²", GLASSES, "₽/м²")}
        {priceGroup(
          "modelPrices",
          "Модели — надбавка за створку",
          PARTITION_MODELS.map((m) => ({ id: m.id, name: m.code })),
        )}
        {priceGroup("setPrices", "Комплекты", Object.values(SETS))}
      </div>
      <aside className="space-y-5 lg:sticky lg:top-28">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-5 text-xl font-semibold">Проверка расчёта</h2>
          <div className="space-y-4">
            <div>
              <Label htmlFor="preview-type">Тип для проверки</Label>
              <select
                id="preview-type"
                className={`${selectClass} mt-2`}
                value={typeId}
                onChange={(e) => setTypeId(e.target.value)}
              >
                {PARTITION_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="preview-height">Высота, мм</Label>
                <Input
                  id="preview-height"
                  className="mt-2"
                  type="number"
                  min="1000"
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value))}
                />
              </div>
              <div>
                <Label htmlFor="preview-width">Ширина, мм</Label>
                <Input
                  id="preview-width"
                  className="mt-2"
                  type="number"
                  min="500"
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value))}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="preview-glass">Стекло для проверки</Label>
              <select
                id="preview-glass"
                className={`${selectClass} mt-2`}
                value={glassId}
                onChange={(e) => setGlassId(e.target.value)}
              >
                {GLASSES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="preview-model">Модель для проверки</Label>
              <select
                id="preview-model"
                className={`${selectClass} mt-2`}
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
              >
                {PARTITION_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="preview-handles">Ручек для проверки</Label>
              <Input
                id="preview-handles"
                className="mt-2"
                type="number"
                min="0"
                max={type.maxHandleCount}
                step="1"
                value={Math.min(handles, type.maxHandleCount)}
                onChange={(e) =>
                  setHandles(
                    Math.max(0, Math.min(type.maxHandleCount, Math.floor(Number(e.target.value)))),
                  )
                }
              />
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Комплекты: {selections.setIds.map((id) => SETS[id]?.name).join(", ")}. Площадь:{" "}
              {preview.totalSqm.toFixed(3)} м².
            </p>
            <div className="border-t border-border pt-4 text-sm">
              <p className="text-muted-foreground">Сейчас на сайте</p>
              <p>Дилер: {formatRub(current.totalWithMarkup)}</p>
              <p>Розница: {formatRub(current.rrcPrice)}</p>
            </div>
            <div className="rounded-xl bg-muted p-4">
              <p className="mb-2 text-xs font-medium text-muted-foreground">После сохранения</p>
              <p className="text-lg font-semibold" data-testid="preview-dealer">
                Дилер: {error ? "—" : formatRub(preview.totalWithMarkup)}
              </p>
              <p className="text-lg font-semibold" data-testid="preview-retail">
                Розница: {error ? "—" : formatRub(preview.rrcPrice)}
              </p>
            </div>
            {error && (
              <p role="alert" className="break-words text-sm text-destructive">
                {error}
              </p>
            )}
            {save.error && (
              <p role="alert" className="text-sm text-destructive">
                {save.error.message}
              </p>
            )}
            {notice && (
              <p role="status" className="text-sm">
                {notice}
              </p>
            )}
            <Button
              className="w-full"
              disabled={
                Boolean(error) ||
                save.isPending ||
                JSON.stringify(initial) === JSON.stringify(draft)
              }
              onClick={() => {
                setNotice("");
                save.mutate({ data: { pricing: draft, revision } });
              }}
            >
              {save.isPending ? "Сохраняем…" : "Сохранить и применить"}
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setDraft(structuredClone(initial));
                setNotice("");
                save.reset();
              }}
            >
              Отменить правки
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => setDraft(structuredClone(DEFAULT_PRICING))}
            >
              Вернуть исходный расчёт в редактор
            </Button>
          </div>
        </section>
      </aside>
    </div>
  );
}

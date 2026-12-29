import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ZodError } from "zod";
import { updatePricing } from "@/lib/api/admin.functions";
import {
  DEFAULT_PRICING,
  activeGlasses,
  validatePricing,
  type PricingConfig,
} from "@/lib/configurator/pricingConfig";
import { calculate, formatRub } from "@/lib/configurator/calculate";
import { PARTITION_TYPES, STANDARD_SASH } from "@/lib/configurator/types";
import { PARTITION_MODELS } from "@/lib/configurator/models";
import { SETS } from "@/lib/configurator/sets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCatalogEditor } from "./GlassCatalogEditor";

type PriceKey = "typePrices" | "modelPrices" | "setPrices";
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
  const glasses = activeGlasses(draft);
  const selected =
    glasses.find((item) => item.id === glassId) ??
    glasses.find((item) => item.id === "g5") ??
    glasses[0];
  const limit = selected?.maxHeight && selected.maxHeight - type.sashHeightOffset;
  const previewHeight = limit && limit >= 1000 ? Math.min(height, limit) : height;
  const selections = {
    openingHeight: previewHeight,
    openingWidth: width,
    glassId: selected?.id ?? "",
    modelId,
    profileId: "",
    setIds: type.sashes.map((s) => s.allowedSets[0]),
    openings: type.sashes.map((s) => s.allowedOpenings[0]),
    handleCount: Math.min(handles, type.maxHandleCount),
    handlePositions: [],
  };
  const current = activeGlasses(initial).some((g) => g.id === selected?.id)
    ? calculate(type, selections, initial)
    : null;
  const preview = calculate(type, selections, draft);
  const validation = useMemo(() => {
    try {
      validatePricing(draft);
      return null;
    } catch (error) {
      if (error instanceof ZodError) {
        const issue = error.issues[0];
        if (issue.path[0] === "glassPrices") {
          const glass = draft.glassCatalog.find((item) => item.id === issue.path[1]);
          return {
            glass: true,
            message: `Укажите цену за м² от 0 до 10 000 000 ₽ для «${glass?.name || "нового стекла"}»`,
          };
        }
        if (issue.path[0] === "glassCatalog") {
          const item = draft.glassCatalog[Number(issue.path[1])];
          return {
            glass: true,
            message:
              issue.path[2] === "maxHeight" && item
                ? `«${item.name}». ${issue.message}`
                : issue.message,
          };
        }
        return { glass: false, message: issue.message };
      }
      return {
        glass: false,
        message: error instanceof Error ? error.message : "Проверьте формулу и цены",
      };
    }
  }, [draft]);
  const error = validation?.message || preview.errors.join(". ");
  const dirty = JSON.stringify(initial) !== JSON.stringify(draft);
  const customFormula =
    draft.dealerFormula !== DEFAULT_PRICING.dealerFormula ||
    draft.retailFormula !== DEFAULT_PRICING.retailFormula;
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: useServerFn(updatePricing),
    onSuccess: async () => {
      setNotice("Цены и каталог стёкол сохранены и применены на сайте");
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
          <h2 className="mb-2 text-xl font-semibold">Наценки и ручки</h2>
          <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
            Проверьте расчёт на примере. Изменения появятся на сайте после нажатия «Сохранить и
            применить».
          </p>
          <div className="mb-6 rounded-xl bg-muted p-4 text-sm leading-relaxed">
            <p className="mb-2 font-medium">Как считается цена</p>
            {customFormula ? (
              <p>
                В прайсе действуют индивидуальные формулы. При изменении цен и каталога они
                сохраняются. Итог проверьте на примере.
              </p>
            ) : (
              <>
                <p>
                  <span className="font-medium">ОПТ</span> включает базовую цену типа, стекло по
                  площади всех створок, надбавку за модель на каждую створку, комплекты и ручки.
                </p>
                <p className="mt-2">
                  <span className="font-medium">Нестандарт</span> увеличивает только стоимость
                  стекла. Наценка применяется один раз, если ширина створки выходит за пределы{" "}
                  {STANDARD_SASH.minWidth}–{STANDARD_SASH.maxWidth} мм или высота за пределы{" "}
                  {STANDARD_SASH.minHeight}–{STANDARD_SASH.maxHeight} мм. При цене стекла{" "}
                  {formatRub(10000)} доплата составит {formatRub(10000 * draft.nonStandardMarkup)}.
                </p>
                <p className="mt-2">
                  <span className="font-medium">РРЦ</span> — оптовая цена с учётом нестандарта плюс
                  розничная наценка на всю эту сумму.
                </p>
              </>
            )}
          </div>
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="rrc-markup">Розничная наценка (РРЦ), %</Label>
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
          <div className="mt-5 flex flex-wrap gap-4 text-sm font-medium">
            <a className="underline underline-offset-4" href="#glass-catalog">
              Перейти к стёклам
            </a>
            <a className="underline underline-offset-4 lg:hidden" href="#price-preview">
              Проверить и сохранить
            </a>
          </div>
        </section>
        {priceGroup("typePrices", "Базовые цены типов", PARTITION_TYPES)}
        <GlassCatalogEditor
          draft={draft}
          error={validation?.glass ? validation.message : undefined}
          onChange={setDraft}
          onPreview={setGlassId}
        />
        {priceGroup(
          "modelPrices",
          "Модели — надбавка за створку",
          PARTITION_MODELS.map((m) => ({ id: m.id, name: m.code })),
        )}
        {priceGroup("setPrices", "Комплекты", Object.values(SETS))}
      </div>
      <aside
        id="price-preview"
        className="min-w-0 scroll-mt-28 space-y-5 lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto"
      >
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
                  value={previewHeight}
                  max={limit}
                  onChange={(e) => setHeight(Number(e.target.value))}
                />
                {limit && limit >= 1000 ? (
                  <p className="mt-1 text-xs text-muted-foreground">До {limit} мм</p>
                ) : null}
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
                value={selections.glassId}
                onChange={(e) => setGlassId(e.target.value)}
              >
                {glasses.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name || "Новое стекло"}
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
              {current && !current.errors.length ? (
                <>
                  <p>Дилер: {formatRub(current.totalWithMarkup)}</p>
                  <p>Розница: {formatRub(current.rrcPrice)}</p>
                </>
              ) : (
                <p>
                  {current
                    ? "Расчёт для этих размеров недоступен"
                    : "Этого стекла пока нет в конфигураторе"}
                </p>
              )}
            </div>
            <div className="rounded-xl bg-muted p-4">
              <p className="mb-2 text-xs font-medium text-muted-foreground">После сохранения</p>
              {!error && (
                <div className="mb-2 space-y-1 text-sm">
                  <p>Стекло по площади — {formatRub(preview.glassPrice * preview.totalSqm)}</p>
                  <p data-testid="preview-nonstandard">
                    {preview.isNonStandard ? "Доплата за нестандарт" : "Стандартный размер"} —{" "}
                    {formatRub(preview.nonStandardMarkup)}
                  </p>
                </div>
              )}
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
            {notice && !dirty && (
              <p role="status" className="text-sm">
                {notice}
              </p>
            )}
            <Button
              className="w-full"
              disabled={Boolean(error) || save.isPending || !dirty}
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
              onClick={() => {
                setDraft({
                  ...draft,
                  nonStandardMarkup: DEFAULT_PRICING.nonStandardMarkup,
                  rrcMarkup: DEFAULT_PRICING.rrcMarkup,
                });
                setNotice("");
                save.reset();
              }}
            >
              Вернуть исходные наценки
            </Button>
          </div>
        </section>
      </aside>
    </div>
  );
}

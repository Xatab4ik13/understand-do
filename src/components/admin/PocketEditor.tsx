import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRub } from "@/lib/configurator/calculate";
import type { PricingConfig } from "@/lib/configurator/pricingConfig";
import {
  allowedCloserCounts,
  calculatePocket,
  initialPocketSelection,
  pocketGlasses,
  pocketSettingsSchema,
  POCKET_HEIGHTS,
  POCKET_WIDTHS,
  type PocketSettings,
} from "@/lib/configurator/pocket";

interface Props {
  settings: PocketSettings;
  pricing: PricingConfig;
  onSave: (next: PocketSettings) => void;
  pending: boolean;
  success?: boolean;
  error?: string;
}

const card = "min-w-0 space-y-4 rounded-2xl border border-border bg-card p-5";
const hint = "text-sm leading-relaxed text-muted-foreground";
const selectClass =
  "mt-1.5 h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base md:text-sm";
const bands = {
  framePrices: ["2000–2300", "2400–2600", "2700–3000"],
  trimPrices: ["2000–2300", "2400–3000"],
};

function NumberField({
  name,
  label,
  value,
  change,
  percent = false,
  compact = false,
}: {
  name: string;
  label: string;
  value: number;
  change: (amount: number) => void;
  percent?: boolean;
  compact?: boolean;
}) {
  const factor = percent ? 100 : 1;
  const max = percent ? 1000 : 10_000_000;
  const invalid = !Number.isFinite(value) || value < 0 || value * factor > max;
  return (
    <div className="min-w-0">
      <Label className={compact ? "sr-only" : "leading-snug"} htmlFor={`pocket-${name}`}>
        {label}
      </Label>
      <Input
        id={`pocket-${name}`}
        type="number"
        inputMode="decimal"
        className={compact ? "min-w-0 px-1.5" : "mt-1.5"}
        min={0}
        max={max}
        step={percent ? 0.1 : 0.01}
        aria-invalid={invalid}
        value={Number.isFinite(value) ? Number((value * factor).toFixed(6)) : ""}
        onChange={(e) => change(e.currentTarget.valueAsNumber / factor)}
      />
      {invalid && (
        <p className="mt-1 text-xs text-destructive">
          {percent ? "От 0 до 1000%" : "От 0 до 10 млн ₽"}
        </p>
      )}
    </div>
  );
}

function SizeSelect({
  name,
  label,
  options,
  value,
  change,
  nullable = false,
}: {
  name: string;
  label: string;
  options: number[];
  value: number | null;
  change: (size: number) => void;
  nullable?: boolean;
}) {
  return (
    <div className="min-w-0">
      <Label className="leading-snug" htmlFor={`pocket-${name}`}>
        {label}
      </Label>
      <select
        id={`pocket-${name}`}
        className={selectClass}
        value={value ?? ""}
        onChange={(e) => change(Number(e.target.value))}
      >
        {nullable && <option value="">Всегда по выбору</option>}
        {options.map((v) => (
          <option key={v} value={v}>
            {v} мм
          </option>
        ))}
      </select>
    </div>
  );
}

function Preview({ settings, pricing }: { settings: PocketSettings; pricing: PricingConfig }) {
  const [count, setCount] = useState<1 | 2>(1);
  const [w, setWidth] = useState(800);
  const [h, setHeight] = useState(2100);
  const initial = initialPocketSelection(settings, pricing);
  const width = settings.widths.includes(w) ? w : initial.width;
  const height = settings.heights.includes(h) ? h : initial.height;
  const glasses = pocketGlasses(pricing, height);
  const glass = glasses.find((g) => g.id === initial.glassId) ?? glasses[0];
  const closers = allowedCloserCounts(settings, width).at(-1) ?? 0;
  const result = calculatePocket(
    {
      ...initial,
      count,
      width,
      height,
      mode: glass ? "full" : "frame",
      glassId: glass?.id ?? "",
      handleCount: count,
      handlePositions: count === 2 ? [[], []] : [[]],
      trim: "black",
      push: true,
      closers,
    },
    settings,
    pricing,
  );

  return (
    <>
      <div className="min-h-0 space-y-3 xl:overflow-y-auto xl:pr-1">
        <Label htmlFor="pocket-preview-count">Вариант для проверки</Label>
        <select
          id="pocket-preview-count"
          className={selectClass}
          value={count}
          onChange={(e) => setCount(e.target.value === "2" ? 2 : 1)}
        >
          <option value={1}>Одностворчатый</option>
          <option value={2}>Двустворчатый</option>
        </select>
        <div className="grid grid-cols-2 gap-2">
          <SizeSelect
            name="preview-width"
            label="Ширина"
            options={settings.widths}
            value={width}
            change={setWidth}
          />
          <SizeSelect
            name="preview-height"
            label="Высота"
            options={settings.heights}
            value={height}
            change={setHeight}
          />
        </div>
        {glass ? (
          <p className={hint}>{glass.name}, BR ALP 01, по одной ручке на створку.</p>
        ) : (
          <p className={hint}>Нет стекла для этой высоты. Показана стоимость пенала без створок.</p>
        )}
        <p className={hint}>
          Обрамление, K-PUSH и максимально допустимое число доводчиков. Кронштейны включены только
          при обязательной установке.
        </p>
        {result.errors.length ? (
          <p className="text-sm text-destructive">{result.errors.join(" ")}</p>
        ) : (
          <div className="divide-y divide-border text-sm">
            {result.items.map((item) => (
              <div key={item.key} className="flex justify-between gap-3 py-2">
                <span>{item.label}</span>
                <span className="shrink-0 tabular-nums">{formatRub(item.wholesale)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {!result.errors.length && (
        <div className="shrink-0 space-y-1 rounded-xl bg-muted p-3 font-semibold tabular-nums">
          <div className="flex flex-wrap justify-between gap-1">
            ОПТ <span id="pocket-preview-wholesale">{formatRub(result.wholesale)}</span>
          </div>
          <div className="flex flex-wrap justify-between gap-1">
            РРЦ <span id="pocket-preview-retail">{formatRub(result.retail)}</span>
          </div>
        </div>
      )}
    </>
  );
}

export function PocketEditor({ settings, pricing, onSave, pending, success, error }: Props) {
  const [draft, setDraft] = useState(settings);
  useEffect(() => setDraft(settings), [settings]);
  const checked = pocketSettingsSchema.safeParse(draft);
  const dirty = JSON.stringify(settings) !== JSON.stringify(draft);
  const issue = checked.error?.issues[0];
  const validation =
    issue &&
    (issue.code === "custom" || issue.path[0] === "widths" || issue.path[0] === "heights"
      ? issue.message
      : "Проверьте отмеченные поля с ценами и наценками.");

  function set<K extends keyof PocketSettings>(key: K, value: PocketSettings[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
  }

  function toggle(
    key: "doubleBase" | "doublePush" | "doubleClosers" | "doubleBrackets",
    label: string,
  ) {
    return (
      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
        <input
          id={`pocket-${key}`}
          type="checkbox"
          checked={draft[key]}
          className="mt-0.5 size-5 shrink-0 accent-primary"
          onChange={(e) => set(key, e.target.checked)}
        />
        {label}
      </label>
    );
  }

  function dimensions(key: "widths" | "heights", label: string, options: number[]) {
    const sizes = draft[key];
    return (
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{label}</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((n) => {
            const enabled = sizes.includes(n);
            return (
              <label key={n} className="cursor-pointer">
                <input
                  className="peer sr-only"
                  type="checkbox"
                  id={`pocket-${key}-${n}`}
                  checked={enabled}
                  onChange={() =>
                    set(
                      key,
                      enabled ? sizes.filter((v) => v !== n) : [...sizes, n].sort((a, b) => a - b),
                    )
                  }
                />
                <span className="inline-flex h-10 min-w-[4.75rem] items-center justify-center gap-1 rounded-xl border border-input px-2 text-sm tabular-nums peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                  {enabled && <Check className="size-3.5" aria-hidden />} {n}
                </span>
              </label>
            );
          })}
        </div>
        {!sizes.length && (
          <p className="mt-2 text-sm text-destructive">Оставьте хотя бы один размер.</p>
        )}
      </fieldset>
    );
  }

  function tariffs(key: keyof typeof bands, title: string) {
    return (
      <div>
        <h3 className="mb-3 font-semibold">{title}</h3>
        <div className="grid grid-cols-[0.95fr_1fr_1fr] items-center gap-2 text-sm">
          <span className="text-xs text-muted-foreground">Высота, мм</span>
          <span className="text-xs text-muted-foreground">1 створка, ₽</span>
          <span className="text-xs text-muted-foreground">2 створки, ₽</span>
          {bands[key].map((range, i) => (
            <div className="contents" key={range}>
              <span className="text-xs tabular-nums sm:text-sm">{range}</span>
              {(["single", "double"] as const).map((variant) => (
                <NumberField
                  key={variant}
                  compact
                  name={`${key}-${variant}-${i}`}
                  label={`${title}, ${variant === "single" ? "1 створка" : "2 створки"}, ${range} мм, ₽`}
                  value={draft[key][variant][i]}
                  change={(v) => {
                    const next = structuredClone(draft[key]);
                    next[variant][i] = v;
                    set(key, next);
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <fieldset disabled={pending} className="min-w-0 space-y-5">
        <section className={card}>
          <h2 className="text-xl font-semibold">Система «Пенал»</h2>
          <p className={hint}>
            Цены указаны для дилеров. Стекло, модели и ручки берутся из общего прайса. Настройки на
            этой странице действуют только для пенала.
          </p>
          <NumberField
            name="basePrice"
            label="Базовая цена створки, ₽"
            value={draft.basePrice}
            change={(v) => set("basePrice", v)}
          />
          {toggle("doubleBase", "В двойном комплекте брать базовую цену за каждую створку")}
          <div className="grid items-end gap-4 sm:grid-cols-2">
            <NumberField
              name="leafMarkup"
              label="Наценка РРЦ на створки, %"
              value={draft.leafMarkup}
              percent
              change={(v) => set("leafMarkup", v)}
            />
            <NumberField
              name="frameMarkup"
              label="Наценка РРЦ на пенал с комплектующими, %"
              value={draft.frameMarkup}
              percent
              change={(v) => set("frameMarkup", v)}
            />
            <SizeSelect
              name="standardHeight"
              label="Стандартная высота до"
              options={POCKET_HEIGHTS}
              value={draft.standardHeight}
              change={(v) => set("standardHeight", v)}
            />
            <NumberField
              name="nonStandardMarkup"
              label="Наценка за нестандарт, %"
              value={draft.nonStandardMarkup}
              percent
              change={(v) => set("nonStandardMarkup", v)}
            />
          </div>
          <p className={hint}>
            Если створка выше {draft.standardHeight} мм, доплата за нестандарт увеличивает только
            стоимость стекла. Розничная наценка применяется после этой доплаты.
          </p>
        </section>
        <section className={card}>
          <h2 className="text-xl font-semibold">Размеры одной створки</h2>
          <p className={hint}>Отметьте доступные размеры. Для двух створок задаётся один размер.</p>
          {dimensions("widths", "Ширина, мм", POCKET_WIDTHS)}
          {dimensions("heights", "Высота, мм", POCKET_HEIGHTS)}
        </section>
        <section className={card}>
          <h2 className="text-xl font-semibold">Пенал и обрамление</h2>
          <p className={hint}>
            В каждой ячейке укажите цену за весь комплект. Для двойного пенала в цену уже входят оба
            каркаса.
          </p>
          {tariffs("framePrices", "Пенал")}
          {tariffs("trimPrices", "Профиль обрамления")}
          <p className={hint}>
            Цена обрамления одинакова для всех цветов. Кронштейны оплачиваются отдельно.
          </p>
        </section>
        <section className={card}>
          <h2 className="text-xl font-semibold">Комплектующие</h2>
          <div className="grid items-end gap-4 sm:grid-cols-2">
            <NumberField
              name="pushPrice"
              label="Толкатель K-PUSH, ₽"
              value={draft.pushPrice}
              change={(v) => set("pushPrice", v)}
            />
            <NumberField
              name="bracketPrice"
              label="Комплект кронштейнов, ₽"
              value={draft.bracketPrice}
              change={(v) => set("bracketPrice", v)}
            />
            <NumberField
              name="closerPrices-0"
              label="Один доводчик, ₽"
              value={draft.closerPrices[0]}
              change={(v) => set("closerPrices", [v, draft.closerPrices[1]])}
            />
            <NumberField
              name="closerPrices-1"
              label="Два доводчика вместе, ₽"
              value={draft.closerPrices[1]}
              change={(v) => set("closerPrices", [draft.closerPrices[0], v])}
            />
            <SizeSelect
              name="oneCloserMinWidth"
              label="Один доводчик при ширине от"
              options={POCKET_WIDTHS}
              value={draft.oneCloserMinWidth}
              change={(v) => set("oneCloserMinWidth", v)}
            />
            <SizeSelect
              name="twoClosersMinWidth"
              label="Два доводчика при ширине от"
              options={POCKET_WIDTHS}
              value={draft.twoClosersMinWidth}
              change={(v) => set("twoClosersMinWidth", v)}
            />
          </div>
          <SizeSelect
            name="bracketFrom"
            label="Кронштейны обязательны при высоте от"
            options={POCKET_HEIGHTS}
            nullable
            value={draft.bracketFrom}
            change={(v) => set("bracketFrom", v || null)}
          />
          <p className={hint}>
            {draft.bracketFrom === null
              ? "Кронштейны можно добавить при любой высоте створки."
              : "Ниже выбранной высоты покупатель может сам добавить кронштейны."}
          </p>
          <h3 className="font-semibold">Двустворчатый пенал</h3>
          <p className={hint}>
            Отметьте позиции, которые нужны на каждую сторону. Для остальных выбранное количество
            относится ко всему пеналу.
          </p>
          {toggle("doublePush", "K-PUSH на каждую сторону")}
          {toggle("doubleClosers", "Выбранное количество доводчиков на каждую сторону")}
          {toggle("doubleBrackets", "Комплект кронштейнов на каждый каркас")}
        </section>
      </fieldset>
      <aside className="min-w-0 xl:sticky xl:top-28">
        <section className={`${card} xl:flex xl:max-h-[max(28rem,calc(100dvh-8rem))] xl:flex-col`}>
          <h2 className="text-xl font-semibold">Проверка расчёта</h2>
          {checked.success && <Preview settings={checked.data} pricing={pricing} />}
          {validation && (
            <p role="alert" className="text-sm text-destructive">
              {validation}
            </p>
          )}
          {error && (
            <p role="alert" className="break-words text-sm text-destructive">
              {error}
            </p>
          )}
          {success && !dirty && !pending && !error && (
            <p role="status" className="text-sm">
              Настройки пенала сохранены и применены на сайте.
            </p>
          )}
          <Button
            id="pocket-save"
            type="button"
            className="w-full shrink-0"
            disabled={!dirty || !checked.success || pending}
            onClick={() => {
              if (checked.success) onSave(checked.data);
            }}
          >
            {pending ? "Сохраняем…" : "Сохранить и применить"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full shrink-0"
            disabled={!dirty || pending}
            onClick={() => setDraft(settings)}
          >
            Отменить правки
          </Button>
        </section>
      </aside>
    </div>
  );
}

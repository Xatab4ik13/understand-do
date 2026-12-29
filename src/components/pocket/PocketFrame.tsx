import { useState, type ReactNode } from "react";
import { ZoomIn } from "lucide-react";
import { Lightbox, type LightboxImage } from "@/components/Lightbox";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { formatRub } from "@/lib/configurator/calculate";
import {
  allowedCloserCounts,
  calculatePocket,
  isBracketRequired,
  POCKET_FRAME_INCLUDES,
  POCKET_TRIMS,
  type PocketItem,
  type PocketSelection,
} from "@/lib/configurator/pocket";
import { cn } from "@/lib/utils";
import type { PocketControls } from "./PocketConfigurator";

const colors = { black: "bg-neutral-900", white: "bg-white", grey: "bg-neutral-400" };

function Accessory({
  name,
  image,
  price,
  description,
  control,
  children,
}: {
  name: string;
  image: string;
  price?: string;
  description: string;
  control?: ReactNode;
  children?: ReactNode;
}) {
  const [preview, setPreview] = useState<LightboxImage>(null);
  const src = `/img/pocket/${image}.webp`;
  return (
    <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-start gap-3 border-t py-5 last:pb-0 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-x-5">
      <button
        type="button"
        aria-label={`Увеличить изображение «${name}»`}
        className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-xl border bg-white p-1"
        onClick={() => setPreview({ src, alt: name })}
      >
        <img src={src} alt="" className="h-full w-full object-contain" loading="lazy" />
        <ZoomIn
          aria-hidden
          className="absolute right-0.5 bottom-0.5 size-5 rounded-full bg-white/90 p-1 text-neutral-800"
        />
      </button>
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="wrap-anywhere font-medium">{name}</h3>
            {price && <span className="mt-1 block text-sm font-medium tabular-nums">{price}</span>}
          </div>
          {control}
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {children && (
        <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2">{children}</div>
      )}
      {preview && <Lightbox image={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}

export function PocketFrame({ s, settings, pricing, isDealer, change }: PocketControls) {
  const [lastColor, setLastColor] = useState<keyof typeof colors>(
    s.trim === "none" ? "black" : s.trim,
  );
  const mandatory = isBracketRequired(settings, s.height);
  const allowed = allowedCloserCounts(settings, s.width);

  // Preview prices for available extras with the same quantity rules used by the quote.
  const preview = (closers: PocketSelection["closers"]) =>
    calculatePocket(
      { ...s, mode: "frame", trim: "black", push: true, brackets: true, closers },
      settings,
      pricing,
    );
  const options = preview(0);
  function amount(key: PocketItem["key"], source = options) {
    const item = source.items.find((i) => i.key === key);
    return item ? formatRub(isDealer ? item.wholesale : item.retail) : "—";
  }

  return (
    <Card id="pocket-frame" className="p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-semibold">Пенал</h2>
        <span className="font-semibold tabular-nums">{amount("frame")}</span>
      </div>
      <p className="mt-2 mb-5 text-sm leading-relaxed text-muted-foreground">
        {POCKET_FRAME_INCLUDES}
      </p>

      <Accessory
        name="Обрамление"
        image="trim"
        price={amount("trim")}
        description="Профиль У-1, верхний декоративный профиль, щёточный уплотнитель, притворная планка и П-образный нижний профиль. Весь комплект в одном цвете."
        control={
          <Switch
            id="pocket-trim"
            aria-label="Обрамление"
            checked={s.trim !== "none"}
            onCheckedChange={(on) => change({ trim: on ? lastColor : "none" })}
          />
        }
      >
        {s.trim !== "none" && (
          <div role="group" aria-label="Цвет обрамления" className="flex flex-wrap gap-2">
            {(["black", "white", "grey"] as const).map((trim) => (
              <button
                key={trim}
                id={`pocket-trim-${trim}`}
                type="button"
                onClick={() => {
                  setLastColor(trim);
                  change({ trim });
                }}
                aria-pressed={s.trim === trim}
                className={cn(
                  "flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-2 text-xs transition-colors sm:px-3 sm:text-sm",
                  s.trim === trim
                    ? "border-primary ring-2 ring-primary/15"
                    : "hover:border-primary/50",
                )}
              >
                <span className={cn("size-3.5 rounded-full border", colors[trim])} aria-hidden />
                {POCKET_TRIMS[trim]}
              </button>
            ))}
          </div>
        )}
      </Accessory>
      <Accessory
        name="K-PUSH"
        image="push"
        price={amount("push")}
        description="Нажмите на торец створки, и толкатель выдвинет её из ниши."
        control={
          <Switch
            id="pocket-push"
            aria-label="K-PUSH"
            checked={s.push}
            onCheckedChange={(push) => change({ push })}
          />
        }
      />
      <Accessory
        name="Доводчики"
        image="closer"
        description="Один доводчик плавно закрывает створку. Второй смягчает открывание."
      >
        <fieldset>
          <legend className="mb-2 text-xs text-muted-foreground">
            {s.count === 1
              ? "Количество на створку"
              : settings.doubleClosers
                ? "Количество на створку · цена за обе створки"
                : "Количество на весь пенал"}
          </legend>
          <div className="grid grid-cols-3 gap-2">
            {([0, 1, 2] as const).map((n) => {
              const available = allowed.includes(n);
              const minWidth = n === 1 ? settings.oneCloserMinWidth : settings.twoClosersMinWidth;
              return (
                <button
                  key={n}
                  id={`pocket-closer-${n}`}
                  type="button"
                  aria-pressed={s.closers === n}
                  disabled={!available}
                  onClick={() => change({ closers: n })}
                  className={cn(
                    "min-h-14 cursor-pointer rounded-xl border px-1 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground",
                    s.closers === n
                      ? "border-primary ring-2 ring-primary/15"
                      : "enabled:hover:border-primary/50",
                  )}
                >
                  {n === 0 ? "Без" : `${n} шт.`}
                  {n !== 0 && (
                    <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                      {available ? amount("closers", preview(n)) : `от ${minWidth} мм`}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>
      </Accessory>
      <Accessory
        name="Комплект кронштейнов"
        image="brackets"
        price={amount("brackets")}
        description={
          mandatory
            ? `При высоте створки от ${settings.bracketFrom} мм комплект обязателен. Он уже включён в расчёт.`
            : "Кронштейны позволяют увеличить высоту каркаса для створок до 3000 мм."
        }
        control={
          <Switch
            id="pocket-brackets"
            aria-label="Комплект кронштейнов"
            checked={mandatory || s.brackets}
            disabled={mandatory}
            onCheckedChange={(brackets) => change({ brackets })}
          />
        }
      />
    </Card>
  );
}

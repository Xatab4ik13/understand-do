import { PartitionProjection } from "@/components/configurator/PartitionProjection";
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
import { PARTITION_MODELS } from "@/lib/configurator/models";
import { pocketGlasses, pocketMaxHandles } from "@/lib/configurator/pocket";
import { PROFILES } from "@/lib/configurator/profiles";
import { getPartitionType } from "@/lib/configurator/types";
import { cn } from "@/lib/utils";
import type { PocketControls } from "./PocketConfigurator";

export function PocketLeaf({
  s,
  settings,
  pricing,
  isDealer,
  change,
  totalSqm,
}: PocketControls & { totalSqm: number }) {
  const glasses = pocketGlasses(pricing, s.height);
  const glass = glasses.find((g) => g.id === s.glassId);
  const price = (amount: number) =>
    formatRub(isDealer ? amount : amount * (1 + settings.leafMarkup));
  const marked = s.handlePositions.flat().length;
  const handleOptions = Array.from({ length: pocketMaxHandles(s.count) + 1 }, (_, n) => n);
  function togglePosition(index: number, position: number) {
    const handlePositions = s.handlePositions.map((values, i) => {
      if (index !== i) return values;
      return values.includes(position)
        ? values.filter((v) => v !== position)
        : [...values, position].sort();
    });
    change({ handlePositions });
  }

  return (
    <Card id="pocket-leaf" className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-semibold">
          {s.count === 1 ? "Створка" : "Створки"}
        </h2>
        <span className="text-sm text-muted-foreground">
          Общая площадь {totalSqm.toLocaleString("ru-RU")} м²
        </span>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="pocket-glass">Стекло</Label>
          <Select
            value={glass?.id ?? ""}
            onValueChange={(glassId) => change({ glassId })}
            disabled={!glasses.length}
          >
            <SelectTrigger id="pocket-glass" aria-invalid={!glass} className="[&>span]:truncate">
              <SelectValue placeholder="Выберите стекло">{glass?.name}</SelectValue>
            </SelectTrigger>
            <SelectContent className="max-w-[calc(100vw-2rem)]">
              {glasses.map((g) => (
                <SelectItem key={g.id} value={g.id} className="min-h-10 wrap-anywhere">
                  {g.name} — {price(pricing.glassPrices[g.id])}/м²
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!glass && (
            <p role="alert" className="text-sm text-destructive">
              {glasses.length
                ? "Выберите другое стекло для этой высоты."
                : "Нет подходящего стекла. Уменьшите высоту створки."}
            </p>
          )}
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="pocket-profile">Цвет профиля</Label>
          <Select value={s.profileId} onValueChange={(profileId) => change({ profileId })}>
            <SelectTrigger id="pocket-profile" className="[&>span]:truncate">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-w-[calc(100vw-2rem)]">
              {PROFILES.map((profile) => (
                <SelectItem key={profile.id} value={profile.id} className="min-h-10">
                  {profile.code} — {profile.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <fieldset className="min-w-0">
        <legend className="text-sm font-medium">Модель и доплата за одну створку</legend>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {PARTITION_MODELS.map((model) => {
            const cost = pricing.modelPrices[model.id];
            return (
              <button
                type="button"
                id={`pocket-model-${model.id}`}
                key={model.id}
                onClick={() => change({ modelId: model.id })}
                aria-pressed={s.modelId === model.id}
                className={cn(
                  "min-w-0 cursor-pointer overflow-hidden rounded-xl border text-left text-xs transition-colors",
                  s.modelId === model.id
                    ? "border-primary ring-2 ring-primary/15"
                    : "hover:border-primary/50",
                )}
              >
                <img
                  src={model.image}
                  alt=""
                  loading="lazy"
                  className="h-24 w-full object-contain p-1 sm:h-28"
                />
                <span className="block border-t px-2 py-2 font-medium">
                  {model.code}
                  <span className="mt-1 block text-muted-foreground">
                    {cost ? "+" + price(cost) : "Базовая"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 items-start gap-5 border-t pt-5 sm:grid-cols-2">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pocket-handles">Количество ручек</Label>
            <Select
              value={String(s.handleCount)}
              onValueChange={(value) => change({ handleCount: Number(value) })}
            >
              <SelectTrigger id="pocket-handles">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {handleOptions.map((n) => (
                  <SelectItem key={n} value={String(n)} className="min-h-10">
                    {n === 0
                      ? "Без ручек"
                      : `${n} ${n === 1 ? "ручка" : "ручки"} — ${price(n * pricing.handlePrice)}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {s.handleCount > 0 && (
            <fieldset className="min-w-0">
              <legend className="text-sm font-medium">Расположение ручек</legend>
              <div className="mt-3 flex flex-wrap gap-3">
                {s.handlePositions.map((positions, i) => (
                  <div key={i} className="rounded-xl bg-muted p-2">
                    {s.count > 1 && <p className="mb-2 text-center text-xs">Створка {i + 1}</p>}
                    <div className="grid grid-cols-2 gap-1.5">
                      {[2, 3, 1, 4].map((pos) => {
                        const selected = positions.includes(pos);
                        return (
                          <button
                            key={pos}
                            type="button"
                            title={`Позиция ${pos}`}
                            aria-label={`Створка ${i + 1}, позиция ${pos}`}
                            aria-pressed={selected}
                            disabled={!selected && marked === s.handleCount}
                            onClick={() => togglePosition(i, pos)}
                            className={cn(
                              "size-10 cursor-pointer rounded-lg text-sm font-medium transition-colors disabled:cursor-default disabled:opacity-50",
                              selected
                                ? "bg-primary text-primary-foreground"
                                : "bg-card hover:bg-accent",
                            )}
                          >
                            {pos}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground" role="status">
                {!marked
                  ? "Отметьте позиции на схеме или оставьте их пустыми."
                  : marked === s.handleCount
                    ? "Снимите отметку, чтобы перенести ручку."
                    : `Отмечено ${marked} из ${s.handleCount}. Укажите остальные позиции или снимите все отметки.`}
              </p>
            </fieldset>
          )}
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-medium">Проекция</h3>
          <div className="mx-auto mt-2 max-w-xs [&_svg]:max-h-80">
            <PartitionProjection
              type={getPartitionType(s.count === 1 ? "type-1" : "type-2")!}
              openingHeight={s.height}
              openingWidth={s.width * s.count}
              sashWidth={s.width}
              sashHeight={s.height}
              glassName={glass?.name ?? ""}
              profileId={s.profileId}
              modelId={s.modelId}
              openings={s.count === 1 ? ["Левое"] : ["Левое", "Правое"]}
              handlePositions={s.handlePositions}
            />
          </div>
        </div>
      </div>
    </Card>
  );
}

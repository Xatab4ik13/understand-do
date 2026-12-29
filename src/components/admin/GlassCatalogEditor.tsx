import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  activeGlasses,
  MAX_GLASS_COUNT,
  MIN_GLASS_HEIGHT,
  type CatalogGlass,
  type PricingConfig,
} from "@/lib/configurator/pricingConfig";
import { NONSTANDARD_SASH } from "@/lib/configurator/types";

interface GlassCatalogEditorProps {
  draft: PricingConfig;
  error?: string;
  onChange: (next: PricingConfig) => void;
  onPreview: (id: string) => void;
}

export function GlassCatalogEditor({ draft, error, onChange, onPreview }: GlassCatalogEditorProps) {
  const { glassCatalog, glassPrices } = draft;
  const activeCount = activeGlasses(draft).length;
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState("");
  const query = search.trim().toLocaleLowerCase("ru-RU");
  // Keep the row on screen while renaming it, even if it no longer matches.
  const visible = glassCatalog.filter(
    (g) => g.id === editingId || g.name.toLocaleLowerCase("ru-RU").includes(query),
  );

  function add() {
    const id = `g-${crypto.randomUUID()}`;
    setSearch("");
    setEditingId(id);
    onChange({
      ...draft,
      glassCatalog: [{ id, name: "", active: true }, ...glassCatalog],
      glassPrices: { ...glassPrices, [id]: Number.NaN },
    });
    onPreview(id);
  }

  function edit(id: string, patch: Partial<Omit<CatalogGlass, "id">>) {
    onChange({
      ...draft,
      glassCatalog: glassCatalog.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    });
  }

  function remove(glass: CatalogGlass) {
    if (
      !window.confirm(
        `Удалить «${glass.name.trim() || "Новое стекло"}» вместе с ценой? Изменение вступит в силу после сохранения прайса.`,
      )
    )
      return;
    const prices = { ...glassPrices };
    delete prices[glass.id];
    onChange({
      ...draft,
      glassCatalog: glassCatalog.filter((g) => g.id !== glass.id),
      glassPrices: prices,
    });
  }

  return (
    <section
      id="glass-catalog"
      className="scroll-mt-28 rounded-2xl border border-border bg-card p-5 md:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Стёкла</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            В конфигураторе {activeCount} из {glassCatalog.length}
          </p>
        </div>
        <Button
          id="add-glass"
          type="button"
          disabled={glassCatalog.length >= MAX_GLASS_COUNT}
          onClick={add}
        >
          <Plus aria-hidden /> Добавить стекло
        </Button>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        Укажите оптовую цену за м² и при необходимости ограничьте высоту створки. Без отдельного
        ограничения действует общий предел {NONSTANDARD_SASH.maxHeight} мм. Снимите отметку «В
        конфигураторе», чтобы временно скрыть стекло и сохранить цену.
      </p>
      {activeCount === 1 && (
        <p className="mt-2 text-sm">Для расчёта нужно оставить хотя бы одно доступное стекло.</p>
      )}
      {glassCatalog.length >= MAX_GLASS_COUNT && (
        <p className="mt-2 text-sm">В каталоге может быть до {MAX_GLASS_COUNT} позиций.</p>
      )}
      <Input
        className="my-4"
        type="search"
        aria-label="Поиск стекла"
        placeholder="Найти стекло по названию"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setEditingId("");
        }}
      />
      {error && <p className="break-words text-sm text-destructive">{error}</p>}
      {visible.length === 0 && <p className="text-sm text-muted-foreground">Нет совпадений</p>}
      <div className="max-h-[min(65dvh,38rem)] divide-y divide-border overflow-y-auto px-1 pr-3">
        {visible.map((g) => {
          const lastActive = activeCount === 1 && g.active;
          const amount = glassPrices[g.id];
          return (
            <div key={g.id} data-glass-id={g.id} className="space-y-3 py-5">
              <div>
                <Label htmlFor={`glass-name-${g.id}`}>Название стекла</Label>
                <Input
                  id={`glass-name-${g.id}`}
                  className="mt-1.5"
                  value={g.name}
                  autoFocus={g.id === editingId && !g.name}
                  maxLength={120}
                  placeholder="Например, Стекло Мору 8 мм"
                  required
                  onFocus={() => setEditingId(g.id)}
                  onChange={(e) => edit(g.id, { name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 items-end gap-3">
                <div>
                  <Label htmlFor={`glassPrices-${g.id}`}>Цена, ₽/м²</Label>
                  <Input
                    id={`glassPrices-${g.id}`}
                    className="mt-1.5"
                    type="number"
                    min={0}
                    max={10000000}
                    step="0.01"
                    value={Number.isFinite(amount) ? amount : ""}
                    required
                    onChange={(e) =>
                      onChange({
                        ...draft,
                        glassPrices: { ...glassPrices, [g.id]: e.currentTarget.valueAsNumber },
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={`glass-height-${g.id}`}>Макс. высота, мм</Label>
                  <Input
                    id={`glass-height-${g.id}`}
                    className="mt-1.5"
                    type="number"
                    min={MIN_GLASS_HEIGHT}
                    max={NONSTANDARD_SASH.maxHeight}
                    step="1"
                    placeholder={String(NONSTANDARD_SASH.maxHeight)}
                    value={g.maxHeight ?? ""}
                    onChange={(e) =>
                      edit(g.id, {
                        maxHeight:
                          e.target.value === "" ? undefined : e.currentTarget.valueAsNumber,
                      })
                    }
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    id={`glass-active-${g.id}`}
                    className="size-4 accent-primary"
                    type="checkbox"
                    checked={g.active}
                    disabled={lastActive}
                    onChange={(e) => edit(g.id, { active: e.target.checked })}
                  />
                  В конфигураторе
                </label>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!g.active}
                    onClick={() => {
                      onPreview(g.id);
                      document.getElementById("price-preview")?.scrollIntoView({ block: "start" });
                    }}
                  >
                    Проверить
                  </Button>
                  <Button
                    type="button"
                    id={`glass-delete-${g.id}`}
                    size="icon"
                    variant="ghost"
                    className="text-destructive"
                    aria-label={`Удалить стекло «${g.name || "без названия"}»`}
                    title={lastActive ? "Оставьте хотя бы одно доступное стекло" : "Удалить стекло"}
                    disabled={lastActive}
                    onClick={() => remove(g)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

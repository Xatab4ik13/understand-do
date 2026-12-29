import { z } from "zod";
import { formatRub } from "./calculate";
import { PARTITION_MODELS } from "./models";
import { PROFILES } from "./profiles";
import type { PricingConfig } from "./pricingConfig";
import {
  calculatePocket,
  POCKET_MODES,
  POCKET_TRIMS,
  pocketSelectionSchema,
  type PocketSettings,
} from "./pocket";
import type { DealerIdentity } from "../dealerIdentity";

export const pocketOrderSchema = z
  .object({
    selection: pocketSelectionSchema,
    revision: z.number().int().nonnegative(),
    pocketRevision: z.number().int().nonnegative(),
  })
  .strict();
export type PocketOrder = z.infer<typeof pocketOrderSchema>;
type Line = { label: string; value: string };
export type PocketQuote = {
  title: string;
  dealer: DealerIdentity | null;
  details: Line[];
  prices: Line[];
  total: string;
  totalLabel: string;
  model: { code: string; image: string } | null;
  frameImage: string | null;
  glass: string;
};
type PriceList = {
  pricing: PricingConfig;
  pocket: PocketSettings;
  revision: number;
  pocketRevision: number;
};

export function buildPocketQuote(
  input: PocketOrder,
  list: PriceList,
  dealer: DealerIdentity | null,
): { ok: true; quote: PocketQuote } | { ok: false; error: string } {
  if (input.revision !== list.revision || input.pocketRevision !== list.pocketRevision)
    return { ok: false, error: "Прайс изменился. Закройте окно и проверьте обновлённую цену." };
  const s = input.selection;
  const result = calculatePocket(s, list.pocket, list.pricing);
  if (result.errors.length) return { ok: false, error: result.errors[0] };
  const dimension = (width: number, height: number) => `${width} × ${height} мм`;
  const details: Line[] = [
    { label: "Количество створок", value: String(s.count) },
    { label: "Створка (Ш × В)", value: dimension(s.width, s.height) },
  ];
  let glass = "";
  let model: PocketQuote["model"] = null;
  if (result.hasLeaf) {
    const selected = PARTITION_MODELS.find((m) => m.id === s.modelId)!;
    model = { code: selected.code, image: selected.image };
    const profile = PROFILES.find((p) => p.id === s.profileId)!;
    glass = list.pricing.glassCatalog.find((g) => g.id === s.glassId)!.name;
    details.push(
      { label: "Общая площадь стекла", value: result.totalSqm.toLocaleString("ru-RU") + " м²" },
      { label: "Стекло", value: glass },
      { label: "Цвет профиля", value: `${profile.code} · ${profile.name}` },
      { label: "Модель", value: model.code },
      { label: "Ручки", value: s.handleCount ? `${s.handleCount} шт.` : "Без ручек" },
    );
    if (s.handleCount)
      details.push({
        label: "Позиции ручек",
        value: s.handlePositions
          .map((p, i) => `Створка ${i + 1} — ${p.join(", ") || "не указаны"}`)
          .join(" · "),
      });
  }
  if (result.hasFrame)
    details.push(
      { label: "Каркас (Ш × В)", value: dimension(result.frameWidth, result.frameHeight) },
      { label: "Проём (Ш × В)", value: dimension(result.openingWidth, result.openingHeight) },
      { label: "Обрамление", value: POCKET_TRIMS[s.trim] },
      {
        label: "Толкатель K-PUSH",
        value: result.pushCount ? `${result.pushCount} шт.` : "Без толкателя",
      },
      {
        label: "Доводчики",
        value: result.closerCount ? `${result.closerCount} шт.` : "Без доводчиков",
      },
      {
        label: "Кронштейны",
        value: result.bracketCount ? `${result.bracketCount} компл.` : "Без кронштейнов",
      },
    );
  return {
    ok: true,
    quote: {
      title: `Система Пенал · ${POCKET_MODES[s.mode]}`,
      dealer,
      details,
      model,
      glass,
      frameImage: result.hasFrame
        ? s.count === 1
          ? "/img/pocket/single.webp"
          : "/img/pocket/double.webp"
        : null,
      prices: result.items.map((item) => ({
        label: item.label,
        value: formatRub(dealer ? item.wholesale : item.retail),
      })),
      total: formatRub(dealer ? result.wholesale : result.retail),
      totalLabel: dealer ? "Цена ОПТ" : "Стоимость",
    },
  };
}

export function pocketSummary(q: PocketQuote) {
  const lines = [q.title];
  if (q.dealer)
    lines.push(
      `Дилер: ${q.dealer.name}`,
      `Логин: ${q.dealer.login}`,
      `Почта: ${q.dealer.email || "не указана"}`,
    );
  return [
    ...lines,
    "",
    ...q.details.map(({ label, value }) => `${label}: ${value}`),
    "",
    ...q.prices.map(({ label, value }) => `${label}: ${value}`),
    "",
    `${q.totalLabel}: ${q.total}`,
  ].join("\n");
}

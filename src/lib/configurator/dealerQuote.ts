import { z } from "zod";
import type { DealerIdentity } from "../dealerIdentity";
import { calculate, formatMm, formatRub } from "./calculate";
import type { PricingConfig } from "./pricingConfig";
import { getPartitionType } from "./types";
import { SETS } from "./sets";
import { PROFILES } from "./profiles";
import { PARTITION_MODELS } from "./models";

const id = z.string().min(1).max(64);
const dimension = z.number().positive().max(10_000);
export const orderSchema = z
  .object({
    typeId: id,
    revision: z.number().int().nonnegative(),
    selections: z
      .object({
        openingHeight: dimension,
        openingWidth: dimension,
        glassId: id,
        profileId: id,
        modelId: id,
        setIds: z.array(id).max(4),
        openings: z.array(id).max(4),
        handleCount: z.number().int().min(0).max(4),
        handlePositions: z.array(z.array(z.number().int().min(1).max(4)).max(4)).max(4),
      })
      .strict(),
  })
  .strict();

export type OrderInput = z.infer<typeof orderSchema>;

export interface DealerQuote {
  dealer: DealerIdentity;
  title: string;
  glass: string;
  model: { code: string; image: string };
  sashHeight: number;
  sashWidth: number;
  details: { label: string; value: string }[];
  sashes: { system: string; opening: string; positions: string }[];
  wholesale: string;
}

export function buildDealerQuote(
  input: OrderInput,
  pricing: PricingConfig,
  dealer: DealerIdentity,
): { ok: true; quote: DealerQuote } | { ok: false; error: string } {
  const { selections: s } = input;
  const type = getPartitionType(input.typeId);
  const profile = PROFILES.find((p) => p.id === s.profileId);
  const model = PARTITION_MODELS.find((m) => m.id === s.modelId);
  const glass = pricing.glassCatalog.find((g) => g.id === s.glassId && g.active);
  if (!glass) return { ok: false, error: "Выберите доступное стекло." };
  if (
    !type ||
    !profile ||
    !model ||
    s.handleCount > type.maxHandleCount ||
    [s.setIds, s.openings, s.handlePositions].some((items) => items.length !== type.sashCount)
  )
    return { ok: false, error: "Проверьте комплектацию перегородки." };

  const result = calculate(type, s, pricing);
  if (result.errors.length) return { ok: false, error: result.errors[0] };
  for (const [i, sash] of type.sashes.entries()) {
    const positions = s.handlePositions[i];
    if (
      !sash.allowedSets.includes(s.setIds[i]) ||
      !sash.allowedOpenings.some((o) => o === s.openings[i]) ||
      (!sash.hasHandle && positions.length) ||
      new Set(positions).size !== positions.length
    )
      return { ok: false, error: `Проверьте настройки створки №${i + 1}.` };
    if (result.sashWidth < (SETS[s.setIds[i]].minSashWidth ?? 0))
      return { ok: false, error: `Для створки №${i + 1} нужна другая ширина или система.` };
  }
  const count = s.handlePositions.flat().length;
  if (count && count !== s.handleCount)
    return { ok: false, error: "Количество отмеченных позиций не совпадает с числом ручек." };

  const size = (height: number, width: number) => `${formatMm(height)} × ${formatMm(width)} мм`;
  return {
    ok: true,
    quote: {
      dealer,
      title: type.name,
      glass: glass.name,
      model: { code: model.code, image: model.image },
      sashHeight: result.sashHeight,
      sashWidth: result.sashWidth,
      details: [
        { label: "Проём (В × Ш)", value: size(s.openingHeight, s.openingWidth) },
        { label: "Створка (В × Ш)", value: size(result.sashHeight, result.sashWidth) },
        { label: "Общая площадь", value: result.totalSqm.toFixed(3).replace(".", ",") + " м²" },
        { label: "Стекло", value: glass.name },
        { label: "Профиль", value: `${profile.code} · ${profile.name}` },
        { label: "Модель", value: model.code },
        {
          label: "Ручки",
          value: s.handleCount
            ? `${s.handleCount} шт.${count ? "" : " · позиции не указаны"}`
            : "Без ручек",
        },
      ],
      sashes: s.setIds.map((id, i) => ({
        system: SETS[id].name,
        opening: s.openings[i],
        positions: s.handlePositions[i].join(", ") || "—",
      })),
      wholesale: formatRub(result.totalWithMarkup),
    },
  };
}

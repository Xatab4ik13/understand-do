import { z } from "zod";
import { PARTITION_MODELS } from "./models";
import { PROFILES } from "./profiles";
import { activeGlasses, type PricingConfig } from "./pricingConfig";

export const POCKET_WIDTHS = [600, 700, 800, 900, 1000, 1100, 1200];
export const POCKET_HEIGHTS = [2000, 2100, 2200, 2300, 2400, 2500, 2600, 2700, 2800, 2900, 3000];
export const POCKET_FRAME_INCLUDES =
  "Сборный металлический каркас, направляющий трек, ролики и заклёпки. В цене двустворчатого пенала учтены два комплекта.";
export const POCKET_MODES = {
  full: "Полный комплект",
  leaf: "Только створки",
  frame: "Только пенал",
};
export const POCKET_TRIMS = {
  none: "Без обрамления",
  black: "Чёрный",
  white: "Белый",
  grey: "Серый",
};

const price = z.number().finite().min(0).max(10_000_000);
const rate = z.number().finite().min(0).max(10);
const width = z.number().int().min(600).max(1200).multipleOf(100);
const height = z.number().int().min(2000).max(3000).multipleOf(100);
const sizes = (size: z.ZodNumber, title: string) =>
  z
    .array(size)
    .min(1, `Выберите хотя бы одно значение в поле «${title}»`)
    .refine(
      (values) => values.every((v, i) => i === 0 || v > values[i - 1]),
      "Размеры должны идти по возрастанию без повторов",
    );
const framePrices = z.tuple([price, price, price]);
const pair = z.tuple([price, price]);

export const pocketSettingsSchema = z
  .object({
    basePrice: price,
    leafMarkup: rate,
    frameMarkup: rate,
    nonStandardMarkup: rate,
    standardHeight: height,
    widths: sizes(width, "Ширина"),
    heights: sizes(height, "Высота"),
    framePrices: z.object({ single: framePrices, double: framePrices }).strict(),
    trimPrices: z.object({ single: pair, double: pair }).strict(),
    pushPrice: price,
    closerPrices: pair,
    bracketPrice: price,
    doubleBase: z.boolean(),
    doublePush: z.boolean(),
    doubleClosers: z.boolean(),
    doubleBrackets: z.boolean(),
    bracketFrom: height.nullable(),
    oneCloserMinWidth: width,
    twoClosersMinWidth: width,
  })
  .strict()
  .refine((v) => v.oneCloserMinWidth <= v.twoClosersMinWidth, {
    message: "Для двух доводчиков нужна ширина не меньше, чем для одного",
    path: ["twoClosersMinWidth"],
  });
export type PocketSettings = z.infer<typeof pocketSettingsSchema>;

export const DEFAULT_POCKET: PocketSettings = {
  basePrice: 12500,
  leafMarkup: 0.5,
  frameMarkup: 0.5,
  nonStandardMarkup: 0.3,
  standardHeight: 2500,
  widths: POCKET_WIDTHS.filter((w) => w <= 900),
  heights: [...POCKET_HEIGHTS],
  // The double prices already include both sides.
  framePrices: { single: [24156, 28670, 31598], double: [48312, 57340, 63196] },
  trimPrices: { single: [15128, 17141], double: [19276, 21777] },
  pushPrice: 2930,
  closerPrices: [4820, 7471],
  bracketPrice: 1700,
  doubleBase: true,
  doublePush: true,
  doubleClosers: true,
  doubleBrackets: true,
  bracketFrom: 3000,
  oneCloserMinWidth: 600,
  twoClosersMinWidth: 700,
};

const id = z.string().max(64);
export const pocketSelectionSchema = z
  .object({
    mode: z.enum(["full", "leaf", "frame"]),
    count: z.union([z.literal(1), z.literal(2)]),
    width,
    height,
    glassId: id,
    profileId: id,
    modelId: id,
    handleCount: z.number().int().min(0).max(4),
    handlePositions: z.array(z.array(z.number().int().min(1).max(4)).max(4)).max(2),
    trim: z.enum(["none", "black", "white", "grey"]),
    push: z.boolean(),
    closers: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    brackets: z.boolean(),
  })
  .strict();
export type PocketSelection = z.infer<typeof pocketSelectionSchema>;

export function pocketGlasses(pricing: PricingConfig, height: number) {
  return activeGlasses(pricing).filter((g) => g.maxHeight === undefined || height <= g.maxHeight);
}
export function pocketMaxHandles(count: 1 | 2) {
  return count * 2;
}
export function isBracketRequired(settings: PocketSettings, height: number) {
  return settings.bracketFrom !== null && height >= settings.bracketFrom;
}
export function allowedCloserCounts(settings: PocketSettings, width: number) {
  const counts: PocketSelection["closers"][] = [0];
  if (width >= settings.oneCloserMinWidth) counts.push(1);
  if (width >= settings.twoClosersMinWidth) counts.push(2);
  return counts;
}

export function initialPocketSelection(
  settings: PocketSettings,
  pricing: PricingConfig,
): PocketSelection {
  const preferredHeight = settings.heights.includes(2100) ? 2100 : settings.heights[0];
  const height = pocketGlasses(pricing, preferredHeight).length
    ? preferredHeight
    : settings.heights[0];
  const glasses = pocketGlasses(pricing, height);
  return {
    mode: "full",
    count: 1,
    width: settings.widths.includes(800) ? 800 : settings.widths[0],
    height,
    glassId: (glasses.find((g) => g.id === "g5") ?? glasses[0])?.id ?? "",
    profileId: PROFILES[0].id,
    modelId: PARTITION_MODELS[0].id,
    handleCount: 1,
    handlePositions: [[]],
    trim: "none",
    push: false,
    closers: 0,
    brackets: false,
  };
}

type PocketItemKey =
  | "base"
  | "glass"
  | "nonstandard"
  | "model"
  | "handles"
  | "frame"
  | "trim"
  | "push"
  | "closers"
  | "brackets";
export interface PocketItem {
  key: PocketItemKey;
  group: "leaf" | "frame";
  label: string;
  wholesale: number;
  retail: number;
}
export interface PocketResult {
  errors: string[];
  warnings: string[];
  totalSqm: number;
  frameWidth: number;
  frameHeight: number;
  openingWidth: number;
  openingHeight: number;
  hasLeaf: boolean;
  hasFrame: boolean;
  bracketCount: number;
  pushCount: number;
  closerCount: number;
  nonStandardMarkup: number;
  leafWholesale: number;
  leafRetail: number;
  frameWholesale: number;
  frameRetail: number;
  wholesale: number;
  retail: number;
  items: PocketItem[];
}

/** All dimensions are for one finished leaf, even for a double kit. */
export function calculatePocket(
  s: PocketSelection,
  settings: PocketSettings,
  pricing: PricingConfig,
): PocketResult {
  const hasLeaf = s.mode !== "frame";
  const hasFrame = s.mode !== "leaf";
  const double = s.count === 2;
  const required = hasFrame && isBracketRequired(settings, s.height);
  const units = (perSide: boolean) => (double && perSide ? 2 : 1);
  const closerKits = hasFrame && s.closers ? units(settings.doubleClosers) : 0;
  const result: PocketResult = {
    errors: [],
    warnings: [],
    hasLeaf,
    hasFrame,
    totalSqm: hasLeaf ? (s.width * s.height * s.count) / 1_000_000 : 0,
    frameWidth: 2 * s.count * s.width + (double ? 130 : 90),
    frameHeight: s.height + 75,
    openingWidth: 2 * s.count * s.width + (double ? 160 : 120),
    openingHeight: s.height + 95,
    bracketCount: hasFrame && (required || s.brackets) ? units(settings.doubleBrackets) : 0,
    pushCount: hasFrame && s.push ? units(settings.doublePush) : 0,
    closerCount: closerKits * s.closers,
    nonStandardMarkup: 0,
    leafWholesale: 0,
    leafRetail: 0,
    frameWholesale: 0,
    frameRetail: 0,
    wholesale: 0,
    retail: 0,
    items: [],
  };
  const { errors, warnings } = result;
  if (!settings.widths.includes(s.width) || !settings.heights.includes(s.height)) {
    errors.push("Выберите доступные ширину и высоту створки.");
  }
  if (!pocketSelectionSchema.safeParse(s).success) {
    if (!errors.length) errors.push("Проверьте параметры заказа.");
    return result;
  }
  const model = PARTITION_MODELS.find((m) => m.id === s.modelId);
  if (hasLeaf) {
    const glass = pricing.glassCatalog.find((g) => g.id === s.glassId && g.active);
    if (!glass || !Object.hasOwn(pricing.glassPrices, s.glassId))
      errors.push("Выберите доступное стекло.");
    else if (glass.maxHeight !== undefined && s.height > glass.maxHeight)
      errors.push(
        `Для выбранного стекла высота створки не должна превышать ${glass.maxHeight} мм.`,
      );
    if (!model || !Object.hasOwn(pricing.modelPrices, s.modelId))
      errors.push("Выберите модель створки.");
    if (!PROFILES.some((p) => p.id === s.profileId)) errors.push("Выберите цвет профиля.");
    if (s.handleCount > pocketMaxHandles(s.count)) errors.push("Проверьте количество ручек.");
    if (
      s.handlePositions.length !== s.count ||
      s.handlePositions.some((positions) => new Set(positions).size !== positions.length)
    ) {
      errors.push("Проверьте расположение ручек на створках.");
    }
    const marked = s.handlePositions.flat().length;
    if (marked && marked !== s.handleCount)
      errors.push("Количество отмеченных позиций не совпадает с числом ручек.");
  }
  if (hasFrame && !allowedCloserCounts(settings, s.width).includes(s.closers)) {
    const min = s.closers === 2 ? settings.twoClosersMinWidth : settings.oneCloserMinWidth;
    errors.push(`Для выбранных доводчиков нужна ширина створки от ${min} мм.`);
  }
  if (errors.length) return result;

  function add(key: PocketItemKey, group: PocketItem["group"], label: string, wholesale: number) {
    const rate = group === "leaf" ? settings.leafMarkup : settings.frameMarkup;
    result.items.push({ key, group, label, wholesale, retail: wholesale * (1 + rate) });
    if (group === "leaf") result.leafWholesale += wholesale;
    else result.frameWholesale += wholesale;
  }
  if (hasLeaf && model) {
    const glassCost = result.totalSqm * pricing.glassPrices[s.glassId];
    const bases = units(settings.doubleBase);
    add("base", "leaf", `Базовая цена × ${bases}`, settings.basePrice * bases);
    add("glass", "leaf", `Стекло · ${result.totalSqm.toLocaleString("ru-RU")} м²`, glassCost);
    if (s.height > settings.standardHeight && settings.nonStandardMarkup > 0) {
      result.nonStandardMarkup = glassCost * settings.nonStandardMarkup;
      const percent = (settings.nonStandardMarkup * 100).toLocaleString("ru-RU");
      add("nonstandard", "leaf", `Нестандарт +${percent}% к стеклу`, result.nonStandardMarkup);
      warnings.push(
        `При высоте свыше ${settings.standardHeight} мм наценка ${percent}% применяется только к стеклу.`,
      );
    }
    add("model", "leaf", `${model.code} × ${s.count}`, pricing.modelPrices[s.modelId] * s.count);
    if (s.handleCount)
      add("handles", "leaf", `Ручки × ${s.handleCount}`, pricing.handlePrice * s.handleCount);
  }
  if (hasFrame) {
    const variant = double ? "double" : "single";
    const band = s.height <= 2300 ? 0 : s.height <= 2600 ? 1 : 2;
    add(
      "frame",
      "frame",
      double ? "Двустворчатый пенал" : "Одностворчатый пенал",
      settings.framePrices[variant][band],
    );
    if (s.trim !== "none")
      add(
        "trim",
        "frame",
        `Обрамление · ${POCKET_TRIMS[s.trim]}`,
        settings.trimPrices[variant][s.height <= 2300 ? 0 : 1],
      );
    if (result.pushCount)
      add("push", "frame", `K-PUSH × ${result.pushCount}`, settings.pushPrice * result.pushCount);
    if (s.closers)
      add(
        "closers",
        "frame",
        `Доводчики × ${result.closerCount}`,
        settings.closerPrices[s.closers === 1 ? 0 : 1] * closerKits,
      );
    if (result.bracketCount)
      add(
        "brackets",
        "frame",
        `Комплект кронштейнов × ${result.bracketCount}`,
        settings.bracketPrice * result.bracketCount,
      );
    if (required)
      warnings.push(
        `При высоте от ${settings.bracketFrom} мм кронштейны обязательны и уже учтены в цене.`,
      );
  }
  result.leafRetail = result.leafWholesale * (1 + settings.leafMarkup);
  result.frameRetail = result.frameWholesale * (1 + settings.frameMarkup);
  result.wholesale = result.leafWholesale + result.frameWholesale;
  result.retail = result.leafRetail + result.frameRetail;
  return result;
}

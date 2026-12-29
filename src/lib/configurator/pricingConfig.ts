import { z } from "zod";
import { GLASSES } from "./glasses";
import { PARTITION_MODELS } from "./models";
import { SETS } from "./sets";
import { PARTITION_TYPES, NONSTANDARD_MARKUP, NONSTANDARD_SASH, RRC_MARKUP } from "./types";
import { evaluateExpression } from "./expression";

const price = z.number().finite().min(0).max(10_000_000);
function prices(ids: string[]) {
  return z.record(price).superRefine((values, ctx) => {
    if (Object.keys(values).length !== ids.length || ids.some((id) => values[id] === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Прайс должен содержать все позиции каталога",
      });
    }
  });
}
// A 1,000 mm opening must still fit the sash for every type in the configurator.
export const MIN_GLASS_HEIGHT = 1000 + Math.max(...PARTITION_TYPES.map((t) => t.sashHeightOffset));
export const MAX_GLASS_COUNT = 200;
const catalogGlassSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9_-]{0,63}$/, "Некорректный код стекла"),
    name: z.string().trim().min(1, "Укажите название стекла").max(120, "Сократите название стекла"),
    active: z.boolean(),
    maxHeight: z
      .number()
      .int("Высота стекла задаётся в целых миллиметрах")
      .min(MIN_GLASS_HEIGHT, `Минимальный предел высоты створки — ${MIN_GLASS_HEIGHT} мм`)
      .max(
        NONSTANDARD_SASH.maxHeight,
        `Высота створки не может превышать ${NONSTANDARD_SASH.maxHeight} мм`,
      )
      .optional(),
  })
  .strict();
export type CatalogGlass = z.infer<typeof catalogGlassSchema>;

const glassCatalog = z.array(catalogGlassSchema).min(1, "Добавьте стекло").max(MAX_GLASS_COUNT);
const defaultCatalog: CatalogGlass[] = GLASSES.map(({ id, name, maxHeight }) => ({
  id,
  name,
  active: true,
  ...(maxHeight !== undefined ? { maxHeight } : {}),
}));
const pricingFields = z
  .object({
    typePrices: prices(PARTITION_TYPES.map((t) => t.id)),
    glassCatalog,
    glassPrices: z.record(price),
    modelPrices: prices(PARTITION_MODELS.map((m) => m.id)),
    setPrices: prices(Object.keys(SETS)),
    handlePrice: price,
    nonStandardMarkup: z.number().finite().min(0).max(10),
    rrcMarkup: z.number().finite().min(0).max(10),
    dealerFormula: z.string().min(1).max(500),
    retailFormula: z.string().min(1).max(500),
  })
  .strict();
export type PricingConfig = z.infer<typeof pricingFields>;

export function activeGlasses(pricing: PricingConfig): CatalogGlass[] {
  return pricing.glassCatalog.filter((item) => item.active);
}

function checkGlassCatalog(config: PricingConfig, ctx: z.RefinementCtx) {
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const [index, item] of config.glassCatalog.entries()) {
    const name = item.name.replace(/\s+/g, " ").toLocaleLowerCase("ru-RU");
    if (ids.has(item.id)) {
      ctx.addIssue({
        code: "custom",
        path: ["glassCatalog", index, "id"],
        message: "Коды стёкол должны быть уникальными",
      });
    }
    if (names.has(name)) {
      ctx.addIssue({
        code: "custom",
        path: ["glassCatalog", index, "name"],
        message: `Название «${item.name}» уже используется`,
      });
    }
    ids.add(item.id);
    names.add(name);
  }
  if (!config.glassCatalog.some((item) => item.active)) {
    ctx.addIssue({
      code: "custom",
      path: ["glassCatalog"],
      message: "Оставьте хотя бы одно доступное стекло",
    });
  }
  const keys = Object.keys(config.glassPrices);
  if (keys.length !== ids.size || keys.some((key) => !ids.has(key))) {
    ctx.addIssue({
      code: "custom",
      path: ["glassPrices"],
      message: "Для каждого стекла нужна одна цена за м²",
    });
  }
}

// Only a file written before the catalogue existed can omit it. Never restore
// deleted or disabled items when a stale admin client submits an older payload.
export const pricingSchema = pricingFields.superRefine(checkGlassCatalog);
export const storedPricingSchema = pricingFields
  .extend({ glassCatalog: glassCatalog.default(defaultCatalog) })
  .superRefine(checkGlassCatalog);

export const DEFAULT_PRICING: PricingConfig = {
  typePrices: Object.fromEntries(PARTITION_TYPES.map((t) => [t.id, t.basePrice])),
  glassCatalog: structuredClone(defaultCatalog),
  glassPrices: Object.fromEntries(GLASSES.map((g) => [g.id, g.pricePerSqm])),
  modelPrices: Object.fromEntries(PARTITION_MODELS.map((m) => [m.id, m.price])),
  setPrices: Object.fromEntries(Object.values(SETS).map((s) => [s.id, s.price])),
  handlePrice: 1925,
  nonStandardMarkup: NONSTANDARD_MARKUP,
  rrcMarkup: RRC_MARKUP,
  dealerFormula:
    "basePrice + glassCost + modelsPrice + setsPrice + handlesPrice + nonStandardMarkup",
  retailFormula: "dealerPrice * (1 + rrcMarkup)",
};
export const FORMULA_VARIABLES: Record<string, string> = {
  basePrice: "Базовая цена типа, ₽",
  glassCost: "Стекло за всю площадь, ₽",
  modelsPrice: "Надбавка модели за все створки, ₽",
  setsPrice: "Все комплекты, ₽",
  handlesPrice: "Все ручки, ₽",
  nonStandardMarkup: "Наценка за нестандарт к стеклу, ₽",
  totalSqm: "Общая площадь, м²",
  sashCount: "Количество створок",
};
export function validatePricing(input: unknown): PricingConfig {
  const config = pricingSchema.parse(input);
  const vars = {
    basePrice: 20000,
    glassCost: 12000,
    modelsPrice: 2000,
    setsPrice: 3000,
    handlesPrice: 1925,
    nonStandardMarkup: 0,
    totalSqm: 4,
    sashCount: 2,
  };
  const dealerPrice = evaluateExpression(config.dealerFormula, vars);
  const retailPrice = evaluateExpression(config.retailFormula, {
    dealerPrice,
    rrcMarkup: config.rrcMarkup,
  });
  if (dealerPrice < 0 || retailPrice < 0) throw new Error("Цена не может быть отрицательной");
  return config;
}

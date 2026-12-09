import { z } from "zod";
import { GLASSES } from "./glasses";
import { PARTITION_MODELS } from "./models";
import { SETS } from "./sets";
import { PARTITION_TYPES, NONSTANDARD_MARKUP, RRC_MARKUP } from "./types";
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
export const pricingSchema = z
  .object({
    typePrices: prices(PARTITION_TYPES.map((t) => t.id)),
    glassPrices: prices(GLASSES.map((g) => g.id)),
    modelPrices: prices(PARTITION_MODELS.map((m) => m.id)),
    setPrices: prices(Object.keys(SETS)),
    handlePrice: price,
    nonStandardMarkup: z.number().finite().min(0).max(10),
    rrcMarkup: z.number().finite().min(0).max(10),
    dealerFormula: z.string().min(1).max(500),
    retailFormula: z.string().min(1).max(500),
  })
  .strict();
export type PricingConfig = z.infer<typeof pricingSchema>;
export const DEFAULT_PRICING: PricingConfig = {
  typePrices: Object.fromEntries(PARTITION_TYPES.map((t) => [t.id, t.basePrice])),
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

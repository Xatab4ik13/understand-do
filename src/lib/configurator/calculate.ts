import { DEFAULT_PRICING, type PricingConfig } from "./pricingConfig";
import { evaluateExpression } from "./expression";
import { NONSTANDARD_SASH, STANDARD_SASH, type PartitionType } from "./types";

export interface Selections {
  openingHeight: number; // мм
  openingWidth: number; // мм
  glassId: string;
  profileId: string;
  modelId: string;
  /** id выбранной системы для каждой створки (длина = sashCount) */
  setIds: string[];
  /** открывания для каждой створки */
  openings: string[];
  /** общее количество ручек */
  handleCount: number;
  /** позиции ручек (1..4) для каждой створки; пустой массив если без ручки */
  handlePositions: number[][];
}

export interface CalculationResult {
  sashHeight: number;
  sashWidth: number;
  sqmPerSash: number;
  totalSqm: number;
  glassPrice: number;
  basePartPrice: number;
  modelsPrice: number;
  setsPrice: number;
  handlesPrice: number;
  totalPrice: number;
  nonStandardMarkup: number;
  totalWithMarkup: number;
  rrcPrice: number;
  warnings: string[];
  errors: string[];
  isNonStandard: boolean;
}

export function calculate(
  type: PartitionType,
  s: Selections,
  pricing: PricingConfig = DEFAULT_PRICING,
): CalculationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (s.openingHeight <= 0) errors.push("Введите высоту проёма");
  else if (s.openingHeight < 1000) errors.push("Минимальная высота проёма — 1000 мм");
  if (s.openingWidth <= 0) errors.push("Введите ширину проёма");
  else if (s.openingWidth < 500) errors.push("Минимальная ширина проёма — 500 мм");

  const sashHeight = s.openingHeight + type.sashHeightOffset;
  const sashWidth = type.sashWidthFormula(s.openingWidth);
  const sqmPerSash = (sashHeight / 1000) * (sashWidth / 1000);
  const totalSqm = sqmPerSash * type.sashCount;
  const glass = pricing.glassCatalog.find((item) => item.id === s.glassId);
  if (!glass?.active || !Object.hasOwn(pricing.glassPrices, s.glassId)) {
    errors.push("Стекло недоступно. Выберите другое стекло.");
  } else if (glass.maxHeight !== undefined && sashHeight > glass.maxHeight) {
    errors.push(`Для выбранного стекла высота створки не должна превышать ${glass.maxHeight} мм`);
  }

  // Ограничения размеров
  let isNonStandard = false;
  if (sashWidth > 0 && sashHeight > 0) {
    const widthInStd = sashWidth >= STANDARD_SASH.minWidth && sashWidth <= STANDARD_SASH.maxWidth;
    const heightInStd =
      sashHeight >= STANDARD_SASH.minHeight && sashHeight <= STANDARD_SASH.maxHeight;
    if (!widthInStd || !heightInStd) {
      isNonStandard = true;
      warnings.push(
        `Нестандартный размер створки (${formatMm(sashHeight)}×${formatMm(sashWidth)} мм). Наценка +${(pricing.nonStandardMarkup * 100).toLocaleString("ru-RU")}% к стоимости стекла.`,
      );
    }
    if (sashWidth > NONSTANDARD_SASH.maxWidth || sashHeight > NONSTANDARD_SASH.maxHeight) {
      errors.push(
        `Размер створки превышает максимум ${NONSTANDARD_SASH.maxHeight}×${NONSTANDARD_SASH.maxWidth} мм`,
      );
    }
  }

  // Проверка соответствия позиций и количества ручек
  const totalPositions = s.handlePositions.reduce((sum, arr) => sum + arr.length, 0);
  if (totalPositions > 0 && totalPositions !== s.handleCount) {
    warnings.push(
      `Отмечено позиций ручек: ${totalPositions}, выбрано ручек: ${s.handleCount}. Проверьте.`,
    );
  }

  const glassPricePerSqm = pricing.glassPrices[s.glassId] ?? 0;
  const glassCost = glassPricePerSqm * totalSqm;
  // The nonstandard amount uses only the glass cost; formulas may reference it.
  const nonStandardMarkup = isNonStandard ? glassCost * pricing.nonStandardMarkup : 0;

  const basePrice = pricing.typePrices[type.id] ?? type.basePrice;
  const basePartPrice = basePrice + glassCost;
  const modelsPrice = (pricing.modelPrices[s.modelId] ?? 0) * type.sashCount;
  const setsPrice = s.setIds.reduce((sum, id) => sum + (pricing.setPrices[id] ?? 0), 0);
  const handlesPrice = s.handleCount * pricing.handlePrice;

  // "Цена" — без наценки нестандарта; "Цена общая" — с наценкой
  const totalPrice = basePartPrice + modelsPrice + setsPrice + handlesPrice;
  let totalWithMarkup = 0;
  let rrcPrice = 0;
  try {
    totalWithMarkup = evaluateExpression(pricing.dealerFormula, {
      basePrice,
      glassCost,
      modelsPrice,
      setsPrice,
      handlesPrice,
      nonStandardMarkup,
      totalSqm,
      sashCount: type.sashCount,
    });
    rrcPrice = evaluateExpression(pricing.retailFormula, {
      dealerPrice: totalWithMarkup,
      rrcMarkup: pricing.rrcMarkup,
    });
    if (totalWithMarkup < 0 || rrcPrice < 0) throw new Error("Цена не может быть отрицательной");
  } catch {
    totalWithMarkup = 0;
    rrcPrice = 0;
    errors.push("Ошибка формулы цены. Обратитесь к администратору.");
  }

  const glassPrice = glassPricePerSqm;

  return {
    sashHeight,
    sashWidth,
    sqmPerSash,
    totalSqm,
    glassPrice,
    basePartPrice,
    modelsPrice,
    setsPrice,
    handlesPrice,
    totalPrice,
    nonStandardMarkup,
    totalWithMarkup,
    rrcPrice,
    warnings,
    errors,
    isNonStandard,
  };
}

export function formatRub(n: number): string {
  if (!isFinite(n)) return "—";
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Math.round(n));
}

/** Format component prices using the saved retail expression. */
export function formatPrice(
  dealerPrice: number,
  isDealer: boolean,
  pricing: PricingConfig = DEFAULT_PRICING,
): string {
  try {
    return formatRub(
      isDealer
        ? dealerPrice
        : evaluateExpression(pricing.retailFormula, { dealerPrice, rrcMarkup: pricing.rrcMarkup }),
    );
  } catch {
    return "—";
  }
}

/** Форматирование размера в мм без округления (до 1 знака после запятой) */
export function formatMm(n: number): string {
  if (!isFinite(n)) return "—";
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  allowedCloserCounts,
  calculatePocket,
  DEFAULT_POCKET,
  initialPocketSelection,
  isBracketRequired,
  pocketGlasses,
  pocketSelectionSchema,
  pocketSettingsSchema,
  type PocketSelection,
  type PocketSettings,
} from "./pocket";
import { DEFAULT_PRICING } from "./pricingConfig";

const initial = initialPocketSelection(DEFAULT_POCKET, DEFAULT_PRICING);
const double: PocketSelection = {
  ...initial,
  count: 2,
  width: 900,
  height: 3000,
  modelId: "m2",
  handleCount: 4,
  handlePositions: [
    [1, 2],
    [3, 4],
  ],
  trim: "grey",
  push: true,
  closers: 2,
};
const quote = (selection: Partial<PocketSelection>, settings: Partial<PocketSettings> = {}) =>
  calculatePocket(
    { ...initial, ...selection },
    { ...DEFAULT_POCKET, ...settings },
    DEFAULT_PRICING,
  );

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} ≠ ${expected}`);
}

describe("Система Пенал", () => {
  it("считает площадь по размерам самой створки, использует общий прайс без раздвижных систем", () => {
    const result = quote({ width: 800, height: 2200, handleCount: 0 });
    assert.deepEqual(result.errors, []);
    close(result.totalSqm, 1.76);
    assert.deepEqual(
      [result.frameWidth, result.frameHeight, result.openingWidth, result.openingHeight],
      [1690, 2275, 1720, 2295],
    );
    close(result.leafWholesale, 17706.08);
    assert.equal(result.frameWholesale, 24156);
    close(result.wholesale, 41862.08);
    close(result.retail, 62793.12);
    assert.deepEqual(
      result.items.map((i) => i.key),
      ["base", "glass", "model", "frame"],
    );
  });

  it("выбирает точный тариф пенала и обрамления на границах всех диапазонов", () => {
    for (const [height, single, two, singleTrim, twoTrim] of [
      [2000, 24156, 48312, 15128, 19276],
      [2300, 24156, 48312, 15128, 19276],
      [2400, 28670, 57340, 17141, 21777],
      [2600, 28670, 57340, 17141, 21777],
      [2700, 31598, 63196, 17141, 21777],
      [2900, 31598, 63196, 17141, 21777],
      [3000, 31598, 63196, 17141, 21777],
    ]) {
      for (const count of [1, 2] as const) {
        for (const trim of ["none", "white", "black", "grey"] as const) {
          const frame = quote({ mode: "frame", height, count, trim });
          const base = count === 1 ? single : two;
          const profile = trim === "none" ? 0 : count === 1 ? singleTrim : twoTrim;
          const brackets = height === 3000 ? count * 1700 : 0;
          assert.deepEqual(frame.errors, []);
          assert.equal(frame.wholesale, base + profile + brackets);
          assert.equal(frame.retail, frame.wholesale * 1.5);
        }
      }
    }
  });

  it("удваивает стороны, включает обязательные кронштейны ровно один раз и применяет наценку только к стеклу", () => {
    const r = quote(double);
    assert.deepEqual(r.errors, []);
    assert.deepEqual(
      [r.frameWidth, r.frameHeight, r.openingWidth, r.openingHeight],
      [3730, 3075, 3760, 3095],
    );
    assert.deepEqual([r.bracketCount, r.pushCount, r.closerCount], [2, 2, 4]);
    close(r.totalSqm, 5.4);
    close(r.nonStandardMarkup, 4791.96);
    close(r.leafWholesale, 58085.16);
    close(r.frameWholesale, 63196 + 21777 + 2 * (2930 + 7471 + 1700));
    close(r.wholesale, 167260.16);
    close(r.retail, 250890.24);
    close(
      r.items.reduce((total, item) => total + item.retail, 0),
      r.retail,
    );
    assert.equal(quote({ ...double, brackets: true }).wholesale, r.wholesale);
  });

  it("игнорирует невыбранную часть комплекта и сверяет независимые цены створок и пенала", () => {
    const leaf = quote({ ...double, mode: "leaf" });
    const frame = quote({
      ...double,
      mode: "frame",
      profileId: "",
      modelId: "",
      glassId: "",
      handlePositions: [],
    });
    const full = quote(double);
    assert.deepEqual(leaf.errors, []);
    assert.deepEqual(frame.errors, []);
    assert.equal(leaf.frameWholesale, 0);
    assert.equal(leaf.bracketCount + leaf.closerCount + leaf.pushCount, 0);
    assert.equal(frame.totalSqm + frame.nonStandardMarkup + frame.leafWholesale, 0);
    close(leaf.wholesale + frame.wholesale, full.wholesale);
    close(leaf.retail + frame.retail, full.retail);
    assert.deepEqual(quote({ width: 600, closers: 2, mode: "leaf" }).errors, []);
  });

  it("берёт действующие цены стекла, модели и ручек, независимо от формул и наценки перегородок", () => {
    const r = calculatePocket(
      { ...double, height: 2500 },
      { ...DEFAULT_POCKET, leafMarkup: 0.2, frameMarkup: 0.6 },
      {
        ...DEFAULT_PRICING,
        handlePrice: 100,
        modelPrices: { ...DEFAULT_PRICING.modelPrices, m2: 200 },
        glassPrices: { ...DEFAULT_PRICING.glassPrices, g5: 300 },
        dealerFormula: "123",
        retailFormula: "456",
      },
    );
    assert.equal(r.nonStandardMarkup, 0);
    close(r.leafWholesale, 12500 * 2 + 100 * 4 + 200 * 2 + 4.5 * 300);
    close(r.retail, r.leafWholesale * 1.2 + r.frameWholesale * 1.6);
    close(quote({ ...double, height: 2600 }).nonStandardMarkup, 4.68 * 2958 * 0.3);
    close(
      quote({ ...double, height: 2500 }, { standardHeight: 2400, nonStandardMarkup: 0.25 })
        .nonStandardMarkup,
      4.5 * 2958 * 0.25,
    );
  });

  it("применяет независимые флаги и цены комплектующих и настраиваемый порог кронштейнов", () => {
    const altered: PocketSettings = {
      ...DEFAULT_POCKET,
      doubleBase: false,
      doublePush: false,
      doubleClosers: false,
      doubleBrackets: false,
      bracketFrom: 2700,
      bracketPrice: 123,
      closerPrices: [234, 345],
      pushPrice: 456,
      basePrice: 567,
    };
    const r = quote({ ...double, height: 2700 }, altered);
    assert.equal(r.items.find((item) => item.key === "base")?.wholesale, 567);
    assert.deepEqual([r.bracketCount, r.pushCount, r.closerCount], [1, 1, 2]);
    assert.equal(r.frameWholesale, 63196 + 21777 + 123 + 345 + 456);
    assert.equal(isBracketRequired(altered, 2600), false);
    assert.equal(isBracketRequired(altered, 2700), true);
    assert.equal(quote({ ...double, height: 2600, brackets: true }, altered).bracketCount, 1);
    assert.equal(quote(double, { bracketFrom: null }).bracketCount, 0);
  });

  it("проверяет ширину для доводчиков и стоимость пары на сторону", () => {
    assert.deepEqual(allowedCloserCounts(DEFAULT_POCKET, 600), [0, 1]);
    assert.deepEqual(allowedCloserCounts(DEFAULT_POCKET, 700), [0, 1, 2]);
    assert.match(quote({ width: 600, closers: 2 }).errors[0], /700/);
    assert.equal(quote({ width: 600, closers: 1 }).frameWholesale, 24156 + 4820);
    assert.equal(quote({ width: 700, closers: 2 }).frameWholesale, 24156 + 7471);
    assert.deepEqual(
      allowedCloserCounts(
        { ...DEFAULT_POCKET, oneCloserMinWidth: 800, twoClosersMinWidth: 900 },
        700,
      ),
      [0],
    );
  });

  it("отбрасывает недоступные размеры, стёкла, модели, профили и несогласованные позиции ручек", () => {
    for (const selection of [
      { width: 1000 },
      { height: 2450 },
      { glassId: "g33", height: 2900 },
      { profileId: "нет" },
      { modelId: "нет" },
      { glassId: "нет" },
      { handleCount: 3 },
      { handlePositions: [[1, 1]], handleCount: 2 },
      { handlePositions: [[1]], handleCount: 2 },
      { handlePositions: [[5]] },
    ]) {
      const r = quote(selection);
      assert.ok(r.errors.length);
      assert.deepEqual(r.items, []);
      assert.equal(r.wholesale, 0);
    }
    assert.ok(!pocketGlasses(DEFAULT_PRICING, 2900).some((g) => g.id === "g33"));
    assert.ok(pocketGlasses(DEFAULT_PRICING, 2800).some((g) => g.id === "g33"));
    const pricing = structuredClone(DEFAULT_PRICING);
    pricing.glassCatalog.find((g) => g.id === "g5")!.active = false;
    const settings = { ...DEFAULT_POCKET, widths: [1200], heights: [3000] };
    const selected = initialPocketSelection(settings, pricing);
    assert.notEqual(selected.glassId, "g5");
    assert.deepEqual([selected.width, selected.height], [1200, 3000]);
    assert.deepEqual(calculatePocket(selected, settings, pricing).errors, []);
  });

  it("проверяет допустимые значения и обязательные поля настроек и выбора", () => {
    assert.deepEqual(pocketSettingsSchema.parse(DEFAULT_POCKET), DEFAULT_POCKET);
    assert.deepEqual(pocketSelectionSchema.parse(initial), initial);
    for (const patch of [
      { widths: [] },
      { widths: [600, 600] },
      { widths: [1300] },
      { heights: [3100] },
      { heights: [2400, 2100] },
      { heights: [2050] },
      { oneCloserMinWidth: 800 },
      { closerPrices: [200] },
      { bracketPrice: -1 },
      { leafMarkup: NaN },
      { frameMarkup: -0.01 },
      { doubleBase: undefined },
      { hiddenPrice: 1 },
    ])
      assert.equal(pocketSettingsSchema.safeParse({ ...DEFAULT_POCKET, ...patch }).success, false);
    for (const patch of [
      { count: 3 },
      { width: 601 },
      { mode: "all" },
      { closers: 3 },
      { wholesale: 1 },
    ])
      assert.equal(pocketSelectionSchema.safeParse({ ...initial, ...patch }).success, false);
  });
});

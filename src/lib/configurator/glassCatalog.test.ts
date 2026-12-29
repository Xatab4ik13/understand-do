import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculate, type Selections } from "./calculate";
import { GLASSES } from "./glasses";
import {
  activeGlasses,
  DEFAULT_PRICING,
  pricingSchema,
  storedPricingSchema,
  validatePricing,
} from "./pricingConfig";
import { PARTITION_TYPES } from "./types";

const type = PARTITION_TYPES.find((entry) => entry.id === "type-2")!;
const glass = { id: "g-new", name: "Мору 8 мм", maxHeight: 2800, active: true };
const sample: Selections = {
  openingHeight: 2700,
  openingWidth: 1800,
  glassId: glass.id,
  profileId: "p1",
  modelId: "m2",
  setIds: ["set1", "set1"],
  openings: ["Левое", "Правое"],
  handleCount: 2,
  handlePositions: [[], []],
};
const pricing = {
  ...DEFAULT_PRICING,
  glassCatalog: [glass, ...DEFAULT_PRICING.glassCatalog],
  glassPrices: { ...DEFAULT_PRICING.glassPrices, [glass.id]: 7500 },
};

describe("editable glass catalog", () => {
  it("migrates a stored legacy catalog without resetting the saved rates or formulas", () => {
    const { glassCatalog, ...before } = structuredClone(DEFAULT_PRICING);
    before.glassPrices.g5 = 4198.45;
    before.glassPrices.g33 = 0;
    before.nonStandardMarkup = 0.123;
    before.dealerFormula += " + 150";
    before.retailFormula = "dealerPrice * 1.8";
    const after = storedPricingSchema.parse(JSON.parse(JSON.stringify(before)));
    assert.deepEqual(after, { ...before, glassCatalog });
    assert.deepEqual(
      activeGlasses(after).map((g) => g.id),
      GLASSES.map((g) => g.id),
    );
    assert.equal(after.glassCatalog.find((g) => g.id === "g33")?.maxHeight, 2800);
    assert.equal(pricingSchema.safeParse(before).success, false);
  });

  it("keeps the ID and price through rename, hiding and reactivation", () => {
    const draft = validatePricing(pricing);
    draft.glassCatalog[0].name = "Мору графит 8 мм";
    draft.glassCatalog[0].active = false;
    const hidden = storedPricingSchema.parse(JSON.parse(JSON.stringify(draft)));
    assert.ok(activeGlasses(hidden).every((g) => g.id !== glass.id));
    assert.ok(calculate(type, sample, hidden).errors.some((error) => error.includes("недоступно")));
    hidden.glassCatalog[0].active = true;
    const enabled = validatePricing(hidden);
    assert.deepEqual(activeGlasses(enabled)[0], { ...glass, name: "Мору графит 8 мм" });
    assert.equal(calculate(type, sample, enabled).glassPrice, 7500);
  });

  it("removes the price together with its glass, including built-in items", () => {
    const draft = validatePricing(pricing);
    draft.glassCatalog = draft.glassCatalog.filter((g) => g.id !== "g5");
    assert.throws(() => validatePricing(draft));
    delete draft.glassPrices.g5;
    const saved = storedPricingSchema.parse(JSON.parse(JSON.stringify(draft)));
    assert.ok(!saved.glassCatalog.some((g) => g.id === "g5"));
    assert.ok(calculate(type, { ...sample, glassId: "g5" }, saved).errors.length);
    delete draft.glassPrices[glass.id];
    assert.throws(() => validatePricing(draft));
  });

  it("checks the glass height limit on the sash and applies the surcharge only once to glass", () => {
    const draft = validatePricing({ ...pricing, nonStandardMarkup: 0.325 });
    const result = calculate(type, { ...sample, openingHeight: 2785, openingWidth: 2200 }, draft);
    assert.deepEqual(result.errors, []);
    assert.equal(result.sashHeight, 2800);
    const fee = 7500 * result.totalSqm * 0.325;
    assert.equal(result.nonStandardMarkup, fee);
    assert.equal(result.totalWithMarkup, result.totalPrice + fee);
    assert.equal(result.rrcPrice, (result.totalPrice + fee) * (1 + draft.rrcMarkup));
    const tooHigh = calculate(type, { ...sample, openingHeight: 2786 }, draft);
    assert.ok(tooHigh.errors.some((e) => e.includes("2800")));
    const standard = calculate(type, { ...sample, openingHeight: 2100 }, draft);
    assert.equal(standard.nonStandardMarkup, 0);
  });

  it("rejects duplicate IDs, duplicate labels, invalid settings and a fully hidden catalog", () => {
    for (const patch of [
      { id: "g1" },
      { name: "   стЕКЛО  4мм " },
      { name: "   " },
      { maxHeight: 0 },
      { maxHeight: 2700.5 },
      { maxHeight: 3001 },
    ]) {
      const draft = structuredClone(pricing);
      Object.assign(draft.glassCatalog[0], patch);
      assert.throws(() => validatePricing(draft));
    }
    for (const price of [-1, 10_000_001, Number.NaN]) {
      assert.throws(() =>
        validatePricing({ ...pricing, glassPrices: { ...pricing.glassPrices, [glass.id]: price } }),
      );
    }
    assert.throws(() =>
      validatePricing({
        ...pricing,
        glassCatalog: [{ ...glass, active: false }],
        glassPrices: { [glass.id]: 100 },
      }),
    );
  });
});

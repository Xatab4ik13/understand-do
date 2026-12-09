import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { evaluateExpression } from "./expression";
import { DEFAULT_PRICING, validatePricing } from "./pricingConfig";
import { calculate, type Selections } from "./calculate";
import { PARTITION_TYPES } from "./types";

const selections: Selections = {
  openingHeight: 2100,
  openingWidth: 1800,
  glassId: "g5",
  profileId: "",
  modelId: "m1",
  setIds: ["set1", "set1"],
  openings: ["Левое", "Правое"],
  handleCount: 2,
  handlePositions: [],
};
const type = PARTITION_TYPES.find((t) => t.id === "type-2")!;
describe("editable pricing", () => {
  it("applies an edited handle price in the calculator", () => {
    const original = calculate(type, selections);
    const next = calculate(type, selections, { ...DEFAULT_PRICING, handlePrice: 2000 });
    assert.equal(next.handlesPrice, 4000);
    assert.equal(next.totalWithMarkup - original.totalWithMarkup, 150);
  });
  it("applies an edited dealer expression and then the retail expression", () => {
    const config = validatePricing({
      ...DEFAULT_PRICING,
      dealerFormula: `${DEFAULT_PRICING.dealerFormula} + 100`,
      retailFormula: "dealerPrice * 2",
    });
    const original = calculate(type, selections);
    const next = calculate(type, selections, config);
    assert.equal(next.totalWithMarkup, original.totalWithMarkup + 100);
    assert.equal(next.rrcPrice, next.totalWithMarkup * 2);
    assert.equal(next.sashWidth, original.sashWidth);
    assert.equal(next.sashHeight, original.sashHeight);
  });
  it("applies all editable catalog prices without changing the selections", () => {
    const config = {
      ...DEFAULT_PRICING,
      typePrices: { ...DEFAULT_PRICING.typePrices, [type.id]: 10000 },
      glassPrices: { ...DEFAULT_PRICING.glassPrices, g5: 1000 },
      modelPrices: { ...DEFAULT_PRICING.modelPrices, m1: 100 },
      setPrices: { ...DEFAULT_PRICING.setPrices, set1: 500 },
      handlePrice: 2000,
    };
    const r = calculate(type, selections, config);
    assert.equal(r.totalWithMarkup, 10000 + r.totalSqm * 1000 + 200 + 1000 + 4000);
  });
  it("applies the nonstandard percentage only to glass by default", () => {
    const s = { ...selections, openingHeight: 2700 };
    const r = calculate(type, s, { ...DEFAULT_PRICING, nonStandardMarkup: 0.5 });
    assert.equal(r.nonStandardMarkup, r.glassPrice * r.totalSqm * 0.5);
  });
  it("rejects invalid formulas and incomplete catalogs before saving", () => {
    for (const dealerFormula of [
      "basePrice / 0",
      "-1",
      "globalThis.process.exit()",
      "basePrice.constructor",
      "unknown + 1",
      "(basePrice + 1",
      "basePrice +",
    ]) {
      assert.throws(() => validatePricing({ ...DEFAULT_PRICING, dealerFormula }));
    }
    assert.throws(() => validatePricing({ ...DEFAULT_PRICING, typePrices: {} }));
  });
  it("does not execute code and observes arithmetic precedence", () => {
    assert.equal(evaluateExpression("-(2 + 3) * 4 + 20 / 2", {}), -10);
    assert.throws(() => evaluateExpression("alert(1)", {}));
    assert.throws(() => evaluateExpression("1".repeat(501), {}));
  });
});

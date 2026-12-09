import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculate, type Selections } from "./calculate";
import { HANDLE_COUNT_PRICES } from "./sets";
import { PARTITION_TYPES } from "./types";

describe("handle dealer pricing", () => {
  it("charges 1925 rubles per handle in options and the total calculation", () => {
    const type = PARTITION_TYPES.find((item) => item.id === "type-2");
    assert.ok(type);
    const selections: Selections = {
      openingHeight: 2100,
      openingWidth: 1800,
      glassId: "",
      profileId: "",
      modelId: "",
      setIds: ["set1", "set1"],
      openings: ["Левое", "Правое"],
      handleCount: 0,
      handlePositions: [[], []],
    };
    const baseline = calculate(type, selections);
    for (const [count, expected] of [[0, 0], [1, 1925], [2, 3850], [3, 5775], [4, 7700]]) {
      const result = calculate(type, { ...selections, handleCount: count });
      assert.equal(HANDLE_COUNT_PRICES[count], expected);
      assert.equal(result.handlesPrice, expected);
      assert.equal(result.totalWithMarkup - baseline.totalWithMarkup, expected);
    }
  });
});

describe("type 3 active sash height", () => {
  it("subtracts 65 mm from the opening height", () => {
    const type = PARTITION_TYPES.find((item) => item.id === "type-3-active");
    assert.ok(type);
    const selections: Selections = {
      openingHeight: 2700,
      openingWidth: 2400,
      glassId: "",
      profileId: "",
      modelId: "",
      setIds: ["set1", "set1"],
      openings: ["Левое", "Правое"],
      handleCount: 0,
      handlePositions: [[], []],
    };
    assert.equal(type.sashHeightOffset, -65);
    assert.equal(calculate(type, selections).sashHeight, 2635);
  });
});
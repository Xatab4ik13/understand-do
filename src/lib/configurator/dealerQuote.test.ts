import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dealerIdentity } from "../dealerIdentity";
import { buildDealerQuote, orderSchema, type OrderInput } from "./dealerQuote";
import { calculate, formatRub } from "./calculate";
import { DEFAULT_PRICING } from "./pricingConfig";
import { PARTITION_TYPES } from "./types";

const account = {
  id: "test",
  name: "Двери",
  login: "dealer@example.test",
  passwordHash: "private",
};
const dealer = dealerIdentity(account);
const input: OrderInput = {
  typeId: "type-2",
  revision: 3,
  selections: {
    openingHeight: 2100,
    openingWidth: 1800,
    glassId: "g5",
    profileId: "p1",
    modelId: "m1",
    setIds: ["set1", "set1"],
    openings: ["Левое", "Правое"],
    handleCount: 2,
    handlePositions: [[2], [4]],
  },
};

describe("dealer quote", () => {
  it("uses only public account fields and falls back to an email login", () => {
    assert.deepEqual(dealer, {
      id: "test",
      name: "Двери",
      login: account.login,
      email: account.login,
    });
    assert.equal(dealerIdentity({ ...account, login: "dealer" }).email, "");
    assert.equal(
      dealerIdentity({ ...account, email: "office@example.test" }).email,
      "office@example.test",
    );
  });
  it("derives wholesale from the saved price list for every partition type", () => {
    const pricing = structuredClone(DEFAULT_PRICING);
    pricing.glassCatalog.find((g) => g.id === "g5")!.name = "Матовое стекло";
    pricing.glassPrices.g5 = 4300;
    pricing.dealerFormula += " + 450";
    for (const type of PARTITION_TYPES) {
      const selections = {
        ...input.selections,
        openingHeight: 2700,
        openingWidth: type.sashCount * 820,
        setIds: type.sashes.map((s) => s.allowedSets[0]),
        openings: type.sashes.map((s) => s.allowedOpenings[0]),
        handlePositions: type.sashes.map(() => []),
        handleCount: 0,
      };
      const result = buildDealerQuote(
        orderSchema.parse({ ...input, typeId: type.id, selections }),
        pricing,
        dealer,
      );
      assert.ok(result.ok, type.name);
      const expected = calculate(type, selections, pricing);
      assert.equal(result.quote.sashes.length, type.sashCount);
      assert.equal(result.quote.wholesale, formatRub(expected.totalWithMarkup));
      assert.equal(result.quote.glass, "Матовое стекло");
      assert.ok(!JSON.stringify(result.quote).includes(formatRub(expected.rrcPrice)));
    }
  });
  it("preserves positions and opening directions and rejects incomplete or incompatible options", () => {
    const result = buildDealerQuote(input, DEFAULT_PRICING, dealer);
    assert.ok(result.ok);
    assert.equal(result.quote.wholesale, formatRub(55972));
    assert.deepEqual(
      result.quote.sashes.map((s) => [s.opening, s.positions]),
      [
        ["Левое", "2"],
        ["Правое", "4"],
      ],
    );
    for (const patch of [
      { setIds: ["set1"] },
      { openings: ["Стационар", "Левое"] },
      { handlePositions: [[2, 2], []] },
      { handleCount: 3 },
      { modelId: "unknown" },
      { glassId: "missing" },
      { profileId: "unknown" },
      { openingHeight: 4100 },
      { openingWidth: 1100, setIds: ["set2", "set2"] },
    ]) {
      assert.equal(
        buildDealerQuote(
          { ...input, selections: { ...input.selections, ...patch } },
          DEFAULT_PRICING,
          dealer,
        ).ok,
        false,
      );
    }
  });
  it("accepts selections only, without client-supplied dealer details, price, recipient or PDF", () => {
    for (const field of ["dealer", "wholesale", "recipient", "pdf"]) {
      assert.equal(orderSchema.safeParse({ ...input, [field]: "ignored" }).success, false);
    }
    assert.equal(
      orderSchema.safeParse({
        ...input,
        selections: { ...input.selections, handlePositions: [[5], [1]] },
      }).success,
      false,
    );
  });
});

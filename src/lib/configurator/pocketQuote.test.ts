import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_PRICING } from "./pricingConfig";
import { DEFAULT_POCKET, initialPocketSelection } from "./pocket";
import {
  pocketOrderSchema,
  buildPocketQuote,
  pocketSummary,
  type PocketOrder,
} from "./pocketQuote";
import { formatRub } from "./calculate";

const list = { pricing: DEFAULT_PRICING, pocket: DEFAULT_POCKET, revision: 4, pocketRevision: 2 };
const dealer = { name: "Дилер", email: "dealer@example.test", login: "dealer", id: "dealer-id" };
const input: PocketOrder = {
  revision: 4,
  pocketRevision: 2,
  selection: {
    ...initialPocketSelection(DEFAULT_POCKET, DEFAULT_PRICING),
    count: 2,
    width: 800,
    height: 3000,
    modelId: "m6",
    trim: "grey",
    push: true,
    closers: 2,
    handleCount: 2,
    handlePositions: [[4], [1]],
  },
};
describe("quotes for the pocket system", () => {
  it("uses the matching revision of both price lists", () => {
    for (const changed of [{ revision: 5 }, { pocketRevision: 3 }]) {
      const result = buildPocketQuote(input, { ...list, ...changed }, dealer);
      assert.ok(!result.ok && result.error.includes("Прайс изменился"));
    }
    assert.ok(!pocketOrderSchema.safeParse({ ...input, price: 1 }).success);
    assert.ok(!pocketOrderSchema.safeParse({ ...input, dealer }).success);
    assert.ok(
      !pocketOrderSchema.safeParse({ ...input, selection: { ...input.selection, sets: ["set1"] } })
        .success,
    );
  });
  it("puts all selected options in the summary and only the appropriate price in the PDF data", () => {
    const opt = buildPocketQuote(input, list, dealer);
    const retail = buildPocketQuote(input, list, null);
    assert.ok(opt.ok && retail.ok);
    const text = pocketSummary(opt.quote);
    for (const value of [
      "3330 × 3075",
      "3360 × 3095",
      "800 × 3000",
      "Кронштейны: 2 компл.",
      "Доводчики: 4 шт.",
      "K-PUSH: 2 шт.",
      "Створка 1 — 4",
      "Створка 2 — 1",
      dealer.email,
    ]) {
      assert.ok(text.includes(value), value);
    }
    assert.equal(opt.quote.total, formatRub(158793));
    assert.equal(retail.quote.total, formatRub(238189));
    assert.ok(!text.includes(retail.quote.total));
    assert.ok(!pocketSummary(retail.quote).includes("ОПТ"));
    assert.equal(retail.quote.dealer, null);
  });
  it("keeps the two types of partial orders separate and ignores unused controls", () => {
    const leaf = buildPocketQuote(
      { ...input, selection: { ...input.selection, mode: "leaf" } },
      list,
      dealer,
    );
    const frame = buildPocketQuote(
      { ...input, selection: { ...input.selection, mode: "frame", glassId: "" } },
      list,
      dealer,
    );
    assert.ok(leaf.ok && frame.ok);
    assert.equal(frame.quote.model, null);
    assert.equal(leaf.quote.frameImage, null);
    assert.ok(!pocketSummary(leaf.quote).includes("K-PUSH"));
    assert.ok(!pocketSummary(frame.quote).includes("Профиль"));
    assert.ok(!pocketSummary(frame.quote).includes("Ручки"));
    assert.equal(frame.quote.total, formatRub(109175));
    assert.equal(leaf.quote.total, formatRub(49618));
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { dealerWorkbook } from "./dealerExport.ts";

describe("dealer Excel export", () => {
  it("writes just the three requested text columns, including inactive and older dealers", () => {
    const dealers = [
      { name: "Партнёр", email: "sales@example.org", enabled: true, login: "private-login" },
      { name: "Салон", email: "", enabled: false, login: "old-login" },
    ];
    const files = unzipSync(dealerWorkbook(dealers));
    const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
    assert.match(strFromU8(files["xl/workbook.xml"]), /sheet name="Дилеры"/);
    assert.match(sheet, /<autoFilter ref="A1:C3"/);
    assert.deepEqual(
      Array.from(sheet.matchAll(/<t [^>]*>(.*?)<\/t>/g), (m) => m[1]),
      [
        "Название дилера",
        "Электронная почта",
        "Статус доступа",
        "Партнёр",
        "sales@example.org",
        "Доступ открыт",
        "Салон",
        "",
        "Доступ закрыт",
      ],
    );
    for (const entry of Object.values(files)) {
      assert.doesNotMatch(strFromU8(entry), /private-login|old-login/);
    }
  });

  it("preserves formula-like text and escapes XML and Excel character references", () => {
    const xlsx = dealerWorkbook([
      { name: "=1+2 & <Салон> _x0041_\u0001", email: "a+b@example.org", enabled: true },
    ]);
    const sheet = strFromU8(unzipSync(xlsx)["xl/worksheets/sheet1.xml"]);
    assert.match(sheet, /<c r="A2"[^>]*t="inlineStr"/);
    assert.ok(sheet.includes("=1+2 &amp; &lt;Салон&gt; _x005F_x0041_</t>"));
    assert.doesNotMatch(sheet, /<f[ >]/);
  });

  it("includes all 500 dealer records at the account limit", () => {
    const xlsx = dealerWorkbook(
      Array.from({ length: 500 }, (_, i) => ({ name: `Дилер ${i + 1}`, email: "", enabled: true })),
    );
    const sheet = strFromU8(unzipSync(xlsx)["xl/worksheets/sheet1.xml"]);
    assert.equal(sheet.match(/<row /g)?.length, 501);
    assert.match(sheet, /<autoFilter ref="A1:C501"/);
    assert.ok(sheet.includes("Дилер 500</t>"));
  });
});

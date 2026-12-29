import assert from "node:assert/strict";
import { test } from "node:test";
import { companyContentSchema, DEFAULT_COMPANY, phoneLink } from "./companyContent";

test("the current public contacts work before company settings have been saved", () => {
  const company = companyContentSchema.parse(DEFAULT_COMPANY);
  assert.equal(company.email, "zakaz@brandalum.ru");
  assert.equal(phoneLink(company.phone), "tel:+79060640955");
  assert.equal(phoneLink("+7 (906) 064-09-55"), "tel:+79060640955");
  assert.deepEqual(company.photos, []);
});

test("optional contacts may be cleared and malformed values are rejected", () => {
  const valid = (patch: object) =>
    companyContentSchema.safeParse({ ...DEFAULT_COMPANY, ...patch }).success;
  assert.ok(valid({ email: "", phone: "", address: "" }));
  assert.ok(!valid({ name: "  " }));
  assert.ok(!valid({ phone: "телефон" }));
  assert.ok(!valid({ email: "brandalum.ru" }));
});

test("company photos must use filenames from the company media store", () => {
  const valid = (src: string) =>
    companyContentSchema.safeParse({ ...DEFAULT_COMPANY, photos: [{ src, alt: "Шоурум" }] })
      .success;
  const photo = "e330d5de-2ab1-428c-92be-db43cbd761dc.webp";
  assert.ok(valid("/media/company/" + photo));
  assert.ok(!valid("/media/profiles/" + photo));
  assert.ok(!valid("/media/company/other.jpg"));
  assert.ok(!valid("https://example.org/" + photo));
});

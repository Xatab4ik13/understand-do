import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
import { projectContactSchema } from "../customProject";
import { ProjectFileError, projectMailContent } from "./customProjectMail.server";

const contact = projectContactSchema.parse({
  name: "Анна",
  phone: "+7 (999) 123-45-67",
  message: "Ширина 900 мм\nВысота 2100 мм",
});
const dealer = {
  id: "internal-only",
  name: "Дилер",
  login: "dealer01",
  email: "sales@example.org",
};
const pdf = { name: "План.PDF", content: Buffer.from("%PDF-1.7\n") };
const archive = (part: string) =>
  Buffer.from(zipSync({ "[Content_Types].xml": strToU8("<Types/>"), [part]: strToU8("<xml/>") }));
const binaryOffice = (stream: string) =>
  Buffer.concat([Buffer.from("d0cf11e0a1b11ae1", "hex"), Buffer.from(stream + "\0", "utf16le")]);

test("project mail accepts messages without files and separates verified account details", () => {
  const retail = projectMailContent(contact, [], null);
  assert.equal(retail.replyTo, undefined);
  assert.equal(retail.attachments.length, 0);
  assert.ok(retail.text.includes(contact.message));
  assert.doesNotMatch(retail.text, /дилер/i);
  const wholesale = projectMailContent(contact, [pdf], dealer);
  assert.equal(wholesale.replyTo, dealer.email);
  assert.ok(wholesale.text.includes(dealer.login));
  assert.ok(wholesale.text.includes(dealer.name));
  assert.ok(wholesale.text.includes(dealer.email));
  assert.ok(!wholesale.text.includes(dealer.id));
  assert.equal(
    projectMailContent({ ...contact, email: "buyer@example.org" }, [], dealer).replyTo,
    "buyer@example.org",
  );
});

test("all supported attachment formats use in-memory bytes and explicit content types", () => {
  const files = [
    pdf,
    { name: "Фасад.jpg", content: Buffer.from("ffd8ff", "hex") },
    { name: "Фото.jpeg", content: Buffer.from("ffd8ff", "hex") },
    { name: "План.png", content: Buffer.from("89504e470d0a1a0a", "hex") },
    { name: "Письмо.doc", content: binaryOffice("WordDocument") },
    { name: "Эскиз.docx", content: archive("word/document.xml") },
    { name: "Смета.xls", content: binaryOffice("Workbook") },
    { name: "Заказ.xlsx", content: archive("xl/workbook.xml") },
    { name: "Схема.dwg", content: Buffer.from("AC1032") },
    { name: "Комплект.zip", content: archive("layout.pdf") },
  ];
  const mail = projectMailContent({ ...contact, message: "" }, files, null);
  assert.ok(mail.disableFileAccess && mail.disableUrlAccess);
  assert.equal(mail.attachments.length, files.length);
  for (const [i, file] of mail.attachments.entries()) {
    assert.equal(file.filename, files[i].name);
    assert.equal(file.content, files[i].content);
    assert.ok(file.contentType);
    assert.ok(!("path" in file));
  }
  assert.equal(mail.attachments[0].contentType, "application/pdf");
});

test("the server rechecks names, bytes and format before preparing mail", () => {
  for (const file of [
    { ...pdf, name: "../bad.pdf" },
    { ...pdf, content: Buffer.alloc(0) },
    { ...pdf, content: Buffer.from("MZ") },
    { ...pdf, name: "not.png" },
    { name: "a.doc", content: binaryOffice("Workbook") },
    { name: "a.docx", content: archive("xl/workbook.xml") },
  ])
    assert.throws(() => projectMailContent(contact, [file], null), ProjectFileError);
});

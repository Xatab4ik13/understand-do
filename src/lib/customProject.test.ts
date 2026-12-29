import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PROJECT_ACCEPT,
  PROJECT_MAX_BYTES,
  PROJECT_MAX_FILES,
  projectContactSchema,
  projectFilesError,
} from "./customProject";

const contact = { name: " Анна ", phone: " +7 (999) 123-45-67 " };

test("project contacts are trimmed, optional fields default to empty strings", () => {
  assert.deepEqual(projectContactSchema.parse(contact), {
    name: "Анна",
    phone: "+7 (999) 123-45-67",
    email: "",
    message: "",
    website: "",
  });
  assert.equal(projectContactSchema.parse({ ...contact, email: "   " }).email, "");
});

test("project contacts require a real phone format, a single-line name and a blank honeypot", () => {
  for (const patch of [
    { name: " " },
    { name: "Иван\r\nОтвет" },
    { phone: "" },
    { phone: "+(---)" },
    { email: "bad" },
    { website: "filled" },
    { message: "а".repeat(5001) },
  ]) {
    assert.equal(projectContactSchema.safeParse({ ...contact, ...patch }).success, false);
  }
});

test("empty and valid selections pass up to 10 files and 20 MiB combined", () => {
  assert.equal(PROJECT_MAX_BYTES, 20 * 1024 * 1024);
  assert.equal(PROJECT_MAX_FILES, 10);
  assert.equal(projectFilesError([]), null);
  const files = PROJECT_ACCEPT.split(",").map((ext, i) => ({
    name: `Чертёж №${i + 1}${ext.toUpperCase()}`,
    size: PROJECT_MAX_BYTES / 10,
  }));
  assert.equal(files.length, 10);
  assert.equal(projectFilesError(files), null);
  assert.match(projectFilesError([...files, files[0]])!, /10/);
  files[0].size++;
  assert.match(projectFilesError(files)!, /20/);
});

test("project files cannot be empty, unsupported, or named with paths or control characters", () => {
  for (const name of [
    "",
    "img",
    ".pdf",
    "a.pdf.exe",
    "a.bmp",
    "../a.pdf",
    "d:\\a.pdf",
    "a\n.png",
    "a\u202e.pdf",
  ]) {
    assert.ok(projectFilesError([{ name, size: 1 }]));
  }
  for (const size of [0, -1, Number.NaN, Infinity, 0.5, PROJECT_MAX_BYTES + 1]) {
    assert.ok(projectFilesError([{ name: "file.pdf", size }]));
  }
});

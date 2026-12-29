import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, rmdir, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readState, updateState } from "./api/adminStore.server";
import {
  companyContentSchema,
  companyUpdateSchema,
  DEFAULT_COMPANY,
  DEFAULT_CUSTOM_PROJECT,
  phoneLink,
} from "./companyContent";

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

test("custom project details are trimmed and the default cover can be restored independently", () => {
  const card = { title: "  Особый проект  ", description: "  По чертежу  ", image: "" };
  const company = companyUpdateSchema.parse({ ...DEFAULT_COMPANY, customProject: card });
  assert.deepEqual(company.customProject, {
    title: "Особый проект",
    description: "По чертежу",
    image: "",
  });
  for (const patch of [
    { title: " " },
    { title: "а".repeat(121) },
    { description: "а".repeat(301) },
    { image: "/media/company/photo.jpg" },
    { image: "/media/profiles/e330d5de-2ab1-428c-92be-db43cbd761dc.webp" },
    { image: "https://example.org/photo.jpg" },
    { image: "/media/company/../e330d5de-2ab1-428c-92be-db43cbd761dc.png" },
    { url: "/other" },
  ]) {
    assert.equal(
      companyUpdateSchema.safeParse({
        ...DEFAULT_COMPANY,
        customProject: { ...card, ...patch },
      }).success,
      false,
    );
  }
  for (const ext of ["jpg", "png", "webp"]) {
    const image = "/media/company/e330d5de-2ab1-428c-92be-db43cbd761dc." + ext;
    const parsed = companyContentSchema.parse({
      ...DEFAULT_COMPANY,
      customProject: { ...card, image },
    });
    assert.equal(parsed.customProject.image, image);
    assert.deepEqual(parsed.photos, []);
  }
});

test("legacy company files keep existing content and revisions through card migration and writes", async () => {
  const directory = await mkdtemp(join(tmpdir(), "brandalum-card-"));
  const file = join(directory, "admin-state.json");
  const previous = process.env.BRANDALUM_DATA_DIR;
  process.env.BRANDALUM_DATA_DIR = directory;
  try {
    const { customProject, ...legacy } = structuredClone(DEFAULT_COMPANY);
    assert.deepEqual(customProject, DEFAULT_CUSTOM_PROJECT);
    legacy.name = "Мастерская";
    legacy.photos.push({
      src: "/media/company/e330d5de-2ab1-428c-92be-db43cbd761dc.png",
      alt: "Образец",
    });
    assert.equal(companyUpdateSchema.safeParse(legacy).success, false);
    const initial = await readState();
    assert.equal(initial.company, undefined);
    const original = JSON.stringify({ ...initial, company: legacy, companyRevision: 8 });
    await writeFile(file, original);
    const loaded = await readState();
    assert.deepEqual(loaded.company, { ...legacy, customProject: DEFAULT_CUSTOM_PROJECT });
    assert.equal(loaded.companyRevision, 8);
    assert.equal(await readFile(file, "utf8"), original);
    const custom = {
      title: "Перегородка по вашему чертежу",
      description: "Опишите задачу.",
      image: "/media/company/e330d5de-2ab1-428c-92be-db43cbd761dc.webp",
    };
    await updateState((state) => {
      assert.ok(state.company);
      state.company.customProject = custom;
      state.companyRevision++;
    });
    const saved = await readState();
    assert.deepEqual(saved.company, { ...legacy, customProject: custom });
    assert.equal(saved.companyRevision, 9);
    assert.deepEqual(saved.pricing, initial.pricing);
    assert.equal(saved.revision, initial.revision);
  } finally {
    if (previous === undefined) delete process.env.BRANDALUM_DATA_DIR;
    else process.env.BRANDALUM_DATA_DIR = previous;
    await unlink(file).catch((e: NodeJS.ErrnoException) => {
      if (e.code !== "ENOENT") throw e;
    });
    await rmdir(directory);
  }
});

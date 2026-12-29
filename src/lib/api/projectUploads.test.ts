import { test } from "node:test";
import assert from "node:assert/strict";
import { PROJECT_CHUNK_BYTES, projectRequestSchema } from "../projectRequest";
import { ProjectUploads } from "./projectUploads.server";

const contact = { name: "Анна", phone: "+7 999 111 22 33" };
const files = [
  { name: "размеры.pdf", size: PROJECT_CHUNK_BYTES - 2 },
  { name: "вид.jpg", size: 6 },
];

test("an individual order needs an attachment or a non-blank comment", async () => {
  assert.equal(
    projectRequestSchema.safeParse({ contact: { ...contact, message: "  " }, files: [] }).success,
    false,
  );
  assert.equal(
    projectRequestSchema.safeParse({
      contact,
      files: [...files, { name: "plan.zip", size: 20 * 1024 * 1024 }],
    }).success,
    false,
  );
  const request = projectRequestSchema.parse({
    contact: { ...contact, message: " Заказать по размерам " },
    files: [],
  });
  const uploads = new ProjectUploads(async ({ contact }, parts) => {
    assert.equal(contact.message, "Заказать по размерам");
    assert.equal(parts.length, 0);
  });
  assert.deepEqual(await uploads.start("guest", request), { ok: true });
});

test("chunk boundaries can split an attachment; only a completed upload is delivered once", async () => {
  let count = 0;
  const uploads = new ProjectUploads(async (_, parts) => {
    count++;
    assert.deepEqual(
      parts.map((f) => f.name),
      files.map((f) => f.name),
    );
    assert.equal(parts[0].content.length, files[0].size);
    assert.deepEqual(parts[1].content, Buffer.from([1, 1, 2, 3, 4, 5]));
  });
  const start = await uploads.start("user", projectRequestSchema.parse({ contact, files }));
  assert.ok(start.ok && start.uploadId);
  const id = start.uploadId;
  const first = Buffer.alloc(PROJECT_CHUNK_BYTES, 1);
  const last = Buffer.from([2, 3, 4, 5]);
  assert.equal((await uploads.append("other", id, 0, first)).ok, false);
  assert.equal((await uploads.append("user", id, 0, last)).ok, false);
  assert.deepEqual(await uploads.append("user", id, 0, first), start);
  assert.equal((await uploads.append("user", id, 0, first)).ok, false);
  assert.equal(count, 0);
  assert.deepEqual(await uploads.append("user", id, first.length, last), { ok: true });
  assert.equal((await uploads.append("user", id, first.length, last)).ok, false);
  assert.equal(count, 1);
});

test("a failed mail delivery releases the slot and a retry can succeed", async () => {
  let count = 0;
  const uploads = new ProjectUploads(async () => {
    if (!count++) throw new Error("test SMTP error");
  });
  const request = projectRequestSchema.parse({
    contact: { ...contact, message: "Проверка" },
    files: [],
  });
  await assert.rejects(uploads.start("user", request), /SMTP/);
  for (let i = 0; i < 4; i++) assert.deepEqual(await uploads.start("user", request), { ok: true });
  assert.equal((await uploads.start("user", request)).ok, false);
  assert.deepEqual(await uploads.start("another", request), { ok: true });
});

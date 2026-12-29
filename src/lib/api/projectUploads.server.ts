import { randomUUID } from "node:crypto";
import { PROJECT_MAX_BYTES } from "../customProject";
import { PROJECT_CHUNK_BYTES, type ProjectRequest, type ProjectResult } from "../projectRequest";

type Upload = {
  client: string;
  request: ProjectRequest;
  buffer: Buffer;
  offset: number;
  expiry: NodeJS.Timeout;
};
export type DeliverProject = (
  request: ProjectRequest,
  files: { name: string; content: Buffer }[],
) => Promise<void>;

// Single PM2 process. Files never enter public storage. Reserve the complete size
// up front and count it against the limit until SMTP is finished.
const MAX_RESERVED = 4 * PROJECT_MAX_BYTES;
const BUSY = { ok: false, error: "Сейчас много заявок. Попробуйте через минуту." } as const;
const EXPIRED = { ok: false, error: "Загрузка прервалась. Отправьте заявку ещё раз." } as const;

export class ProjectUploads {
  private pending = new Map<string, Upload>();
  private recent = new Map<string, number[]>();
  private reserved = 0;
  private sending = new Set<string>();

  constructor(private readonly deliver: DeliverProject) {}

  async start(client: string, request: ProjectRequest): Promise<ProjectResult> {
    const now = Date.now();
    for (const [key, times] of this.recent) {
      if (times[times.length - 1] <= now - 60_000) this.recent.delete(key);
    }
    const attempts = (this.recent.get(client) ?? []).filter((t) => t > now - 60_000);
    if (this.recent.size > 2000 || attempts.length >= 5 || this.sending.has(client))
      return { ok: false, error: "Подождите минуту перед повторной отправкой." };
    this.recent.set(client, [...attempts, now]);

    const total = request.files.reduce((sum, f) => sum + f.size, 0);
    if (!total) return this.send(client, request, Buffer.alloc(0));
    if (
      this.pending.size >= 40 ||
      this.reserved + total > MAX_RESERVED ||
      [...this.pending.values()].filter((entry) => entry.client === client).length >= 2
    )
      return BUSY;

    const uploadId = randomUUID();
    const buffer = Buffer.alloc(total);
    const expiry = setTimeout(() => {
      if (this.pending.delete(uploadId)) this.reserved -= total;
    }, 5 * 60_000).unref();
    this.pending.set(uploadId, { client, request, buffer, offset: 0, expiry });
    this.reserved += total;
    return { ok: true, uploadId };
  }

  async append(
    client: string,
    uploadId: string,
    offset: number,
    chunk: Buffer,
  ): Promise<ProjectResult> {
    const entry = this.pending.get(uploadId);
    if (
      !entry ||
      entry.client !== client ||
      entry.offset !== offset ||
      chunk.length !== Math.min(PROJECT_CHUNK_BYTES, entry.buffer.length - offset)
    )
      return EXPIRED;

    chunk.copy(entry.buffer, offset);
    entry.offset += chunk.length;
    if (entry.offset < entry.buffer.length) {
      entry.expiry.refresh();
      return { ok: true, uploadId };
    }
    // Consume before the first await. Replaying the last chunk cannot send a second email.
    clearTimeout(entry.expiry);
    this.pending.delete(uploadId);
    try {
      return await this.send(client, entry.request, entry.buffer);
    } finally {
      this.reserved -= entry.buffer.length;
    }
  }

  private async send(
    client: string,
    request: ProjectRequest,
    buffer: Buffer,
  ): Promise<ProjectResult> {
    if (this.sending.has(client) || this.sending.size >= 8) return BUSY;
    this.sending.add(client);
    try {
      let cursor = 0;
      const files = request.files.map(({ name, size }) => {
        const content = buffer.subarray(cursor, cursor + size);
        cursor += size;
        return { name, content };
      });
      await this.deliver(request, files);
      return { ok: true };
    } finally {
      this.sending.delete(client);
    }
  }
}

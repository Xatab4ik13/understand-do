import { getRequestHeader } from "@tanstack/react-start/server";
import type { ProjectRequest, ProjectResult } from "../projectRequest";
import { requireSameOrigin } from "./admin.server";
import { readState } from "./adminStore.server";
import { currentDealer } from "./dealer.server";
import { ProjectFileError, sendProjectMail } from "./customProjectMail.server";
import { ProjectUploads } from "./projectUploads.server";

const uploads = new ProjectUploads(async ({ contact }, files) => {
  // Only a current personal session can identify a dealer. The editable contact
  // details on a request are kept separate from this verified identity.
  const dealer = process.env.SESSION_SECRET ? await currentDealer(await readState()) : null;
  await sendProjectMail(contact, files, dealer);
});

export async function receiveProject(
  data: ProjectRequest | { uploadId: string; offset: number; chunk: File },
): Promise<ProjectResult> {
  requireSameOrigin();
  const client =
    getRequestHeader("x-real-ip") ||
    getRequestHeader("x-forwarded-for")?.split(",").pop()?.trim() ||
    "direct";
  try {
    if ("chunk" in data) {
      return await uploads.append(
        client,
        data.uploadId,
        data.offset,
        Buffer.from(await data.chunk.arrayBuffer()),
      );
    }
    return await uploads.start(client, data);
  } catch (err) {
    if (err instanceof ProjectFileError) return { ok: false, error: err.message };
    const smtp = err as { code?: string; responseCode?: number };
    console.error("[project] delivery failed", smtp?.code ?? "SMTP", smtp?.responseCode);
    if (smtp?.responseCode === 552)
      return {
        ok: false,
        error: "Почтовый сервер отклонил письмо. Уменьшите размер вложений и повторите отправку.",
      };
    return { ok: false, error: "Не удалось отправить заявку. Попробуйте ещё раз позже." };
  }
}

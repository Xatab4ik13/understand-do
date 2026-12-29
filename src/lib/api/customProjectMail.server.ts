import { projectContactSchema, projectFilesError, type ProjectContact } from "../customProject";
import type { DealerIdentity } from "../dealerIdentity";
import { getFrom, getRecipient, getTransporter } from "./mailer.server";

export class ProjectFileError extends Error {
  override name = "ProjectFileError";
}

type ProjectFile = { name: string; content: Buffer };

function contentType(ext: string, content: Buffer) {
  const header = content.subarray(0, 8).toString("hex");
  // Legacy Office files share a container signature. Verify the expected stream too.
  const oleStream = (name: string) =>
    header === "d0cf11e0a1b11ae1" && content.includes(Buffer.from(name + "\0", "utf16le"));
  const zip = header.startsWith("504b0304");
  switch (ext) {
    case "pdf":
      return header.startsWith("255044462d") && "application/pdf";
    case "jpg":
    case "jpeg":
      return header.startsWith("ffd8ff") && "image/jpeg";
    case "png":
      return header === "89504e470d0a1a0a" && "image/png";
    case "dwg":
      return /^AC10\d{2}$/.test(content.subarray(0, 6).toString("latin1")) && "image/vnd.dwg";
    case "doc":
      return oleStream("WordDocument") && "application/msword";
    case "xls":
      return (oleStream("Workbook") || oleStream("Book")) && "application/vnd.ms-excel";
    case "zip":
      return (zip || header.startsWith("504b0506")) && "application/zip";
    // The ZIP directory contains the Office part names. Never extract user archives.
    case "docx":
      return (
        zip &&
        content.includes("[Content_Types].xml") &&
        content.includes("word/document.xml") &&
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
    case "xlsx":
      return (
        zip &&
        content.includes("[Content_Types].xml") &&
        content.includes("xl/workbook.xml") &&
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
  }
}

export function projectMailContent(
  contact: ProjectContact,
  files: ProjectFile[],
  dealer: DealerIdentity | null,
) {
  const data = projectContactSchema.parse(contact);
  const error = projectFilesError(
    files.map(({ name, content }) => ({ name, size: content.length })),
  );
  if (error) throw new ProjectFileError(error);
  const attachments = files.map(({ name, content }) => {
    const ext = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
    const mime = contentType(ext, content);
    if (!mime)
      throw new ProjectFileError(
        `Содержимое файла «${name}» не соответствует формату ${ext.toUpperCase()}. Проверьте файл и прикрепите его заново.`,
      );
    return { filename: name, content, contentType: mime };
  });
  const lines = [
    "Заявка на индивидуальный проект",
    "",
    `Имя: ${data.name}`,
    `Телефон: ${data.phone}`,
    `Электронная почта: ${data.email || "не указана"}`,
  ];
  if (dealer) {
    lines.push(
      "",
      "Данные из учётной записи дилера",
      `Дилер: ${dealer.name}`,
      `Логин: ${dealer.login}`,
      `Почта дилера: ${dealer.email || "не указана"}`,
    );
  }
  if (files.length)
    lines.push("", `Вложения (${files.length})`, ...files.map((f) => "• " + f.name));
  if (data.message) lines.push("", "Описание проекта", data.message);
  return {
    subject: `Brand Alum — индивидуальный проект · ${data.name}`,
    replyTo:
      data.email || projectContactSchema.shape.email.safeParse(dealer?.email).data || undefined,
    text: lines.join("\n"),
    attachments,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}

export async function sendProjectMail(
  contact: ProjectContact,
  files: ProjectFile[],
  dealer: DealerIdentity | null,
): Promise<void> {
  const mail = projectMailContent(contact, files, dealer);
  await getTransporter().sendMail({ from: getFrom(), to: getRecipient(), ...mail });
}

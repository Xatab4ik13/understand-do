import { z } from "zod";

export const PROJECT_MAX_BYTES = 20 * 1024 * 1024;
export const PROJECT_MAX_FILES = 10;
const extensions = ["pdf", "jpg", "jpeg", "png", "doc", "docx", "xls", "xlsx", "dwg", "zip"];
export const PROJECT_ACCEPT = extensions.map((ext) => "." + ext).join(",");

export const projectContactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Укажите имя")
    .max(100, "Сократите имя до 100 символов")
    .regex(/^[^\r\n\p{Cc}]+$/u, "Укажите имя в одну строку"),
  phone: z
    .string()
    .trim()
    .refine((phone) => {
      const digits = phone.replace(/\D/g, "").length;
      return (
        phone.length <= 30 && /^\+?[\d ()\u00a0-]+$/.test(phone) && digits >= 6 && digits <= 15
      );
    }, "Укажите телефон, например +7 (999) 123-45-67"),
  email: z
    .string()
    .trim()
    .pipe(
      z
        .string()
        .email("Проверьте адрес электронной почты")
        .max(254, "Слишком длинный адрес почты")
        .or(z.literal("")),
    )
    .default(""),
  message: z.string().trim().max(5000, "Сократите описание проекта до 5000 символов").default(""),
  website: z.string().max(0, "Оставьте это поле пустым").default(""),
});
export type ProjectContact = z.infer<typeof projectContactSchema>;

export function projectFilesError(files: readonly { name: string; size: number }[]): string | null {
  if (files.length > PROJECT_MAX_FILES) return `Прикрепите не более ${PROJECT_MAX_FILES} файлов.`;
  let total = 0;
  for (const { name, size } of files) {
    const dot = name.lastIndexOf(".");
    if (
      !name ||
      name.length > 255 ||
      name !== name.trim() ||
      name.startsWith(".") ||
      /[\\/:*?"<>|\p{Cc}\p{Cf}]/u.test(name)
    ) {
      return "Переименуйте файл. В имени не должно быть пути или служебных символов.";
    }
    if (dot < 1 || !extensions.includes(name.slice(dot + 1).toLowerCase())) {
      return "Поддерживаются PDF, JPG, JPEG, PNG, DOC, DOCX, XLS, XLSX, DWG и ZIP.";
    }
    if (!Number.isSafeInteger(size) || size <= 0) {
      return `Файл «${name}» пуст или недоступен. Выберите другой файл.`;
    }
    total += size;
    if (total > PROJECT_MAX_BYTES) return "Общий размер файлов не должен превышать 20 МБ.";
  }
  return null;
}

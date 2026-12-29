import { z } from "zod";

export const MAX_COMPANY_PHOTOS = 12;
export const companyPhotoName = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.(jpg|png|webp)$/;
const photoPath = "/media/company/";

export function phoneLink(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8")) return "tel:+7" + digits.slice(1);
  return "tel:" + (phone.startsWith("+") ? "+" : "") + digits;
}

export const companyContentSchema = z
  .object({
    name: z.string().trim().min(1, "Укажите название компании").max(160),
    description: z.string().trim().max(6000),
    address: z.string().trim().max(500),
    phone: z
      .string()
      .trim()
      .max(40)
      .refine(
        (phone) =>
          !phone || (/^\+?[\d ()-]+$/.test(phone) && /^\d{5,15}$/.test(phone.replace(/\D/g, ""))),
        "Укажите номер телефона с кодом города или страны",
      ),
    email: z.string().trim().max(254).email("Проверьте адрес электронной почты").or(z.literal("")),
    hours: z.string().trim().max(300),
    photos: z
      .array(
        z
          .object({
            src: z
              .string()
              .refine(
                (src) =>
                  src.startsWith(photoPath) && companyPhotoName.test(src.slice(photoPath.length)),
                "Неверный адрес фотографии",
              ),
            alt: z.string().trim().max(160),
          })
          .strict(),
      )
      .max(MAX_COMPANY_PHOTOS),
  })
  .strict();

export type CompanyContent = z.infer<typeof companyContentSchema>;
export type CompanySnapshot = { content: CompanyContent; revision: number };

export const DEFAULT_COMPANY: CompanyContent = {
  name: "Brand Alum",
  description: "Производство межкомнатных алюминиевых стеклянных перегородок в Москве.",
  address: "Москва, Симферопольское шоссе 15/1, 3-й этаж",
  phone: "89060640955",
  email: "zakaz@brandalum.ru",
  hours: "",
  photos: [],
};

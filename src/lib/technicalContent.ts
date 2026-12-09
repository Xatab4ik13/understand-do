import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);
export const technicalImageSchema = z
  .object({
    src: z.string().regex(/^\/(img\/technical|media\/technical)\/[A-Za-z0-9._-]+$/),
    alt: text(200),
    width: z.number().int().min(1).max(10000),
    height: z.number().int().min(1).max(10000),
  })
  .strict();
export const technicalSectionSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,40}$/),
    nav: text(60),
    eyebrow: text(80),
    title: text(160).min(1),
    items: z.array(z.object({ label: text(80), text: text(300) }).strict()).max(20),
    note: text(600),
    images: z.array(technicalImageSchema).max(6),
  })
  .strict();
export const technicalContentSchema = z
  .object({
    eyebrow: text(120),
    title: text(120).min(1),
    lead: text(600),
    heroImage: technicalImageSchema,
    sections: z.array(technicalSectionSchema).max(40),
    footerTitle: text(200),
    footerFeatures: z.array(text(80)).max(6),
    footerCaption: text(80),
  })
  .strict();
export type TechnicalContent = z.infer<typeof technicalContentSchema>;
export type TechnicalSectionContent = z.infer<typeof technicalSectionSchema>;
export type TechnicalImageContent = z.infer<typeof technicalImageSchema>;

const plinthNote =
  "* Максимальная толщина плинтуса 10 мм; для плинтуса 16 мм необходимо сделать проставку 6 мм.";

export const DEFAULT_TECHNICAL: TechnicalContent = {
  eyebrow: "Алюминиевые раздвижные перегородки",
  title: "Техническая информация",
  lead: "Техническая документация. Типы систем и разрезы узлов.",
  heroImage: {
    src: "/img/technical/interior.webp",
    alt: "Алюминиевая раздвижная перегородка Brand Alum в современном интерьере",
    width: 790,
    height: 779,
  },
  sections: [
    {
      id: "types-1-2",
      nav: "Типы 1 и 2",
      eyebrow: "Тип 1 · Тип 2",
      title: "Створки вдоль стены",
      items: [
        { label: "Тип №1", text: "1 створка вдоль стены" },
        { label: "Тип №2", text: "2 створки вдоль стены" },
      ],
      note: plinthNote,
      images: [{ src: "/img/technical/type-1-2.webp", alt: "Типы №1 и №2 — створки вдоль стены", width: 489, height: 695 }],
    },
    {
      id: "type-2-sync",
      nav: "Синхронное открытие",
      eyebrow: "Тип 2",
      title: "Синхронное открытие",
      items: [
        { label: "Тип №2", text: "2 створки" },
        { label: "Открытие", text: "Синхронное" },
      ],
      note: plinthNote,
      images: [{ src: "/img/technical/type-2-sync.webp", alt: "Тип №2 — синхронное открытие", width: 555, height: 791 }],
    },
    {
      id: "type-3",
      nav: "Тип 3",
      eyebrow: "Тип 3",
      title: "Активные и стационарные",
      items: [
        { label: "Тип №3", text: "2 активные створки" },
        { label: "Тип №3", text: "1 стационарная, 1 активная" },
      ],
      note: "",
      images: [
        { src: "/img/technical/type-3-active.webp", alt: "Тип №3 — две активные створки", width: 557, height: 785 },
        { src: "/img/technical/type-3-fixed.webp", alt: "Тип №3 — одна стационарная и одна активная створка", width: 439, height: 923 },
      ],
    },
    {
      id: "types-4-6",
      nav: "Типы 4 и 6",
      eyebrow: "Тип 4 · Тип 6",
      title: "Каскад и схема 2+1",
      items: [
        { label: "Тип №6", text: "Каскад, 3 полотна" },
        { label: "Тип №4", text: "2 стационарные и 1 активная" },
      ],
      note: "",
      images: [{ src: "/img/technical/type-4-6.webp", alt: "Типы №4 и №6 — каскад и схема 2+1", width: 558, height: 789 }],
    },
    {
      id: "type-5",
      nav: "Тип 5",
      eyebrow: "Тип 5",
      title: "Схема 2+2",
      items: [{ label: "Тип №5", text: "2 стационарные створки и 2 активные" }],
      note: "",
      images: [{ src: "/img/technical/type-5.webp", alt: "Тип №5 — схема 2+2", width: 524, height: 737 }],
    },
  ],
  footerTitle: "Алюминиевые перегородки для современных интерьеров",
  footerFeatures: ["Премиальный дизайн", "Индивидуальный размер", "Доступные цены"],
  footerCaption: "Brandalum.ru",
};

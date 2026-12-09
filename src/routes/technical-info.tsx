import { createFileRoute } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { Lightbox, type LightboxImage } from "@/components/Lightbox";

export const Route = createFileRoute("/technical-info")({
  head: () => ({
    meta: [
      { title: "Техническая информация — Brand Alum" },
      {
        name: "description",
        content: "Техническая документация Brand Alum: типы алюминиевых раздвижных перегородок, схемы открытия и разрезы узлов.",
      },
      { property: "og:title", content: "Техническая информация — Brand Alum" },
      {
        property: "og:description",
        content: "Типы систем и технические разрезы алюминиевых раздвижных перегородок Brand Alum.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TechnicalInfoPage,
});

type TechnicalImage = NonNullable<LightboxImage> & { width: number; height: number };

const drawings = {
  types12: { src: "/img/technical/type-1-2.webp", alt: "Типы №1 и №2 — створки вдоль стены", width: 489, height: 695 },
  type2Sync: { src: "/img/technical/type-2-sync.webp", alt: "Тип №2 — синхронное открытие", width: 555, height: 791 },
  type3Active: { src: "/img/technical/type-3-active.webp", alt: "Тип №3 — две активные створки", width: 557, height: 785 },
  type3Fixed: { src: "/img/technical/type-3-fixed.webp", alt: "Тип №3 — одна стационарная и одна активная створка", width: 439, height: 923 },
  types46: { src: "/img/technical/type-4-6.webp", alt: "Типы №4 и №6 — каскад и схема 2+1", width: 558, height: 789 },
  type5: { src: "/img/technical/type-5.webp", alt: "Тип №5 — схема 2+2", width: 524, height: 737 },
} satisfies Record<string, TechnicalImage>;

function DrawingButton({ image, onOpen }: { image: TechnicalImage; onOpen: (image: LightboxImage) => void }) {
  return (
    <button
      type="button"
      aria-label={`Увеличить чертёж: ${image.alt}`}
      onClick={() => onOpen(image)}
      className="group relative flex min-h-[360px] w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-2xl bg-technical-paper p-4 shadow-[0_24px_70px_color-mix(in_oklab,var(--technical-accent)_10%,transparent)] md:min-h-[500px] md:p-8"
    >
      <span className="absolute left-5 top-5 h-px w-10 bg-technical-accent" />
      <img
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        loading="lazy"
        decoding="async"
        className="max-h-[450px] w-auto max-w-full object-contain transition-transform duration-500 group-hover:scale-[1.02] md:max-h-[550px]"
      />
    </button>
  );
}

function TechnicalSection({
  id,
  index,
  eyebrow,
  title,
  items,
  note,
  children,
  onOpen,
}: {
  id: string;
  index: string;
  eyebrow: string;
  title: string;
  items: { label: string; text: string }[];
  note?: string;
  children: (onOpen: (image: LightboxImage) => void) => ReactNode;
  onOpen: (image: LightboxImage) => void;
}) {
  return (
    <section id={id} className="scroll-mt-28 border-b border-technical-line/50 py-12 md:py-20">
      <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <div className="flex items-center gap-4">
            <span className="font-serif text-4xl italic leading-none text-technical-accent/60">{index}</span>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-technical-accent">{eyebrow}</p>
          </div>
          <h2 className="mt-6 font-display text-3xl font-semibold leading-tight text-technical-foreground md:text-5xl">{title}</h2>
          <div className="mt-9 space-y-3">
            {items.map((item) => (
              <div key={`${item.label}-${item.text}`} className="rounded-xl border border-technical-line/35 bg-technical-card p-5">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-technical-accent">{item.label}</p>
                <p className="mt-2 text-base font-medium text-technical-foreground">{item.text}</p>
              </div>
            ))}
          </div>
          {note && <p className="mt-7 max-w-md text-sm leading-relaxed text-technical-muted">{note}</p>}
        </div>
        {children(onOpen)}
      </div>
    </section>
  );
}

function TechnicalInfoPage() {
  const [lightbox, setLightbox] = useState<LightboxImage>(null);
  const plinthNote = "* Максимальная толщина плинтуса 10 мм; для плинтуса 16 мм необходимо сделать проставку 6 мм.";

  return (
    <div className="min-h-screen bg-technical text-technical-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-12">
        <section className="grid overflow-hidden rounded-3xl border border-technical-line/50 bg-technical-card lg:grid-cols-2">
          <div className="flex flex-col justify-center p-7 md:p-12 lg:order-2 lg:p-14">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-technical-accent md:text-sm">
              Алюминиевые раздвижные перегородки
            </p>
            <h1 className="mt-7 font-display text-4xl font-semibold leading-[1.04] text-technical-foreground md:text-6xl">
              Техническая
              <span className="mt-1 block font-serif font-normal italic text-technical-accent">информация</span>
            </h1>
            <div className="mt-8 h-px w-16 bg-technical-accent" />
            <p className="mt-7 max-w-md text-base leading-relaxed text-technical-muted md:text-lg">
              Техническая документация. Типы систем и разрезы узлов.
            </p>
          </div>
          <div className="relative min-h-[280px] lg:order-1 lg:min-h-[520px]">
            <img
              src="/img/technical/interior.webp"
              alt="Алюминиевая раздвижная перегородка Brand Alum в современном интерьере"
              width={790}
              height={779}
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        </section>

        <nav aria-label="Разделы технической документации" className="mt-8 flex flex-wrap gap-x-7 gap-y-3 border-b border-technical-line/50 pb-7 md:mt-10">
          {[
            ["#types-1-2", "Типы 1 и 2"],
            ["#type-2-sync", "Синхронное открытие"],
            ["#type-3", "Тип 3"],
            ["#types-4-6", "Типы 4 и 6"],
            ["#type-5", "Тип 5"],
          ].map(([href, label]) => (
            <a key={href} href={href} className="text-sm font-medium text-technical-muted underline decoration-technical-line/0 underline-offset-8 transition-[color,text-decoration-color] hover:text-technical-accent hover:decoration-technical-accent/70">
              {label}
            </a>
          ))}
        </nav>

        <div>
          <TechnicalSection
            id="types-1-2"
            index="01"
            eyebrow="Тип 1 · Тип 2"
            title="Створки вдоль стены"
            items={[
              { label: "Тип №1", text: "1 створка вдоль стены" },
              { label: "Тип №2", text: "2 створки вдоль стены" },
            ]}
            note={plinthNote}
            onOpen={setLightbox}
          >
            {(onOpen) => <DrawingButton image={drawings.types12} onOpen={onOpen} />}
          </TechnicalSection>

          <TechnicalSection
            id="type-2-sync"
            index="02"
            eyebrow="Тип 2"
            title="Синхронное открытие"
            items={[
              { label: "Тип №2", text: "2 створки" },
              { label: "Открытие", text: "Синхронное" },
            ]}
            note={plinthNote}
            onOpen={setLightbox}
          >
            {(onOpen) => <DrawingButton image={drawings.type2Sync} onOpen={onOpen} />}
          </TechnicalSection>

          <TechnicalSection
            id="type-3"
            index="03"
            eyebrow="Тип 3"
            title="Активные и стационарные"
            items={[
              { label: "Тип №3", text: "2 активные створки" },
              { label: "Тип №3", text: "1 стационарная, 1 активная" },
            ]}
            onOpen={setLightbox}
          >
            {(onOpen) => (
              <div className="grid gap-4 sm:grid-cols-2">
                <DrawingButton image={drawings.type3Active} onOpen={onOpen} />
                <DrawingButton image={drawings.type3Fixed} onOpen={onOpen} />
              </div>
            )}
          </TechnicalSection>

          <TechnicalSection
            id="types-4-6"
            index="04"
            eyebrow="Тип 4 · Тип 6"
            title="Каскад и схема 2+1"
            items={[
              { label: "Тип №6", text: "Каскад, 3 полотна" },
              { label: "Тип №4", text: "2 стационарные и 1 активная" },
            ]}
            onOpen={setLightbox}
          >
            {(onOpen) => <DrawingButton image={drawings.types46} onOpen={onOpen} />}
          </TechnicalSection>

          <TechnicalSection
            id="type-5"
            index="05"
            eyebrow="Тип 5"
            title="Схема 2+2"
            items={[{ label: "Тип №5", text: "2 стационарные створки и 2 активные" }]}
            onOpen={setLightbox}
          >
            {(onOpen) => <DrawingButton image={drawings.type5} onOpen={onOpen} />}
          </TechnicalSection>
        </div>

        <section className="mt-16 grid overflow-hidden rounded-3xl border border-technical-line/50 bg-technical-card md:mt-24 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="relative min-h-[280px] lg:min-h-[420px]">
            <img
              src="/img/technical/interior.webp"
              alt="Алюминиевые перегородки Brand Alum для современных интерьеров"
              width={790}
              height={779}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
          <div className="p-7 md:p-12">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-technical-accent">Brandalum</p>
            <h2 className="mt-5 max-w-xl font-display text-3xl font-semibold leading-tight text-technical-foreground md:text-4xl">
              Алюминиевые перегородки для современных интерьеров
            </h2>
            <div className="mt-9 space-y-5 border-t border-technical-line/50 pt-7">
              {["Премиальный дизайн", "Индивидуальный размер", "Доступные цены"].map((feature, index) => (
                <div key={feature} className="flex items-center gap-5">
                  <span className="font-serif text-xl italic text-technical-accent">0{index + 1}</span>
                  <p className="text-sm font-medium text-technical-foreground md:text-base">{feature}</p>
                </div>
              ))}
            </div>
            <p className="mt-10 text-sm text-technical-muted">Brandalum.ru</p>
          </div>
        </section>
      </main>
      <Lightbox image={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}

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
      className="group flex min-h-[340px] w-full cursor-zoom-in items-center justify-center rounded-xl bg-background p-4 md:min-h-[480px] md:p-7"
    >
      <img
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        loading="lazy"
        decoding="async"
        className="max-h-[440px] w-auto max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.015] md:max-h-[540px]"
      />
    </button>
  );
}

function TechnicalSection({
  id,
  eyebrow,
  title,
  items,
  note,
  children,
  onOpen,
}: {
  id: string;
  eyebrow: string;
  title: string;
  items: { label: string; text: string }[];
  note?: string;
  children: (onOpen: (image: LightboxImage) => void) => ReactNode;
  onOpen: (image: LightboxImage) => void;
}) {
  return (
    <section id={id} className="mt-8 scroll-mt-28 rounded-3xl bg-card p-6 md:p-10">
      <div className="grid items-center gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">{eyebrow}</p>
          <h2 className="mt-4 font-display text-3xl font-semibold leading-tight text-foreground md:text-4xl">{title}</h2>
          <div className="mt-8 space-y-3">
            {items.map((item) => (
              <div key={`${item.label}-${item.text}`} className="rounded-2xl bg-background p-5">
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">{item.label}</p>
                <p className="mt-2 text-base font-medium text-foreground">{item.text}</p>
              </div>
            ))}
          </div>
          {note && <p className="mt-6 text-sm leading-relaxed text-muted-foreground">{note}</p>}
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
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-12 md:px-8 md:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Алюминиевые раздвижные перегородки</p>
            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.05] text-foreground md:text-6xl">
              Техническая информация
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Техническая документация. Типы систем и разрезы узлов.
            </p>
          </div>
          <img
            src="/img/technical/interior.webp"
            alt="Алюминиевая раздвижная перегородка Brand Alum в современном интерьере"
            width={790}
            height={779}
            fetchPriority="high"
            decoding="async"
            className="aspect-[4/3] w-full rounded-3xl object-cover"
          />
        </div>

        <nav aria-label="Разделы технической документации" className="mt-12 flex flex-wrap gap-2 md:mt-16">
          {[
            ["#types-1-2", "Типы 1 и 2"],
            ["#type-2-sync", "Синхронное открытие"],
            ["#type-3", "Тип 3"],
            ["#types-4-6", "Типы 4 и 6"],
            ["#type-5", "Тип 5"],
          ].map(([href, label]) => (
            <a key={href} href={href} className="rounded-full bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted">
              {label}
            </a>
          ))}
        </nav>

        <div className="mt-8 md:mt-12">
          <TechnicalSection
            id="types-1-2"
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
            eyebrow="Тип 5"
            title="Схема 2+2"
            items={[{ label: "Тип №5", text: "2 стационарные створки и 2 активные" }]}
            onOpen={setLightbox}
          >
            {(onOpen) => <DrawingButton image={drawings.type5} onOpen={onOpen} />}
          </TechnicalSection>
        </div>

        <section className="mt-16 rounded-3xl bg-foreground p-7 text-background md:mt-24 md:p-12">
          <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight md:text-4xl">
            Алюминиевые перегородки для современных интерьеров
          </h2>
          <div className="mt-9 grid gap-6 border-t border-background/20 pt-7 sm:grid-cols-3">
            <p className="text-sm font-medium md:text-base">Премиальный дизайн</p>
            <p className="text-sm font-medium md:text-base">Индивидуальный размер</p>
            <p className="text-sm font-medium md:text-base">Доступные цены</p>
          </div>
          <p className="mt-10 text-sm text-background/70">Brandalum.ru</p>
        </section>
      </main>
      <Lightbox image={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}

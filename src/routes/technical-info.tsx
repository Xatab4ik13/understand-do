import { createFileRoute } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { Lightbox, type LightboxImage } from "@/components/Lightbox";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getTechnicalContent } from "@/lib/api/admin.functions";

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
  loader: ({ context }) => context.queryClient.ensureQueryData(technicalQuery()),
  component: TechnicalInfoPage,
  errorComponent: () => <p className="p-8">Не удалось загрузить раздел. Обновите страницу.</p>,
  notFoundComponent: () => <p className="p-8">Страница не найдена</p>,
});

type TechnicalImage = NonNullable<LightboxImage> & { width: number; height: number };

const technicalQuery = () =>
  queryOptions({
    queryKey: ["technical-content"],
    queryFn: () => getTechnicalContent(),
    staleTime: 30_000,
  });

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
          {note && <p className="mt-6 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{note}</p>}
        </div>
        {children(onOpen)}
      </div>
    </section>
  );
}

function TechnicalInfoPage() {
  const [lightbox, setLightbox] = useState<LightboxImage>(null);
  const { data } = useSuspenseQuery(technicalQuery());
  const c = data.content;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-12 md:px-8 md:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            {c.eyebrow && <p className="text-sm font-medium text-muted-foreground">{c.eyebrow}</p>}
            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.05] text-foreground md:text-6xl">
              {c.title}
            </h1>
            {c.lead && (
              <p className="mt-6 max-w-xl whitespace-pre-line text-lg leading-relaxed text-muted-foreground">{c.lead}</p>
            )}
          </div>
          <img
            src={c.heroImage.src}
            alt={c.heroImage.alt}
            width={c.heroImage.width}
            height={c.heroImage.height}
            fetchPriority="high"
            decoding="async"
            className="aspect-[4/3] w-full rounded-3xl object-cover"
          />
        </div>

        {c.sections.length > 0 && (
          <nav aria-label="Разделы технической документации" className="mt-12 flex flex-wrap gap-2 md:mt-16">
            {c.sections.map((section) => (
              <a key={section.id} href={`#${section.id}`} className="rounded-full bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted">
                {section.nav || section.title}
              </a>
            ))}
          </nav>
        )}

        <div className="mt-8 md:mt-12">
          {c.sections.map((section) => (
            <TechnicalSection
              key={section.id}
              id={section.id}
              eyebrow={section.eyebrow}
              title={section.title}
              items={section.items}
              {...(section.note ? { note: section.note } : {})}
              onOpen={setLightbox}
            >
              {(onOpen) =>
                section.images.length === 1 && section.images[0] ? (
                  <DrawingButton image={section.images[0]} onOpen={onOpen} />
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {section.images.map((image) => (
                      <DrawingButton key={image.src} image={image} onOpen={onOpen} />
                    ))}
                  </div>
                )
              }
            </TechnicalSection>
          ))}
        </div>

        {(c.footerTitle || c.footerFeatures.length > 0) && (
          <section className="mt-16 rounded-3xl bg-foreground p-7 text-background md:mt-24 md:p-12">
            <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight md:text-4xl">{c.footerTitle}</h2>
            {c.footerFeatures.length > 0 && (
              <div className="mt-9 grid gap-6 border-t border-background/20 pt-7 sm:grid-cols-3">
                {c.footerFeatures.map((f, i) => (
                  <p key={`${i}-${f}`} className="text-sm font-medium md:text-base">{f}</p>
                ))}
              </div>
            )}
            {c.footerCaption && <p className="mt-10 text-sm text-background/70">{c.footerCaption}</p>}
          </section>
        )}
      </main>
      <Lightbox image={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}

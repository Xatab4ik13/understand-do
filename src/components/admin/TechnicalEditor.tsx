import { useState } from "react";
import { queryOptions, useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getTechnicalContent,
  updateTechnicalContent,
  uploadTechnicalImage,
} from "@/lib/api/admin.functions";
import type {
  TechnicalContent,
  TechnicalImageContent,
  TechnicalSectionContent,
} from "@/lib/technicalContent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const technicalQuery = () =>
  queryOptions({ queryKey: ["technical-content"], queryFn: () => getTechnicalContent() });

function measure(file: File) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => reject(new Error("Не удалось прочитать изображение"));
    img.src = url;
  });
}

function ImagePicker({
  label,
  image,
  onChange,
  onRemove,
}: {
  label: string;
  image: TechnicalImageContent | null;
  onChange: (image: TechnicalImageContent) => void;
  onRemove?: () => void;
}) {
  const upload = useServerFn(uploadTechnicalImage);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const size = await measure(file);
      const form = new FormData();
      form.append("file", file);
      form.append("folder", "technical");
      const { src } = await upload({ data: form });
      onChange({ src, alt: image?.alt || label, ...size });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось загрузить");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-xl border border-border bg-background p-3">
      {image && (
        <img src={image.src} alt={image.alt} className="mb-3 h-36 w-full rounded-lg object-contain" />
      )}
      {image && (
        <Input
          aria-label="Подпись к изображению"
          value={image.alt}
          maxLength={200}
          onChange={(e) => onChange({ ...image, alt: e.target.value })}
        />
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-input px-3 text-sm font-medium hover:bg-muted">
          {busy ? "Загрузка…" : image ? "Заменить фото" : "Загрузить фото"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {onRemove && (
          <Button type="button" variant="outline" size="sm" onClick={onRemove}>
            Убрать фото
          </Button>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}

function newSection(sections: TechnicalSectionContent[]): TechnicalSectionContent {
  let n = sections.length + 1;
  while (sections.some((s) => s.id === `section-${n}`)) n++;
  return { id: `section-${n}`, nav: "", eyebrow: "", title: "Новый раздел", items: [], note: "", images: [] };
}

export function TechnicalEditor() {
  const { data } = useQuery(technicalQuery());
  if (!data) return <p className="mt-10 text-sm text-muted-foreground">Загрузка раздела…</p>;
  return <Editor key={data.revision} initial={data.content} revision={data.revision} />;
}

function Editor({ initial, revision }: { initial: TechnicalContent; revision: number }) {
  const [c, setC] = useState<TechnicalContent>(() => structuredClone(initial));
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: useServerFn(updateTechnicalContent),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["technical-content"] }),
  });
  const setSection = (i: number, patch: Partial<TechnicalSectionContent>) =>
    setC((prev) => ({
      ...prev,
      sections: prev.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)),
    }));
  const move = (i: number, d: -1 | 1) =>
    setC((prev) => {
      const sections = [...prev.sections];
      const a = sections[i];
      const b = sections[i + d];
      if (!a || !b) return prev;
      sections[i] = b;
      sections[i + d] = a;
      return { ...prev, sections };
    });
  const dirty = JSON.stringify(c) !== JSON.stringify(initial);

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-5 md:p-7">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold">Техническая информация</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Тексты, фото и разделы страницы. Изменения появятся на сайте после сохранения.
          </p>
        </div>
        <a href="/technical-info" target="_blank" rel="noreferrer" className="text-sm underline">
          Открыть страницу
        </a>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <div>
            <Label htmlFor="tech-eyebrow">Надзаголовок</Label>
            <Input id="tech-eyebrow" className="mt-2" value={c.eyebrow} maxLength={120} onChange={(e) => setC({ ...c, eyebrow: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="tech-title">Заголовок страницы</Label>
            <Input id="tech-title" className="mt-2" value={c.title} maxLength={120} onChange={(e) => setC({ ...c, title: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="tech-lead">Описание</Label>
            <Textarea id="tech-lead" className="mt-2" value={c.lead} maxLength={600} onChange={(e) => setC({ ...c, lead: e.target.value })} />
          </div>
        </div>
        <ImagePicker label="Главное фото" image={c.heroImage} onChange={(heroImage) => setC({ ...c, heroImage })} />
      </div>

      <h3 className="mt-10 text-lg font-semibold">Разделы</h3>
      <div className="mt-4 space-y-6">
        {c.sections.map((s, i) => (
          <div key={i} className="rounded-2xl border border-border p-4 md:p-5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <p className="min-w-0 truncate font-medium">
                {i + 1}. {s.title || "Без названия"}
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" aria-label="Выше" disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
                <Button type="button" variant="outline" size="sm" aria-label="Ниже" disabled={i === c.sections.length - 1} onClick={() => move(i, 1)}>↓</Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (confirm(`Удалить раздел «${s.title}»?`))
                      setC({ ...c, sections: c.sections.filter((_, j) => j !== i) });
                  }}
                >
                  Удалить раздел
                </Button>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor={`s${i}-title`}>Заголовок</Label>
                <Input id={`s${i}-title`} className="mt-2" value={s.title} maxLength={160} onChange={(e) => setSection(i, { title: e.target.value })} />
              </div>
              <div>
                <Label htmlFor={`s${i}-eyebrow`}>Надзаголовок</Label>
                <Input id={`s${i}-eyebrow`} className="mt-2" value={s.eyebrow} maxLength={80} onChange={(e) => setSection(i, { eyebrow: e.target.value })} />
              </div>
              <div>
                <Label htmlFor={`s${i}-nav`}>Название в навигации</Label>
                <Input id={`s${i}-nav`} className="mt-2" value={s.nav} maxLength={60} onChange={(e) => setSection(i, { nav: e.target.value })} />
              </div>
            </div>
            <p className="mt-4 text-sm font-medium">Характеристики</p>
            <div className="mt-2 space-y-2">
              {s.items.map((item, k) => (
                <div key={k} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] gap-2">
                  <Input aria-label="Подпись" value={item.label} maxLength={80} onChange={(e) => setSection(i, { items: s.items.map((it, m) => (m === k ? { ...it, label: e.target.value } : it)) })} />
                  <Input aria-label="Значение" value={item.text} maxLength={300} onChange={(e) => setSection(i, { items: s.items.map((it, m) => (m === k ? { ...it, text: e.target.value } : it)) })} />
                  <Button type="button" variant="outline" size="sm" aria-label="Убрать строку" onClick={() => setSection(i, { items: s.items.filter((_, m) => m !== k) })}>×</Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" disabled={s.items.length >= 20} onClick={() => setSection(i, { items: [...s.items, { label: "", text: "" }] })}>
                Добавить строку
              </Button>
            </div>
            <div className="mt-4">
              <Label htmlFor={`s${i}-note`}>Примечание</Label>
              <Textarea id={`s${i}-note`} className="mt-2" value={s.note} maxLength={600} onChange={(e) => setSection(i, { note: e.target.value })} />
            </div>
            <p className="mt-4 text-sm font-medium">Чертежи и фото</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {s.images.map((img, k) => (
                <ImagePicker
                  key={img.src}
                  label={s.title}
                  image={img}
                  onChange={(image) => setSection(i, { images: s.images.map((x, m) => (m === k ? image : x)) })}
                  onRemove={() => setSection(i, { images: s.images.filter((_, m) => m !== k) })}
                />
              ))}
              {s.images.length < 6 && (
                <ImagePicker label={s.title} image={null} onChange={(image) => setSection(i, { images: [...s.images, image] })} />
              )}
            </div>
          </div>
        ))}
        <Button type="button" variant="outline" disabled={c.sections.length >= 40} onClick={() => setC({ ...c, sections: [...c.sections, newSection(c.sections)] })}>
          Добавить раздел
        </Button>
      </div>

      <h3 className="mt-10 text-lg font-semibold">Финальный блок</h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="tech-footer-title">Заголовок</Label>
          <Input id="tech-footer-title" className="mt-2" value={c.footerTitle} maxLength={200} onChange={(e) => setC({ ...c, footerTitle: e.target.value })} />
        </div>
        {[0, 1, 2].map((k) => (
          <div key={k}>
            <Label htmlFor={`tech-feature-${k}`}>Преимущество {k + 1}</Label>
            <Input
              id={`tech-feature-${k}`}
              className="mt-2"
              value={c.footerFeatures[k] ?? ""}
              maxLength={80}
              onChange={(e) => {
                const f = [0, 1, 2].map((m) => (m === k ? e.target.value : (c.footerFeatures[m] ?? "")));
                setC({ ...c, footerFeatures: f.filter((x, m) => x || m < k) });
              }}
            />
          </div>
        ))}
        <div>
          <Label htmlFor="tech-caption">Подпись</Label>
          <Input id="tech-caption" className="mt-2" value={c.footerCaption} maxLength={80} onChange={(e) => setC({ ...c, footerCaption: e.target.value })} />
        </div>
      </div>

      <div className="sticky bottom-4 mt-8 flex flex-wrap items-center gap-3 rounded-xl bg-card/95 py-2">
        <Button disabled={!dirty || save.isPending} onClick={() => save.mutate({ data: { content: c, revision } })}>
          {save.isPending ? "Сохраняем…" : "Сохранить раздел"}
        </Button>
        <Button type="button" variant="outline" disabled={!dirty} onClick={() => setC(structuredClone(initial))}>
          Отменить правки
        </Button>
        {save.error && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
        {save.isSuccess && !dirty && <p role="status" className="text-sm">Сохранено</p>}
      </div>
    </section>
  );
}

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  companyQuery,
  updateCompanyContent,
  uploadCompanyPhoto,
} from "@/lib/api/company.functions";
import {
  companyUpdateSchema,
  DEFAULT_CUSTOM_PROJECT,
  DEFAULT_PROJECT_IMAGE,
  MAX_COMPANY_PHOTOS,
  type CompanyContent,
  type CompanySnapshot,
  type CustomProjectContent,
} from "@/lib/companyContent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const fields = [
  ["name", "Название компании", 160],
  ["description", "Описание компании", 6000],
  ["phone", "Телефон", 40],
  ["email", "Электронная почта", 254],
  ["address", "Адрес", 500],
  ["hours", "Часы работы", 300],
] as const;

export function CompanyEditor() {
  const qc = useQueryClient();
  const query = companyQuery();
  const { data, error } = useQuery({ ...query, refetchInterval: false });
  // Keep the revision the editor started from, even if the public query is refreshed.
  const [draft, setDraft] = useState<CompanySnapshot | null>(null);
  const [notice, setNotice] = useState("");
  const [uploading, setUploading] = useState<"gallery" | "card" | null>(null);
  const upload = useServerFn(uploadCompanyPhoto);
  const save = useMutation<CompanySnapshot, Error, { data: CompanySnapshot }>({
    mutationFn: useServerFn(updateCompanyContent),
    onSuccess: (saved) => {
      qc.setQueryData(query.queryKey, saved);
      setDraft(null);
    },
  });

  if (!data)
    return error ? (
      <p role="alert">Не удалось загрузить данные компании. Обновите страницу.</p>
    ) : (
      <p>Загрузка данных компании…</p>
    );
  const current = draft ?? data;
  const { content, revision } = current;
  const busy = save.isPending || uploading !== null;
  const card = content.customProject;
  const dirty = !!draft && JSON.stringify(content) !== JSON.stringify(data.content);
  function edit(patch: Partial<CompanyContent>) {
    setNotice("");
    save.reset();
    setDraft({ content: { ...content, ...patch }, revision });
  }
  function editCard(patch: Partial<CustomProjectContent>) {
    edit({ customProject: { ...card, ...patch } });
  }
  async function addPhotos(files: File[], target: "gallery" | "card" = "gallery") {
    if (!files.length) return;
    if (target === "gallery" && content.photos.length + files.length > MAX_COMPANY_PHOTOS) {
      setNotice("Выберите меньше фотографий. Всего можно добавить до " + MAX_COMPANY_PHOTOS + ".");
      return;
    }
    setUploading(target);
    setNotice("");
    save.reset();
    const photos = [...content.photos];
    try {
      for (const file of files) {
        if (file.size > 8 * 1024 * 1024) throw new Error("Файл больше 8 МБ");
        const form = new FormData();
        form.append("file", file);
        const { src } = await upload({ data: form });
        if (target === "card") {
          editCard({ image: src });
          return;
        }
        photos.push({ src, alt: "" });
        edit({ photos: [...photos] });
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Не удалось загрузить фото");
    } finally {
      setUploading(null);
    }
  }

  return (
    <form
      className="rounded-2xl border border-border bg-card p-5 md:p-7"
      onSubmit={(event) => {
        event.preventDefault();
        if (!dirty || busy) return;
        const parsed = companyUpdateSchema.safeParse(content);
        if (!parsed.success) {
          setNotice(parsed.error.issues[0].message);
          return;
        }
        setNotice("");
        save.mutate({ data: { content: parsed.data, revision } });
      }}
    >
      <h2 className="text-xl font-semibold">О компании</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        После сохранения текст и фото появятся на страницах{" "}
        <a className="underline" href="/about" target="_blank" rel="noreferrer">
          «О компании»
        </a>{" "}
        и{" "}
        <a className="underline" href="/contacts" target="_blank" rel="noreferrer">
          «Контакты»
        </a>
        . Пустые поля скрыты. Адрес для получения заявок задаётся отдельно на сервере.
      </p>
      <fieldset disabled={busy} className="mt-6 grid min-w-0 gap-5 sm:grid-cols-2">
        {fields.map(([key, label, maxLength]) => {
          const id = "company-" + key;
          const props = { id, maxLength, value: content[key], className: "mt-2" };
          return (
            <div
              key={key}
              className={key === "name" || key === "description" ? "sm:col-span-2" : ""}
            >
              <Label htmlFor={id}>{label}</Label>
              {key === "description" || key === "hours" || key === "address" ? (
                <Textarea
                  {...props}
                  rows={key === "description" ? 6 : 3}
                  onChange={(e) => edit({ [key]: e.target.value })}
                />
              ) : (
                <Input
                  {...props}
                  required={key === "name"}
                  type={key === "phone" ? "tel" : key === "email" ? "email" : "text"}
                  onChange={(e) => edit({ [key]: e.target.value })}
                />
              )}
            </div>
          );
        })}
      </fieldset>
      <fieldset disabled={busy} className="mt-7 min-w-0">
        <legend className="font-semibold">Фотографии</legend>
        <p className="mt-2 text-sm text-muted-foreground">
          До {MAX_COMPANY_PHOTOS} фото в формате JPG, PNG или WebP. До 8 МБ каждое.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {content.photos.map(({ src, alt }, i) => (
            <div key={src} className="space-y-3 rounded-xl border p-3">
              <img
                src={src}
                alt={alt || "Фото " + (i + 1)}
                className="h-36 w-full rounded-lg bg-muted object-contain"
              />
              <Input
                aria-label={"Описание фото " + (i + 1)}
                placeholder="Описание фото"
                maxLength={160}
                value={alt}
                onChange={(e) =>
                  edit({
                    photos: content.photos.map((photo, j) =>
                      i === j ? { ...photo, alt: e.target.value } : photo,
                    ),
                  })
                }
              />
              <Button
                variant="outline"
                type="button"
                size="sm"
                onClick={() => edit({ photos: content.photos.filter((_, j) => i !== j) })}
              >
                Убрать фото
              </Button>
            </div>
          ))}
        </div>
        {content.photos.length < MAX_COMPANY_PHOTOS && (
          <label className="mt-2 inline-flex h-11 cursor-pointer items-center rounded-full border border-input px-4 text-sm font-medium hover:bg-muted focus-within:ring-2">
            {uploading === "gallery" ? "Загружаем…" : "Добавить фото"}
            <input
              id="company-photos"
              type="file"
              multiple
              className="sr-only"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                void addPhotos(files);
              }}
            />
          </label>
        )}
      </fieldset>
      <fieldset
        disabled={busy}
        className="mt-8 min-w-0 rounded-2xl border border-border p-4 sm:p-5"
      >
        <legend className="px-1 font-semibold">Карточка индивидуального заказа</legend>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Третья карточка на{" "}
          <a href="/" className="underline" target="_blank" rel="noreferrer">
            главной странице
          </a>{" "}
          открывает форму заявки. Текст и обложка изменятся после сохранения.
        </p>
        <div className="mt-4 space-y-4">
          <div>
            <Label htmlFor="custom-project-title">Заголовок карточки</Label>
            <Input
              id="custom-project-title"
              className="mt-2"
              value={card.title}
              required
              maxLength={120}
              onChange={(e) => editCard({ title: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="custom-project-description">Описание карточки</Label>
            <Textarea
              id="custom-project-description"
              className="mt-2"
              rows={3}
              maxLength={300}
              value={card.description}
              onChange={(e) => editCard({ description: e.target.value })}
            />
          </div>
          <div>
            <p className="text-sm font-medium">Обложка</p>
            <img
              src={card.image || DEFAULT_PROJECT_IMAGE}
              alt={card.title}
              className="mt-2 h-40 w-full max-w-sm rounded-xl bg-muted object-contain"
            />
            {!card.image && (
              <p className="mt-1 text-sm text-muted-foreground">Используется исходная обложка.</p>
            )}
            <p className="mt-1 text-sm text-muted-foreground">
              JPG, PNG или WebP до 8 МБ. Фото не попадёт в галерею компании.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <label className="inline-flex h-11 cursor-pointer items-center rounded-full border border-input px-4 text-sm font-medium hover:bg-muted focus-within:ring-2">
                {uploading === "card"
                  ? "Загружаем…"
                  : card.image
                    ? "Заменить фото"
                    : "Загрузить обложку"}
                <input
                  id="custom-project-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void addPhotos([file], "card");
                  }}
                />
              </label>
              {card.image && (
                <Button
                  id="custom-project-reset-image"
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 whitespace-normal"
                  onClick={() => editCard({ image: "" })}
                >
                  Вернуть исходное фото
                </Button>
              )}
            </div>
          </div>
          <Button
            id="custom-project-reset"
            type="button"
            variant="link"
            className="h-auto whitespace-normal px-0 text-left"
            disabled={
              card.title === DEFAULT_CUSTOM_PROJECT.title &&
              card.description === DEFAULT_CUSTOM_PROJECT.description &&
              !card.image
            }
            onClick={() => editCard(DEFAULT_CUSTOM_PROJECT)}
          >
            Вернуть исходные текст и фото
          </Button>
        </div>
      </fieldset>
      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl bg-card/95 py-2 sm:sticky sm:bottom-4">
        <Button type="submit" disabled={busy || !dirty}>
          {save.isPending ? "Сохраняем…" : "Сохранить изменения"}
        </Button>
        <Button
          variant="outline"
          type="button"
          disabled={busy || !draft}
          onClick={() => {
            setDraft(null);
            setNotice("");
            save.reset();
          }}
        >
          Отменить правки
        </Button>
        {notice || save.error ? (
          <p role="alert" className="text-sm text-destructive">
            {notice || save.error?.message}
          </p>
        ) : (
          save.isSuccess && (
            <p role="status" className="text-sm">
              Изменения сохранены
            </p>
          )
        )}
      </div>
    </form>
  );
}

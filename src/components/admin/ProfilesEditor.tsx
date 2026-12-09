import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { updateProfilesContent, uploadTechnicalImage } from "@/lib/api/admin.functions";
import { profilesQuery } from "@/lib/profilesQuery";
import type { ProfileContent, ProfilesContent } from "@/lib/profilesContent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function UploadButton({ label, onUploaded }: { label: string; onUploaded: (src: string) => void }) {
  const upload = useServerFn(uploadTechnicalImage);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col">
      <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-input px-3 text-sm font-medium hover:bg-muted">
        {busy ? "Загрузка…" : label}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true);
            setError(null);
            try {
              const form = new FormData();
              form.append("file", file);
              form.append("folder", "profiles");
              onUploaded((await upload({ data: form })).src);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Не удалось загрузить");
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      {error && <span className="mt-1 text-sm text-destructive">{error}</span>}
    </span>
  );
}

function newProfile(list: ProfileContent[]): ProfileContent {
  let n = list.length + 1;
  while (list.some((p) => p.slug === `profile-${n}`)) n++;
  return { slug: `profile-${n}`, name: "Новый профиль", images: [], scheme: "" };
}

export function ProfilesEditor() {
  const { data } = useQuery(profilesQuery());
  if (!data) return <p className="mt-10 text-sm text-muted-foreground">Загрузка каталога…</p>;
  return <Editor key={data.revision} initial={data.content} revision={data.revision} />;
}

function Editor({ initial, revision }: { initial: ProfilesContent; revision: number }) {
  const [c, setC] = useState<ProfilesContent>(() => structuredClone(initial));
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: useServerFn(updateProfilesContent),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profiles-content"] }),
  });
  const setP = (i: number, patch: Partial<ProfileContent>) =>
    setC((prev) => ({ ...prev, profiles: prev.profiles.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));
  const move = (i: number, d: -1 | 1) =>
    setC((prev) => {
      const list = [...prev.profiles];
      const a = list[i];
      const b = list[i + d];
      if (!a || !b) return prev;
      list[i] = b;
      list[i + d] = a;
      return { ...prev, profiles: list };
    });
  const dirty = JSON.stringify(c) !== JSON.stringify(initial);

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-5 md:p-7">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold">Алюминиевый профиль</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Профили, фото по цветам и схемы. Первое фото показывается на карточке в каталоге.
          </p>
        </div>
        <a href="/profiles" target="_blank" rel="noreferrer" className="text-sm underline">
          Открыть страницу
        </a>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="prof-eyebrow">Надзаголовок</Label>
          <Input id="prof-eyebrow" className="mt-2" value={c.eyebrow} maxLength={120} onChange={(e) => setC({ ...c, eyebrow: e.target.value })} />
        </div>
        <div>
          <Label htmlFor="prof-title">Заголовок страницы</Label>
          <Input id="prof-title" className="mt-2" value={c.title} maxLength={120} onChange={(e) => setC({ ...c, title: e.target.value })} />
        </div>
      </div>

      <div className="mt-8 space-y-6">
        {c.profiles.map((p, i) => (
          <div key={i} className="rounded-2xl border border-border p-4 md:p-5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <div className="min-w-0">
                <Label htmlFor={`p${i}-name`}>Название профиля</Label>
                <Input id={`p${i}-name`} className="mt-2" value={p.name} maxLength={160} onChange={(e) => setP(i, { name: e.target.value })} />
              </div>
              <div className="flex gap-2 self-end">
                <Button type="button" variant="outline" size="sm" aria-label="Выше" disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
                <Button type="button" variant="outline" size="sm" aria-label="Ниже" disabled={i === c.profiles.length - 1} onClick={() => move(i, 1)}>↓</Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (confirm(`Удалить профиль «${p.name}»?`))
                      setC({ ...c, profiles: c.profiles.filter((_, j) => j !== i) });
                  }}
                >
                  Удалить
                </Button>
              </div>
            </div>
            <p className="mt-4 text-sm font-medium">Фото и цвета</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {p.images.map((img, k) => (
                <div key={`${k}-${img.src}`} className="rounded-xl border border-border bg-background p-3">
                  <img src={img.src} alt={img.label} className="mb-3 h-28 w-full object-contain" />
                  <Input aria-label="Цвет" value={img.label} maxLength={80} onChange={(e) => setP(i, { images: p.images.map((x, m) => (m === k ? { ...x, label: e.target.value } : x)) })} />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <UploadButton label="Заменить" onUploaded={(src) => setP(i, { images: p.images.map((x, m) => (m === k ? { ...x, src } : x)) })} />
                    <Button type="button" variant="outline" size="sm" onClick={() => setP(i, { images: p.images.filter((_, m) => m !== k) })}>Убрать</Button>
                  </div>
                </div>
              ))}
              {p.images.length < 12 && (
                <div className="flex items-center justify-center rounded-xl border border-dashed border-border p-3">
                  <UploadButton label="Добавить фото" onUploaded={(src) => setP(i, { images: [...p.images, { src, label: "" }] })} />
                </div>
              )}
            </div>
            <p className="mt-4 text-sm font-medium">Схема</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {p.scheme && <img src={p.scheme} alt={`Схема — ${p.name}`} className="h-28 w-auto rounded-lg bg-background object-contain p-2" />}
              <UploadButton label={p.scheme ? "Заменить схему" : "Загрузить схему"} onUploaded={(src) => setP(i, { scheme: src })} />
              {p.scheme && <Button type="button" variant="outline" size="sm" onClick={() => setP(i, { scheme: "" })}>Убрать схему</Button>}
            </div>
          </div>
        ))}
        <Button type="button" variant="outline" disabled={c.profiles.length >= 60} onClick={() => setC({ ...c, profiles: [...c.profiles, newProfile(c.profiles)] })}>
          Добавить профиль
        </Button>
      </div>

      <div className="sticky bottom-4 mt-8 flex flex-wrap items-center gap-3 rounded-xl bg-card/95 py-2">
        <Button disabled={!dirty || save.isPending} onClick={() => save.mutate({ data: { content: c, revision } })}>
          {save.isPending ? "Сохраняем…" : "Сохранить каталог"}
        </Button>
        <Button type="button" variant="outline" disabled={!dirty} onClick={() => setC(structuredClone(initial))}>Отменить правки</Button>
        {save.error && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
      </div>
    </section>
  );
}

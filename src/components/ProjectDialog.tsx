import { useState, type FormEvent, type ReactElement } from "react";
import { Check, FileText, LoaderCircle, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDealerProfile } from "@/hooks/useDealerMode";
import { submitProject, uploadProjectPart } from "@/lib/api/project.functions";
import { PROJECT_ACCEPT, PROJECT_MAX_FILES, projectFilesError } from "@/lib/customProject";
import {
  PROJECT_CHUNK_BYTES,
  projectRequestSchema,
  type ProjectRequest,
} from "@/lib/projectRequest";

function sizeLabel(bytes: number) {
  return bytes < 1024 * 1024
    ? Math.ceil(bytes / 1024) + " КБ"
    : (bytes / 1024 / 1024).toLocaleString("ru", { maximumFractionDigits: 1 }) + " МБ";
}

async function send(request: ProjectRequest, files: File[], progress: (label: string) => void) {
  let result = await submitProject({ data: request });
  const bytes = new Blob(files);
  for (let offset = 0; offset < bytes.size; offset += PROJECT_CHUNK_BYTES) {
    if (!result.ok || !result.uploadId) return result;
    const part = new FormData();
    part.set("uploadId", result.uploadId);
    part.set("offset", String(offset));
    part.set("chunk", bytes.slice(offset, offset + PROJECT_CHUNK_BYTES), "part");
    progress(
      offset + PROJECT_CHUNK_BYTES >= bytes.size
        ? "Отправляем заявку…"
        : "Загружаем проект · " + Math.round((offset * 100) / bytes.size) + "%",
    );
    result = await uploadProjectPart({ data: part });
  }
  return result;
}

export function ProjectDialog({ children }: { children: ReactElement }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) setOpen(value);
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        className="max-h-[92dvh] max-w-xl gap-4 overflow-y-auto overscroll-contain p-5 sm:p-7"
        onOpenAutoFocus={(event) => {
          // Keep focus in the dialog without opening the phone keyboard over the form.
          if (event.target instanceof HTMLElement) {
            event.preventDefault();
            event.target.focus();
          }
        }}
      >
        <ProjectForm busy={busy} setBusy={setBusy} />
      </DialogContent>
    </Dialog>
  );
}

function ProjectForm({ busy, setBusy }: { busy: string; setBusy: (label: string) => void }) {
  const dealer = useDealerProfile();
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [name, setName] = useState<string>();
  const [email, setEmail] = useState<string>();

  function addFiles(list: File[]) {
    if (busy || !list.length) return;
    const next = [...files, ...list];
    const reason = projectFilesError(next);
    setError(reason ?? "");
    if (!reason) setFiles(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const request = projectRequestSchema.safeParse({
      contact: Object.fromEntries(new FormData(event.currentTarget)),
      files: files.map(({ name, size }) => ({ name, size })),
    });
    if (!request.success) {
      const issue = request.error.issues[0];
      setError(issue.message);
      const control = event.currentTarget.elements.namedItem(String(issue.path[1]));
      if (control instanceof HTMLElement) control.focus();
      return;
    }
    setError("");
    setBusy(files.length ? "Загружаем проект…" : "Отправляем заявку…");
    try {
      const result = await send(request.data, files, setBusy);
      if (!result.ok) return setError(result.error);
      if (result.uploadId) return setError("Загрузка прервалась. Отправьте заявку ещё раз.");
      setFiles([]);
      setSent(true);
    } catch {
      setError("Не удалось отправить заявку. Проверьте подключение и повторите попытку.");
    } finally {
      setBusy("");
    }
  }

  if (sent)
    return (
      <div
        id="project-success"
        role="status"
        className="flex flex-col items-center gap-3 py-4 text-center"
      >
        <span className="grid size-12 place-items-center rounded-full bg-muted">
          <Check aria-hidden="true" />
        </span>
        <DialogTitle>Заявка отправлена</DialogTitle>
        <DialogDescription>Мы изучим ваш проект и свяжемся с вами.</DialogDescription>
        <DialogClose asChild>
          <Button className="mt-3">Готово</Button>
        </DialogClose>
      </div>
    );

  return (
    <>
      <DialogHeader className="min-w-0 pr-8 text-left">
        <DialogTitle className="text-xl sm:text-2xl">Индивидуальный проект</DialogTitle>
        <DialogDescription>Прикрепите файлы или опишите задачу в комментарии.</DialogDescription>
      </DialogHeader>
      <form className="min-w-0 space-y-4" onSubmit={submit}>
        <fieldset disabled={Boolean(busy)} className="grid min-w-0 gap-4">
          <input
            type="text"
            name="website"
            aria-hidden="true"
            tabIndex={-1}
            autoComplete="off"
            className="hidden"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="project-name">Имя *</Label>
              <Input
                id="project-name"
                name="name"
                required
                autoComplete="name"
                maxLength={100}
                value={name ?? dealer?.name ?? ""}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="project-phone">Телефон *</Label>
              <Input
                id="project-phone"
                name="phone"
                required
                type="tel"
                autoComplete="tel"
                placeholder="+7"
                maxLength={30}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-email">Электронная почта</Label>
            <Input
              id="project-email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              value={email ?? dealer?.email ?? ""}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="min-w-0">
            <label
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed border-foreground/30 bg-muted/40 px-3 py-4 text-center text-sm transition-colors hover:bg-muted focus-within:ring-2 focus-within:ring-ring"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                addFiles(Array.from(e.dataTransfer.files));
              }}
            >
              <input
                className="sr-only"
                type="file"
                multiple
                id="project-files"
                accept={PROJECT_ACCEPT}
                onChange={(e) => {
                  addFiles(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
              <span className="inline-flex items-center gap-2 font-medium">
                <Paperclip className="size-4" aria-hidden="true" />
                {files.length ? "Добавить ещё файлы" : "Добавить проект"}
              </span>
              <span className="text-xs leading-relaxed text-muted-foreground">
                PDF, JPG, PNG, Word, Excel, DWG, ZIP
                <br />
                До {PROJECT_MAX_FILES} файлов, всего до 20 МБ
              </span>
            </label>
            {files.length > 0 && (
              <ul className="mt-2 divide-y">
                {files.map((file, index) => (
                  <li key={index} className="flex items-center gap-2 py-0.5 text-sm">
                    <FileText
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate" title={file.name}>
                      {file.name}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {sizeLabel(file.size)}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={"Удалить " + file.name}
                      onClick={() => {
                        setFiles(files.filter((_, i) => i !== index));
                        setError("");
                      }}
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-message">Комментарий</Label>
            <Textarea
              id="project-message"
              name="message"
              maxLength={5000}
              rows={3}
              placeholder="Например, укажите размеры проёма, цвет профиля и вид стекла"
            />
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-sm text-destructive [overflow-wrap:anywhere]">
            {error}
          </p>
        )}
        <Button
          type="submit"
          id="project-submit"
          className="w-full"
          disabled={Boolean(busy)}
          aria-live="polite"
        >
          {busy && <LoaderCircle className="animate-spin" aria-hidden="true" />}
          {busy || "Отправить заявку"}
        </Button>
      </form>
    </>
  );
}

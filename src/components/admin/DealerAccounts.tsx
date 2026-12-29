import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download } from "lucide-react";
import { createDealer, deleteDealer, editDealer, getAdminView } from "@/lib/api/admin.functions";
import type { DealerIdentity } from "@/lib/dealerIdentity";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Dealer = DealerIdentity & { enabled: boolean };

export function DealerAccounts({ dealers }: { dealers: Dealer[] }) {
  const [login, setLogin] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [editing, setEditing] = useState<{ id: string; field: "password" | "email" } | null>(null);
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-view"] });
  const create = useMutation({
    mutationFn: useServerFn(createDealer),
    onSuccess: async () => {
      setLogin("");
      setName("");
      setEmail("");
      setPassword("");
      await refresh();
    },
  });
  const edit = useMutation({
    mutationFn: useServerFn(editDealer),
    onSuccess: async () => {
      setEditing(null);
      await refresh();
    },
  });
  const remove = useMutation({ mutationFn: useServerFn(deleteDealer), onSuccess: refresh });
  const download = useMutation({
    mutationFn: async () => {
      // Refresh the owner view so changes from other administrators are included.
      const [view, { downloadDealers }] = await Promise.all([
        qc.fetchQuery({ queryKey: ["admin-view"], queryFn: () => getAdminView(), staleTime: 0 }),
        import("@/lib/dealerExport"),
      ]);
      if (view.user?.role !== "owner" || !view.dealers.length) {
        throw new Error("Список дилеров недоступен");
      }
      downloadDealers(view.dealers);
    },
  });
  const busy = create.isPending || edit.isPending || remove.isPending || download.isPending;
  const missingEmails = dealers.filter((dealer) => !dealer.email).length;

  return (
    <section className="rounded-2xl border border-border bg-card p-5 md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Дилеры</h2>
        <Button
          type="button"
          variant="outline"
          disabled={busy || dealers.length === 0}
          onClick={() => download.mutate()}
        >
          <Download aria-hidden="true" />
          {download.isPending ? "Готовим файл…" : "Скачать Excel"}
        </Button>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        В Excel попадут названия, электронная почта и статус доступа всех дилеров.
      </p>
      {missingEmails > 0 && (
        <p className="mt-1 text-sm text-muted-foreground">
          Без почты — {missingEmails}. В файле эти ячейки останутся пустыми.
        </p>
      )}
      {download.isError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          Не удалось скачать список. Обновите страницу и попробуйте ещё раз.
        </p>
      )}
      <div className="my-6 divide-y divide-border">
        {dealers.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">Дилеров пока нет</p>
        )}
        {dealers.map((d) => (
          <div key={d.id} className="py-4">
            <div className="grid items-center gap-3 xl:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <p className="wrap-anywhere font-medium">{d.name}</p>
                <p className="wrap-anywhere text-sm text-muted-foreground">
                  {d.login} · {d.enabled ? "Доступ открыт" : "Доступ закрыт"}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm">
                  <span className="min-w-0 break-all text-muted-foreground">
                    {d.email || "Почта не указана"}
                  </span>
                  <button
                    type="button"
                    className="cursor-pointer underline underline-offset-4 disabled:opacity-50"
                    disabled={busy}
                    onClick={() => {
                      edit.reset();
                      setEditing({ id: d.id, field: "email" });
                    }}
                  >
                    {d.email ? "Изменить почту" : "Указать почту"}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 xl:justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    edit.reset();
                    setEditing({ id: d.id, field: "password" });
                  }}
                >
                  Сменить пароль
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => edit.mutate({ data: { id: d.id, enabled: !d.enabled } })}
                >
                  {d.enabled ? "Закрыть доступ" : "Открыть доступ"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    if (confirm(`Удалить дилера «${d.name}»?`))
                      remove.mutate({ data: { id: d.id } });
                  }}
                >
                  Удалить
                </Button>
              </div>
            </div>
            {editing?.id === d.id && (
              <form
                key={editing.field}
                className="mt-3 flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const value = String(new FormData(e.currentTarget).get(editing.field) ?? "");
                  const patch =
                    editing.field === "email" ? { email: value.trim() } : { password: value };
                  edit.mutate({ data: { id: d.id, ...patch } });
                }}
              >
                {editing.field === "email" ? (
                  <Input
                    aria-label="Электронная почта дилера"
                    name="email"
                    type="email"
                    defaultValue={d.email}
                    placeholder="dealer@example.org"
                    maxLength={254}
                    autoComplete="off"
                    autoFocus
                  />
                ) : (
                  <Input
                    aria-label="Новый пароль дилера"
                    name="password"
                    type="password"
                    placeholder="Новый пароль (от 8 символов)"
                    required
                    minLength={8}
                    maxLength={200}
                    autoComplete="new-password"
                    autoFocus
                  />
                )}
                <Button disabled={busy}>
                  {editing.field === "email" ? "Сохранить почту" : "Сохранить пароль"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setEditing(null)}
                >
                  Отмена
                </Button>
              </form>
            )}
            {edit.isError && edit.variables.data.id === d.id && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {edit.error.message}
              </p>
            )}
            {remove.isError && remove.variables.data.id === d.id && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {remove.error.message}
              </p>
            )}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate({ data: { login, name, password, email: email.trim() || undefined } });
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <div>
          <Label htmlFor="new-dealer-name">Название дилера</Label>
          <Input
            id="new-dealer-name"
            className="mt-2"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={100}
          />
        </div>
        <div>
          <Label htmlFor="new-dealer-login">Логин дилера</Label>
          <Input
            id="new-dealer-login"
            className="mt-2"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            required
            minLength={3}
            maxLength={100}
            pattern="[A-Za-z0-9@._\-]+"
            autoComplete="off"
          />
        </div>
        <div>
          <Label htmlFor="new-dealer-email">Электронная почта</Label>
          <Input
            id="new-dealer-email"
            type="email"
            className="mt-2"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            autoComplete="off"
            aria-describedby="new-dealer-email-hint"
          />
          <p id="new-dealer-email-hint" className="mt-2 text-xs text-muted-foreground">
            Поле необязательное. Если в качестве логина указан адрес почты, используем его.
          </p>
        </div>
        <div>
          <Label htmlFor="new-dealer-password">Пароль (от 8 символов)</Label>
          <Input
            id="new-dealer-password"
            className="mt-2"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            maxLength={200}
            autoComplete="new-password"
          />
        </div>
        <div className="sm:col-span-2">
          {create.error && (
            <p role="alert" className="mb-3 text-sm text-destructive">
              {create.error.message}
            </p>
          )}
          <Button disabled={busy}>{create.isPending ? "Добавляем…" : "Добавить дилера"}</Button>
          {create.isSuccess && (
            <p role="status" className="mt-3 text-sm">
              Дилер добавлен
            </p>
          )}
        </div>
      </form>
    </section>
  );
}

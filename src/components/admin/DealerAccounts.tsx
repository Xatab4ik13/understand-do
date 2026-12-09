import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { createDealer, deleteDealer, editDealer } from "@/lib/api/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Dealer = { id: string; login: string; name: string; enabled: boolean };

export function DealerAccounts({ dealers }: { dealers: Dealer[] }) {
  const [login, setLogin] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [resetId, setResetId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-view"] });
  const create = useMutation({
    mutationFn: useServerFn(createDealer),
    onSuccess: async () => {
      setLogin("");
      setName("");
      setPassword("");
      await refresh();
    },
  });
  const edit = useMutation({
    mutationFn: useServerFn(editDealer),
    onSuccess: async () => {
      setResetId(null);
      setNewPassword("");
      await refresh();
    },
  });
  const remove = useMutation({ mutationFn: useServerFn(deleteDealer), onSuccess: refresh });
  const error = create.error || edit.error || remove.error;

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-5 md:p-7">
      <h2 className="text-xl font-semibold">Дилеры</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Дилер входит на сайте через «Для дилеров» по своему логину и паролю и видит дилерские цены.
      </p>
      <div className="my-6 divide-y divide-border">
        {dealers.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">Дилеров пока нет</p>
        )}
        {dealers.map((d) => (
          <div key={d.id} className="py-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
              <div className="min-w-0">
                <p className="break-words font-medium">{d.name}</p>
                <p className="break-words text-sm text-muted-foreground">
                  {d.login} · {d.enabled ? "Доступ открыт" : "Доступ закрыт"}
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setResetId(resetId === d.id ? null : d.id);
                    setNewPassword("");
                  }}
                >
                  Сменить пароль
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={edit.isPending}
                  onClick={() => edit.mutate({ data: { id: d.id, enabled: !d.enabled } })}
                >
                  {d.enabled ? "Закрыть доступ" : "Открыть доступ"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={remove.isPending}
                  onClick={() => {
                    if (confirm(`Удалить дилера «${d.name}»?`)) remove.mutate({ data: { id: d.id } });
                  }}
                >
                  Удалить
                </Button>
              </div>
            </div>
            {resetId === d.id && (
              <form
                className="mt-3 flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  edit.mutate({ data: { id: d.id, password: newPassword } });
                }}
              >
                <Input
                  aria-label="Новый пароль дилера"
                  type="password"
                  placeholder="Новый пароль (от 8 символов)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  maxLength={200}
                  autoComplete="new-password"
                />
                <Button disabled={edit.isPending}>Сохранить пароль</Button>
              </form>
            )}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate({ data: { login, name, password } });
        }}
        className="grid gap-4 sm:grid-cols-3"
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
        <div className="sm:col-span-3">
          {error && (
            <p role="alert" className="mb-3 text-sm text-destructive">
              {error.message}
            </p>
          )}
          <Button disabled={create.isPending}>
            {create.isPending ? "Добавляем…" : "Добавить дилера"}
          </Button>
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

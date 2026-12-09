import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { createAdmin, toggleAdmin } from "@/lib/api/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Account = {
  id: string;
  login: string;
  name: string;
  enabled: boolean;
  role: "owner" | "editor";
};
export function AdminAccounts({ accounts, selfId }: { accounts: Account[]; selfId: string }) {
  const [login, setLogin] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"owner" | "editor">("editor");
  const qc = useQueryClient();
  const create = useMutation({
    mutationFn: useServerFn(createAdmin),
    onSuccess: async () => {
      setLogin("");
      setName("");
      setPassword("");
      await qc.invalidateQueries({ queryKey: ["admin-view"] });
    },
  });
  const toggle = useMutation({
    mutationFn: useServerFn(toggleAdmin),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-view"] }),
  });
  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-5 md:p-7">
      <h2 className="text-xl font-semibold">Администраторы</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Редактор меняет цены и формулы. Владелец также управляет доступом.
      </p>
      <div className="my-6 divide-y divide-border">
        {accounts.map((u) => (
          <div key={u.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4">
            <div className="min-w-0">
              <p className="font-medium break-words">{u.name}</p>
              <p className="break-words text-sm text-muted-foreground">
                {u.login} · {u.role === "owner" ? "Владелец" : "Редактор"} ·{" "}
                {u.enabled ? "Активен" : "Отключён"}
              </p>
            </div>
            {u.id === selfId ? (
              <span className="text-xs text-muted-foreground">Вы</span>
            ) : (
              <Button
                variant="outline"
                disabled={toggle.isPending}
                onClick={() => toggle.mutate({ data: { id: u.id, enabled: !u.enabled } })}
              >
                {u.enabled ? "Отключить" : "Включить"}
              </Button>
            )}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate({ data: { login, name, password, role } });
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <div>
          <Label htmlFor="new-admin-name">Имя администратора</Label>
          <Input
            id="new-admin-name"
            className="mt-2"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={100}
          />
        </div>
        <div>
          <Label htmlFor="new-admin-login">Логин администратора</Label>
          <Input
            id="new-admin-login"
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
          <Label htmlFor="new-admin-password">Пароль администратора (от 12 символов)</Label>
          <Input
            id="new-admin-password"
            className="mt-2"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={12}
            maxLength={200}
            autoComplete="new-password"
          />
        </div>
        <div>
          <Label htmlFor="new-admin-role">Права доступа</Label>
          <select
            id="new-admin-role"
            className="mt-2 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
            value={role}
            onChange={(e) => setRole(e.target.value as "owner" | "editor")}
          >
            <option value="editor">Редактор цен</option>
            <option value="owner">Владелец</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          {(create.error || toggle.error) && (
            <p role="alert" className="mb-3 text-sm text-destructive">
              {(create.error || toggle.error)?.message}
            </p>
          )}
          <Button disabled={create.isPending}>
            {create.isPending ? "Добавляем…" : "Добавить администратора"}
          </Button>
          {create.isSuccess && (
            <p role="status" className="mt-3 text-sm">
              Администратор добавлен
            </p>
          )}
        </div>
      </form>
    </section>
  );
}

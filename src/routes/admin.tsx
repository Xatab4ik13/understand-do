import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { adminLogin, adminLogout, getAdminView, updatePocket } from "@/lib/api/admin.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { LoginPasswordInput } from "@/components/LoginPasswordInput";
import { PocketEditor } from "@/components/admin/PocketEditor";
import { PricingEditor } from "@/components/admin/PricingEditor";
import { AdminAccounts } from "@/components/admin/AdminAccounts";
import { DealerAccounts } from "@/components/admin/DealerAccounts";
import { TechnicalEditor } from "@/components/admin/TechnicalEditor";
import { ProfilesEditor } from "@/components/admin/ProfilesEditor";
import { CompanyEditor } from "@/components/admin/CompanyEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const adminQuery = () =>
  queryOptions({
    queryKey: ["admin-view"],
    queryFn: () => getAdminView(),
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
const SECTIONS = [
  { id: "prices", label: "Цены" },
  { id: "pocket", label: "Система Пенал" },
  { id: "technical", label: "Техническая информация" },
  { id: "profiles", label: "Алюминиевый профиль" },
  { id: "company", label: "О компании" },
  { id: "dealers", label: "Дилеры", owner: true },
  { id: "admins", label: "Администраторы", owner: true },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

export const Route = createFileRoute("/admin")({
  validateSearch: (search: Record<string, unknown>): { section?: SectionId } => {
    const value = search["section"];
    return SECTIONS.some((s) => s.id === value) ? { section: value as SectionId } : {};
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(adminQuery()),
  head: () => ({
    meta: [
      { title: "Управление ценами — Brand Alum" },
      {
        name: "description",
        content: "Административная панель Brand Alum: прайс, формулы и доступ.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Управление ценами — Brand Alum" },
      { property: "og:description", content: "Административная панель Brand Alum." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
  pendingComponent: () => <p className="p-8">Загрузка панели…</p>,
  errorComponent: () => (
    <div className="p-8">
      Не удалось открыть панель. Проверьте настройки сервера и обновите страницу.
    </div>
  ),
  notFoundComponent: () => <p className="p-8">Страница не найдена</p>,
});
function AdminPage() {
  const { data } = useSuspenseQuery(adminQuery());
  const { section = "prices" } = Route.useSearch();
  const isOwner = data.user?.role === "owner";
  const sections = SECTIONS.filter((s) => !("owner" in s) || isOwner);
  const active = sections.some((s) => s.id === section) ? section : "prices";
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const qc = useQueryClient();
  const savePocket = useMutation({
    mutationFn: (request: Parameters<typeof updatePocket>[0]) => updatePocket(request),
    onSuccess: async (response) => {
      if (response.ok)
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["admin-view"] }),
          qc.invalidateQueries({ queryKey: ["public-pricing"] }),
        ]);
    },
  });
  const signin = useMutation<
    { ok: boolean; error: string | null },
    Error,
    { data: { login: string; password: string } }
  >({
    mutationFn: useServerFn(adminLogin),
    onSuccess: async (result) => {
      if (result.ok) {
        setPassword("");
        await qc.invalidateQueries({ queryKey: ["admin-view"] });
      }
    },
  });
  const signout = useMutation({
    mutationFn: useServerFn(adminLogout),
    onSuccess: async () => {
      qc.removeQueries({ queryKey: ["admin-view"] });
      await qc.invalidateQueries({ queryKey: ["admin-view"] });
    },
  });
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-10 md:px-8 md:py-14">
        <div
          className={`mb-8 flex flex-wrap items-start gap-4 ${data.user ? "justify-between" : "justify-center text-center"}`}
        >
          <div>
            <p className="mb-2 text-sm text-muted-foreground">Brand Alum</p>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Управление ценами</h1>
            {data.user && (
              <p className="mt-3 text-sm text-muted-foreground">
                {data.user.name} · {data.user.role === "owner" ? "Владелец" : "Редактор"}
                {data.updatedAt
                  ? ` · Обновлено ${new Date(data.updatedAt).toLocaleString("ru-RU", { timeZone: "Europe/Moscow" })} (МСК)`
                  : ""}
              </p>
            )}
          </div>
          {data.user && (
            <Button
              variant="outline"
              disabled={signout.isPending}
              onClick={() => signout.mutate({})}
            >
              Выйти из панели
            </Button>
          )}
        </div>
        {!data.user ? (
          <section className="mx-auto w-full max-w-md rounded-2xl border border-border bg-card p-6">
            <h2 className="mb-5 text-xl font-semibold">Вход администратора</h2>
            {!data.configured && (
              <p className="mb-5 text-sm text-muted-foreground">
                Первый вход ещё не настроен. На VPS укажите ADMIN_LOGIN, ADMIN_PASSWORD (от 12
                символов) и SESSION_SECRET (от 32 символов).
              </p>
            )}
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                signin.mutate({ data: { login, password } });
              }}
            >
              <div>
                <Label htmlFor="admin-login">Логин</Label>
                <Input
                  id="admin-login"
                  className="mt-2"
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  autoComplete="username"
                  required
                  maxLength={100}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="admin-password">Пароль</Label>
                <LoginPasswordInput
                  id="admin-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  maxLength={200}
                />
              </div>
              {(signin.error || (signin.data && !signin.data.ok)) && (
                <p role="alert" className="text-sm text-destructive">
                  {signin.error?.message || signin.data?.error}
                </p>
              )}
              <Button
                className="w-full"
                disabled={!hydrated || signin.isPending || !data.configured}
              >
                {signin.isPending ? "Входим…" : "Войти в панель"}
              </Button>
            </form>
          </section>
        ) : (
          data.pricing && (
            <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
              <nav aria-label="Разделы панели" className="min-w-0 md:sticky md:top-28">
                <ul className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-2 md:flex-col">
                  {sections.map((s) => (
                    <li key={s.id} className="shrink-0">
                      <Link
                        to="/admin"
                        search={{ section: s.id }}
                        aria-current={active === s.id ? "page" : undefined}
                        className={`block rounded-lg px-3 py-2 text-sm transition-colors ${active === s.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                      >
                        {s.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="min-w-0">
                {active === "prices" && (
                  <PricingEditor initial={data.pricing} revision={data.revision} />
                )}
                {active === "pocket" && data.pocket && (
                  <PocketEditor
                    key={data.pocketRevision}
                    settings={data.pocket}
                    pricing={data.pricing}
                    onSave={(settings) =>
                      savePocket.mutate({ data: { settings, revision: data.pocketRevision } })
                    }
                    pending={savePocket.isPending}
                    success={savePocket.data?.ok}
                    error={
                      savePocket.error?.message ||
                      (savePocket.data && !savePocket.data.ok ? savePocket.data.error : undefined)
                    }
                  />
                )}
                {active === "technical" && <TechnicalEditor />}
                {active === "profiles" && <ProfilesEditor />}
                {active === "company" && <CompanyEditor />}
                {active === "dealers" && isOwner && <DealerAccounts dealers={data.dealers} />}
                {active === "admins" && isOwner && data.user && (
                  <AdminAccounts accounts={data.accounts} selfId={data.user.id} />
                )}
                {signout.error && (
                  <p role="alert" className="mt-4 text-destructive">
                    {signout.error.message}
                  </p>
                )}
              </div>
            </div>
          )
        )}
      </main>
    </div>
  );
}

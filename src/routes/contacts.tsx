import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { CompanyDetails, CompanyGallery } from "@/components/CompanyDetails";
import { companyQuery } from "@/lib/api/company.functions";
import { Toaster } from "@/components/ui/sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { submitContactRequest } from "@/lib/api/contact.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/contacts")({
  loader: ({ context }) => context.queryClient.ensureQueryData(companyQuery()),
  head: ({ loaderData }) => ({
    meta: [
      { title: "Контакты — " + (loaderData?.content.name ?? "Brand Alum") },
      {
        name: "description",
        content: loaderData?.content.description.slice(0, 200) || "Контакты Brand Alum",
      },
      { property: "og:title", content: "Контакты — " + (loaderData?.content.name ?? "Brand Alum") },
      {
        property: "og:description",
        content: loaderData?.content.description.slice(0, 200) || "Контакты Brand Alum",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Contacts,
});

function ContactForm() {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    message: "",
    website: "",
  });

  const reset = () => setForm({ name: "", phone: "", email: "", message: "", website: "" });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await submitContactRequest({ data: { ...form } });
      toast.success("Сообщение отправлено. Мы свяжемся с вами.");
      reset();
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Не удалось отправить";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={form.website}
        onChange={(e) => setForm({ ...form, website: e.target.value })}
        className="hidden"
        aria-hidden="true"
      />
      <div className="space-y-1.5">
        <Label htmlFor="ct-name">Имя *</Label>
        <Input
          id="ct-name"
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          disabled={loading}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="ct-phone">Телефон *</Label>
          <Input
            id="ct-phone"
            required
            inputMode="tel"
            placeholder="+7…"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            disabled={loading}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ct-email">Email</Label>
          <Input
            id="ct-email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            disabled={loading}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="ct-message">Сообщение</Label>
        <Textarea
          id="ct-message"
          rows={4}
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          disabled={loading}
        />
      </div>
      <Button type="submit" disabled={loading}>
        {loading ? "Отправляем…" : "Отправить"}
      </Button>
    </form>
  );
}

function Contacts() {
  const {
    data: { content },
  } = useSuspenseQuery(companyQuery());
  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors />
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-5 py-12 md:px-8 md:py-20">
        <h1 className="font-display text-4xl font-semibold leading-[1.05] text-foreground md:text-6xl">
          Контакты
        </h1>

        <div className="mt-12 grid gap-14 md:grid-cols-[0.8fr_1.2fr] md:gap-20">
          <div className="min-w-0 space-y-6">
            <CompanyDetails company={content} />
            <CompanyGallery company={content} />
          </div>

          <div>
            <h2 className="text-lg font-semibold text-foreground">Форма обратной связи</h2>
            <div className="mt-5 rounded-2xl bg-card p-6 shadow-[0_1px_2px_color-mix(in_oklab,var(--foreground)_5%,transparent)] md:p-8">
              <ContactForm />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

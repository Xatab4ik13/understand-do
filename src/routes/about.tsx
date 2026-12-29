import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CompanyDetails, CompanyGallery } from "@/components/CompanyDetails";
import { SiteHeader } from "@/components/SiteHeader";
import { companyQuery } from "@/lib/api/company.functions";

export const Route = createFileRoute("/about")({
  loader: ({ context }) => context.queryClient.ensureQueryData(companyQuery()),
  head: ({ loaderData }) => ({
    meta: [
      { title: "О компании — " + (loaderData?.content.name ?? "Brand Alum") },
      {
        name: "description",
        content: loaderData?.content.description.slice(0, 200) || "О компании Brand Alum",
      },
      {
        property: "og:title",
        content: "О компании — " + (loaderData?.content.name ?? "Brand Alum"),
      },
      {
        property: "og:description",
        content: loaderData?.content.description.slice(0, 200) || "О компании Brand Alum",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: About,
});

function About() {
  const {
    data: { content },
  } = useSuspenseQuery(companyQuery());
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-12 md:px-8 md:py-20">
        <h1 className="font-display text-4xl font-semibold leading-[1.05] md:text-6xl">
          О компании
        </h1>
        <div
          className={
            content.photos.length
              ? "mt-10 grid items-start gap-10 md:grid-cols-2 md:gap-16"
              : "mt-10 max-w-2xl"
          }
        >
          <div className="min-w-0">
            <CompanyDetails company={content} />
            <Link
              to="/contacts"
              className="mt-8 inline-flex rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Связаться с нами
            </Link>
          </div>
          <CompanyGallery company={content} />
        </div>
      </main>
    </div>
  );
}

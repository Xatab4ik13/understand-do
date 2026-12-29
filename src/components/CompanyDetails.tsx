import { useState } from "react";
import { Lightbox, type LightboxImage } from "@/components/Lightbox";
import { phoneLink, type CompanyContent } from "@/lib/companyContent";

export function CompanyDetails({ company }: { company: CompanyContent }) {
  const { name, description, email, phone, address, hours } = company;
  return (
    <div className="min-w-0 space-y-6 [overflow-wrap:anywhere]">
      <div>
        <h2 className="font-display text-2xl font-semibold">{name}</h2>
        {description && (
          <p className="mt-3 whitespace-pre-line leading-relaxed md:text-lg">{description}</p>
        )}
      </div>
      {(email || phone) && (
        <div className="space-y-1 border-t border-border pt-5">
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide">Контакты</h3>
          {email && (
            <a href={"mailto:" + email} className="block w-fit hover:underline">
              {email}
            </a>
          )}
          {phone && (
            <a href={phoneLink(phone)} className="block w-fit hover:underline">
              {phone}
            </a>
          )}
        </div>
      )}
      {address && (
        <div className="border-t border-border pt-5">
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide">Адрес</h3>
          <p className="whitespace-pre-line">{address}</p>
        </div>
      )}
      {hours && (
        <div className="border-t border-border pt-5">
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide">Часы работы</h3>
          <p className="whitespace-pre-line">{hours}</p>
        </div>
      )}
    </div>
  );
}

export function CompanyGallery({ company }: { company: CompanyContent }) {
  const [image, setImage] = useState<LightboxImage>(null);
  if (!company.photos.length) return null;
  return (
    <div className="grid min-w-0 grid-cols-2 gap-3 md:gap-5">
      {company.photos.map(({ src, alt }, i) => {
        const label = alt || company.name + " — фото " + (i + 1);
        return (
          <button
            key={src}
            type="button"
            aria-label={"Увеличить фото — " + label}
            onClick={() => setImage({ src, alt: label })}
            className={`cursor-zoom-in overflow-hidden rounded-2xl bg-muted ${company.photos.length % 2 ? "first:col-span-2" : ""}`}
          >
            <img
              src={src}
              alt={label}
              loading={i ? "lazy" : "eager"}
              className="aspect-[4/3] w-full object-cover"
            />
          </button>
        );
      })}
      <Lightbox image={image} onClose={() => setImage(null)} />
    </div>
  );
}

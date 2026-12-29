import { createEstimatePdf, localPicture, projection } from "./dealerPdf.server";
import type { PocketQuote } from "../configurator/pocketQuote";
import type { PocketSelection } from "../configurator/pocket";

const muted = "#526167";
export async function makePocketPdf(q: PocketQuote, s: PocketSelection) {
  const { doc, text, line } = createEstimatePdf();
  text(q.title, 36, 91, 11, muted);
  if (q.model) {
    const center = q.frameImage ? 136 : 241;
    doc.setFillColor("#f5f7f8").roundedRect(36, 104, q.frameImage ? 200 : 410, 201, 6, 6, "F");
    if (q.frameImage) {
      await localPicture(doc, q.frameImage, 341, 196, 180, 161);
      text("Каркас пенала", 341, 294, 9, muted, "center");
    }
    projection(
      doc,
      {
        sashWidth: s.width,
        sashHeight: s.height,
        sashes: Array.from({ length: s.count }, (_, i) => ({ opening: i ? "Правое" : "Левое" })),
      },
      s,
      center,
      q.frameImage ? 175 : 350,
    );
    text(s.count === 1 ? "Проекция створки" : "Проекция створок", center, 294, 9, muted, "center");
    await localPicture(doc, q.model.image, 503, 196, 84, 168);
    text(q.model.code, 503, 294, 9, muted, "center");
  } else if (q.frameImage) {
    await localPicture(doc, q.frameImage, 297, 195, 390, 168);
    text(
      s.count === 1 ? "Одностворчатый пенал" : "Двустворчатый пенал",
      297,
      294,
      9,
      muted,
      "center",
    );
  }
  // Keep a fully equipped double kit on one A4 page. Let long custom names wrap
  // and move the itemised total to the next page if extra lines consume the margin.
  const pitch = q.details.length + q.prices.length + (q.dealer ? 3 : 0) > 23 ? 14 : 17;
  let y = 325;
  function room(points: number) {
    if (y + points <= 806) return;
    doc.addPage();
    text(`BRAND  ALUM   /   ${q.title}`, 36, 40, 11);
    y = 70;
  }
  function row(label: string, value: string) {
    const lines = doc.setFontSize(10).splitTextToSize(value.replace(/\s+/g, " "), 344) as string[];
    room((lines.length - 1) * 13 + pitch);
    text(label, 36, y, 9.5, muted);
    for (const part of lines) {
      text(part, 208, y);
      y += 13;
    }
    y += pitch - 13;
  }
  if (q.dealer) {
    row("Дилер", q.dealer.name);
    row("Логин", q.dealer.login);
    row("Почта", q.dealer.email || "Не указана");
    line(y - 4);
    y += 11;
  }
  for (const d of q.details) row(d.label, d.value);
  room(16 + q.prices.length * pitch + 51);
  line(y - 3);
  y += 16;
  for (const p of q.prices) {
    text(p.label, 36, y, 9.5, muted);
    text(p.value, 558, y, 10, undefined, "right");
    y += pitch;
  }
  y += 5;
  doc.setFillColor("#20282c").roundedRect(36, y, 523, 46, 6, 6, "F");
  text(q.totalLabel, 52, y + 28, 13, "#ffffff");
  text(q.total, 542, y + 29, 17, "#ffffff", "right");
  return Buffer.from(doc.output("arraybuffer"));
}

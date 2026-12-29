import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { jsPDF } from "jspdf";
import font from "dejavu-fonts-ttf/ttf/DejaVuSans.ttf?inline";
import type { Selections } from "../configurator/calculate";
import type { DealerQuote } from "../configurator/dealerQuote";
import { MODEL_MULLIONS } from "../configurator/mullions";
import { projectionGeometry } from "../configurator/projectionGeometry";

const ink = "#20282c",
  muted = "#526167",
  rule = "#dde3e5";

export function projection(
  doc: jsPDF,
  q: { sashWidth: number; sashHeight: number; sashes: { opening: string }[] },
  s: Pick<Selections, "profileId" | "modelId" | "handlePositions">,
  centerX = 241,
  maxWidth = 350,
) {
  const count = q.sashes.length;
  const { drawH, drawW, sashPxW } = projectionGeometry(q.sashWidth, q.sashHeight, count);
  const scale = Math.min(maxWidth / drawW, 155 / drawH);
  const h = drawH * scale,
    w = sashPxW * scale;
  const top = 197 - h / 2;
  const stroke =
    (
      { p1: "#66747b", p2: "#171b1d", p3: "#99722e", p4: "#85795c", p5: "#514f4b" } as Record<
        string,
        string
      >
    )[s.profileId] ?? ink;
  q.sashes.forEach(({ opening }, index) => {
    const x = centerX - (w * count) / 2 + index * w;
    const right = x + w;
    doc.setDrawColor(stroke).setFillColor("#e2ecef").setLineWidth(1.6);
    doc.rect(x, top, w, h, "FD");
    doc.setLineWidth(0.8);
    for (const m of MODEL_MULLIONS[s.modelId] ?? []) {
      if (m.type === "h")
        doc.line(x + w * (m.x1 ?? 0), top + h * m.y, x + w * (m.x2 ?? 1), top + h * m.y);
      else doc.line(x + w * m.x, top + h * (m.y1 ?? 0), x + w * m.x, top + h * (m.y2 ?? 1));
    }
    if (opening === "Стационар") {
      doc.setLineDashPattern([3, 3], 0).setDrawColor("#95a4a8");
      doc.line(x + 2, top + 2, right - 2, top + h - 2);
      doc.line(right - 2, top + 2, x + 2, top + h - 2);
      doc.setLineDashPattern([], 0);
    } else {
      const dir = opening === "Левое" ? -1 : 1,
        end = x + w * (0.5 + 0.23 * dir),
        y = top + h - 10;
      doc.setDrawColor(ink).setLineWidth(1);
      doc.line(x + w * (0.5 - 0.23 * dir), y, end, y);
      doc.line(end - 3 * dir, y - 3, end, y);
      doc.line(end - 3 * dir, y + 3, end, y);
    }
    for (const pos of s.handlePositions[index]) {
      doc
        .setFillColor(ink)
        .rect(
          pos <= 2 ? x + 1 : right - 4,
          top + h * ([2, 3].includes(pos) ? 0.35 : 0.55) - 5,
          3,
          10,
          "F",
        );
    }
  });
}

export function createEstimatePdf() {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true, putOnlyUsedFonts: true });
  doc.addFileToVFS("DejaVuSans.ttf", font.split(",")[1]);
  doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
  doc.setFont("DejaVu", "normal");
  doc.setProperties({ title: "Предварительный расчёт Brand Alum" });
  const text = (
    value: string,
    x: number,
    y: number,
    pt = 10,
    color = ink,
    align: "left" | "right" | "center" = "left",
  ) => doc.setTextColor(color).setFontSize(pt).text(value, x, y, { align });
  const line = (y: number) => doc.setDrawColor(rule).setLineWidth(0.6).line(36, y, 559, y);
  text("BRAND  ALUM", 36, 39, 13);
  text(
    new Date().toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" }),
    559,
    39,
    10,
    muted,
    "right",
  );
  text("Предварительный расчёт", 36, 69, 20);
  return { doc, text, line };
}

export async function localPicture(
  doc: jsPDF,
  path: string,
  cx: number,
  cy: number,
  width: number,
  height: number,
) {
  // Use only the paths selected by the server from the local catalog.
  const bytes = await readFile(join(process.cwd(), "public", path)).catch(() =>
    readFile(join(process.cwd(), ".output", "public", path)),
  );
  const props = doc.getImageProperties(bytes);
  const scale = Math.min(width / props.width, height / props.height);
  const w = scale * props.width,
    h = scale * props.height;
  doc.addImage(bytes, "WEBP", cx - w / 2, cy - h / 2, w, h);
}

export async function makeOrderPdf(q: DealerQuote, s: Selections) {
  const { doc, text, line } = createEstimatePdf();
  text(q.title, 36, 91, 11, muted);

  doc.setFillColor("#f5f7f8").roundedRect(36, 104, 410, 201, 6, 6, "F");
  projection(doc, q, s);
  text("Проекция перегородки", 241, 294, 9, muted, "center");
  await localPicture(doc, q.model.image, 503, 196, 84, 168);
  text(q.model.code, 503, 294, 9, muted, "center");

  let y = 326;
  function space(points: number) {
    if (y + points <= 808) return;
    doc.addPage();
    text("BRAND  ALUM    /    Предварительный расчёт", 36, 40, 11);
    y = 69;
  }
  function row(label: string, value: string) {
    const lines = doc.setFontSize(10).splitTextToSize(value.replace(/\s+/g, " "), 365) as string[];
    space(lines.length * 14 + 6);
    text(label, 36, y, 10, muted);
    for (const part of lines) {
      text(part, 190, y);
      y += 14;
    }
    y += 6;
  }
  row("Дилер", q.dealer.name);
  row("Логин", q.dealer.login);
  row("Почта", q.dealer.email || "Не указана");
  line(y - 6);
  y += 11;
  for (const detail of q.details) row(detail.label, detail.value);
  space(48 + q.sashes.length * 22 + 60);
  y += 12;
  for (const [label, x] of [
    ["Створка", 36],
    ["Система", 105],
    ["Открывание", 325],
    ["Позиции ручек", 449],
  ] as const)
    text(label, x, y, 9, muted);
  line(y + 8);
  y += 25;
  q.sashes.forEach(({ system, opening, positions }, i) => {
    text(String(i + 1), 36, y);
    text(system, 105, y);
    text(opening, 325, y);
    text(positions, 449, y);
    y += 22;
  });
  doc.setFillColor(ink).roundedRect(36, y, 523, 50, 6, 6, "F");
  text("Цена ОПТ", 52, y + 31, 13, "#ffffff");
  text(q.wholesale, 542, y + 32, 18, "#ffffff", "right");
  return Buffer.from(doc.output("arraybuffer"));
}

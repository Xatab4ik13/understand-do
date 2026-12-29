import { buildDealerQuote, type DealerQuote, type OrderInput } from "../configurator/dealerQuote";
import type { DealerIdentity } from "../dealerIdentity";
import { readState } from "./adminStore.server";
import { requireSameOrigin } from "./admin.server";
import { currentDealer } from "./dealer.server";
import { getFrom, getRecipient, getTransporter } from "./mailer.server";

export async function prepareOrder(input: OrderInput) {
  requireSameOrigin();
  const state = await readState();
  const dealer = await currentDealer(state);
  if (!dealer)
    return { ok: false as const, error: "Для отправки заявки войдите по личному логину дилера." };
  if (input.revision !== state.revision)
    return {
      ok: false as const,
      error: "Прайс изменился. Закройте окно и проверьте обновлённую цену.",
    };
  return buildDealerQuote(input, state.pricing, dealer);
}

function messageText(q: DealerQuote) {
  return [
    `Дилер: ${q.dealer.name}`,
    `Логин: ${q.dealer.login}`,
    `Почта: ${q.dealer.email || "не указана"}`,
    "",
    q.title,
    ...q.details.map(({ label, value }) => `${label}: ${value}`),
    "",
    ...q.sashes.map(
      (s, i) => `Створка ${i + 1} · ${s.system} · ${s.opening} · Позиции ручек: ${s.positions}`,
    ),
    "",
    `Цена ОПТ: ${q.wholesale}`,
  ].join("\n");
}

// One in-flight send per dealer. The VPS runs a single application process.
const sending = new Set<string>();
const recent = new Map<string, number[]>();
export async function sendOrder(input: OrderInput & { dealerId: string }) {
  const preview = await prepareOrder(input);
  if (!preview.ok) return preview;
  const { quote } = preview;
  const { id } = quote.dealer;
  if (id !== input.dealerId)
    return { ok: false as const, error: "Учётная запись изменилась. Откройте расчёт заново." };
  return deliverDealerOrder(
    quote.dealer,
    `Brand-Alum-${input.typeId}.pdf`,
    messageText(quote),
    async () => {
      const { makeOrderPdf } = await import("./dealerPdf.server");
      return makeOrderPdf(quote, input.selections);
    },
  );
}

export async function deliverDealerOrder(
  { id, name, email }: DealerIdentity,
  filename: string,
  text: string,
  renderPdf: () => Promise<Buffer>,
) {
  const now = Date.now();
  const times = (recent.get(id) ?? []).filter((time) => now - time < 60000);
  if (sending.has(id) || times.length >= 5)
    return { ok: false as const, error: "Подождите минуту перед повторной отправкой." };
  recent.set(id, [...times, now]);
  sending.add(id);
  try {
    const pdf = await renderPdf();
    await getTransporter().sendMail({
      from: getFrom(),
      to: getRecipient(),
      replyTo: email || undefined,
      subject: `Brand Alum — заявка дилера ${name.replace(/[\r\n]/g, " ")}`,
      text,
      attachments: [
        {
          filename,
          content: pdf,
          contentType: "application/pdf",
        },
      ],
    });
    return { ok: true as const };
  } catch (error) {
    console.error(
      "[dealer-order] send failed",
      (error as NodeJS.ErrnoException).code ?? "PDF/SMTP",
    );
    return { ok: false as const, error: "Не удалось отправить заявку. Повторите попытку позже." };
  } finally {
    sending.delete(id);
  }
}

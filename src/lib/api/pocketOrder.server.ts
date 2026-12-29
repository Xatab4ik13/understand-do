import { buildPocketQuote, pocketSummary, type PocketOrder } from "../configurator/pocketQuote";
import { requireSameOrigin } from "./admin.server";
import { readState } from "./adminStore.server";
import { currentDealer } from "./dealer.server";
import { deliverDealerOrder } from "./dealerOrder.server";

export async function preparePocket(input: PocketOrder, wholesale: boolean) {
  requireSameOrigin();
  const state = await readState();
  const dealer = wholesale ? await currentDealer(state) : null;
  if (wholesale && !dealer)
    return {
      ok: false as const,
      error: "Войдите по личному логину дилера, чтобы получить оптовый расчёт.",
    };
  return buildPocketQuote(input, state, dealer);
}

export async function downloadPocket(input: PocketOrder & { dealer: boolean }) {
  const preview = await preparePocket(input, input.dealer);
  if (!preview.ok) return preview;
  const { makePocketPdf } = await import("./pocketPdf.server");
  const pdf = await makePocketPdf(preview.quote, input.selection);
  return { ok: true as const, pdf: pdf.toString("base64") };
}

export async function sendPocket(input: PocketOrder & { dealerId: string }) {
  const preview = await preparePocket(input, true);
  if (!preview.ok) return preview;
  const { quote } = preview;
  if (!quote.dealer || quote.dealer.id !== input.dealerId)
    return { ok: false as const, error: "Учётная запись изменилась. Откройте расчёт заново." };
  return deliverDealerOrder(
    quote.dealer,
    "Brand-Alum-penal.pdf",
    pocketSummary(quote),
    async () => {
      const { makePocketPdf } = await import("./pocketPdf.server");
      return makePocketPdf(quote, input.selection);
    },
  );
}

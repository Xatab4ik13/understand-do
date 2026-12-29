import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Mail } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Button } from "./ui/button";
import { PartitionProjection } from "./configurator/PartitionProjection";
import { previewDealerOrder, sendDealerOrder } from "@/lib/api/dealerOrder.functions";
import type { DealerQuote, OrderInput } from "@/lib/configurator/dealerQuote";
import { getPartitionType } from "@/lib/configurator/types";
import { pricingQueryOptions } from "@/lib/configurator/pricingQuery";
import { DEALER_QUERY_KEY } from "@/hooks/useDealerMode";

export function DealerOrderDialog({ input, onClose }: { input: OrderInput; onClose: () => void }) {
  const [quote, setQuote] = useState<DealerQuote>();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const client = useQueryClient();
  useEffect(() => {
    let active = true;
    previewDealerOrder({ data: input })
      .then((response) => {
        if (!active) return;
        if (response.ok) setQuote(response.quote);
        else setError(response.error);
      })
      .catch(() => {
        if (active)
          setError("Не удалось получить расчёт. Проверьте подключение и попробуйте снова.");
      });
    return () => {
      active = false;
    };
  }, [input]);

  useEffect(() => {
    if (error) {
      void client.invalidateQueries({ queryKey: pricingQueryOptions().queryKey });
      void client.invalidateQueries({ queryKey: DEALER_QUERY_KEY });
    }
  }, [error, client]);

  async function send() {
    if (!quote || sending || sent) return;
    setSending(true);
    setError("");
    try {
      const response = await sendDealerOrder({ data: { ...input, dealerId: quote.dealer.id } });
      if (response.ok) setSent(true);
      else setError(response.error);
    } catch {
      setError("Не удалось подтвердить отправку. Проверьте подключение.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !sending) onClose();
      }}
    >
      <DialogContent className="max-h-[92dvh] max-w-2xl gap-4 overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle>{sent ? "Заявка отправлена" : "Предварительный расчёт"}</DialogTitle>
          <DialogDescription>
            {sent
              ? "Менеджеру отправлены PDF с расчётом и ваши данные."
              : "Проверьте параметры перед отправкой. К письму приложим PDF с оптовой ценой."}
          </DialogDescription>
        </DialogHeader>
        {sent ? (
          <div className="flex items-center justify-between">
            <CheckCircle2 aria-hidden className="size-7 text-emerald-600" />
            <Button onClick={onClose}>Готово</Button>
          </div>
        ) : (
          <>
            {!quote && !error && <p role="status">Готовим расчёт…</p>}
            {quote && (
              <div className="min-w-0 space-y-4 text-sm">
                <div className="[overflow-wrap:anywhere]">
                  <p className="font-medium">{quote.dealer.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Логин {quote.dealer.login} · {quote.dealer.email || "Почта не указана"}
                  </p>
                </div>
                <h3 className="font-medium">{quote.title}</h3>
                <div className="grid grid-cols-[minmax(0,1fr)_20%] items-center gap-3 rounded-xl bg-muted/50 p-3">
                  <div className="[&_svg]:h-36 sm:[&_svg]:h-44">
                    <PartitionProjection
                      {...input.selections}
                      type={getPartitionType(input.typeId)!}
                      glassName={quote.glass}
                      sashHeight={quote.sashHeight}
                      sashWidth={quote.sashWidth}
                    />
                  </div>
                  <img
                    src={quote.model.image}
                    alt={quote.model.code}
                    className="h-36 w-full object-contain sm:h-44"
                  />
                </div>
                <dl className="divide-y">
                  {quote.details.map(({ label, value }) => (
                    <div key={label} className="flex justify-between gap-2 py-1.5">
                      <dt className="shrink-0 text-muted-foreground">{label}</dt>
                      <dd className="text-right [overflow-wrap:anywhere]">{value}</dd>
                    </div>
                  ))}
                </dl>
                <ol className="grid gap-2 sm:grid-cols-2">
                  {quote.sashes.map(({ system, opening, positions }, i) => (
                    <li key={i} className="rounded-lg border p-3">
                      <p className="mb-1 font-medium">Створка №{i + 1}</p>
                      <p>{system}</p>
                      <p className="text-xs text-muted-foreground">Открывание · {opening}</p>
                      <p className="text-xs text-muted-foreground">Позиции ручек · {positions}</p>
                    </li>
                  ))}
                </ol>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-foreground px-4 py-3 text-background">
                  <span>Цена ОПТ</span>
                  <strong className="text-lg">{quote.wholesale}</strong>
                </div>
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" disabled={sending} onClick={onClose}>
                Вернуться к расчёту
              </Button>
              {quote && (
                <Button onClick={send} disabled={sending}>
                  <Mail className="size-4" />
                  {sending ? "Отправляем…" : "Отправить на почту"}
                </Button>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

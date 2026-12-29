import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Mail } from "lucide-react";
import { toast } from "sonner";
import { ContactRequestDialog } from "./ContactRequestDialog";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { PartitionProjection } from "./configurator/PartitionProjection";
import {
  previewPocketOrder,
  sendPocketOrder,
  downloadPocketPdf,
} from "@/lib/api/pocketOrder.functions";
import type { PocketQuote, PocketOrder } from "@/lib/configurator/pocketQuote";
import { pricingQueryOptions } from "@/lib/configurator/pricingQuery";
import { getPartitionType } from "@/lib/configurator/types";
import { DEALER_QUERY_KEY } from "@/hooks/useDealerMode";

type ActionProps = { input: PocketOrder; isDealer: boolean; errors: string[] };
type Preview = { input: PocketOrder; quote: PocketQuote };
function QuoteDetails({ input: { selection: s }, quote: q }: Preview) {
  const type = getPartitionType(s.count === 2 ? "type-2" : "type-1")!;
  return (
    <div className="min-w-0 space-y-4 text-sm">
      {q.dealer && (
        <div className="[overflow-wrap:anywhere]">
          <p className="font-medium">{q.dealer.name}</p>
          <p className="text-xs text-muted-foreground">
            Логин {q.dealer.login} · {q.dealer.email || "Почта не указана"}
          </p>
        </div>
      )}
      <h3 className="font-semibold">{q.title}</h3>
      {q.model ? (
        <div
          className={
            q.frameImage
              ? "grid grid-cols-[minmax(0,1fr)_36%_16%] items-center gap-2 rounded-xl bg-muted/50 p-3"
              : "grid grid-cols-[minmax(0,1fr)_20%] items-center gap-3 rounded-xl bg-muted/50 p-3"
          }
        >
          <div className="[&_svg]:h-36 sm:[&_svg]:h-44">
            <PartitionProjection
              type={type}
              openingHeight={s.height}
              openingWidth={s.width * s.count}
              sashWidth={s.width}
              sashHeight={s.height}
              glassName={q.glass}
              profileId={s.profileId}
              modelId={s.modelId}
              openings={s.count === 2 ? ["Левое", "Правое"] : ["Левое"]}
              handlePositions={s.handlePositions}
            />
          </div>
          {q.frameImage && (
            <img
              src={q.frameImage}
              alt="Каркас пенала"
              className="h-32 w-full object-contain sm:h-40"
            />
          )}
          <img
            src={q.model.image}
            alt={q.model.code}
            className="h-36 w-full object-contain sm:h-44"
          />
        </div>
      ) : (
        q.frameImage && (
          <img src={q.frameImage} alt="Каркас пенала" className="h-44 w-full object-contain" />
        )
      )}
      {[q.details, q.prices].map((rows, i) => (
        <dl className={i ? "divide-y rounded-xl bg-muted/50 px-3 py-1" : "divide-y"} key={i}>
          {rows.map(({ label, value }) => (
            <div key={label} className="flex justify-between gap-2 py-1.5">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
      ))}
      <div className="flex items-center justify-between gap-2 rounded-xl bg-foreground px-4 py-3 text-background">
        <span>{q.totalLabel}</span>
        <strong className="text-lg">{q.total}</strong>
      </div>
    </div>
  );
}

export function PocketActions({ input, isDealer, errors }: ActionProps) {
  const client = useQueryClient();
  const [busy, setBusy] = useState<"preview" | "download" | "send" | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [contact, setContact] = useState<PocketOrder | null>(null);
  const [error, setError] = useState("");
  const disabled = busy !== null || errors.length > 0;
  function refresh() {
    void client.invalidateQueries({ queryKey: pricingQueryOptions().queryKey });
    void client.invalidateQueries({ queryKey: DEALER_QUERY_KEY });
  }
  async function open() {
    if (!isDealer) {
      setContact(input);
      return;
    }
    setBusy("preview");
    setError("");
    try {
      const result = await previewPocketOrder({ data: input });
      if (!result.ok) {
        toast.error(result.error);
        refresh();
        return;
      }
      setPreview({ input, quote: result.quote });
    } catch {
      toast.error("Не удалось получить расчёт. Попробуйте снова.");
    } finally {
      setBusy(null);
    }
  }
  async function download() {
    setBusy("download");
    try {
      const result = await downloadPocketPdf({ data: { ...input, dealer: isDealer } });
      if (!result.ok) {
        toast.error(result.error);
        refresh();
        return;
      }
      const bytes = Uint8Array.from(atob(result.pdf), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "Brand-Alum-penal.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      toast.error("Не удалось сформировать PDF. Попробуйте снова.");
    } finally {
      setBusy(null);
    }
  }
  async function send() {
    if (!preview?.quote.dealer || busy) return;
    setBusy("send");
    setError("");
    try {
      const result = await sendPocketOrder({
        data: { ...preview.input, dealerId: preview.quote.dealer.id },
      });
      if (!result.ok) {
        setError(result.error);
        refresh();
        return;
      }
      setPreview(null);
      toast.success("Заявка с PDF отправлена");
    } catch {
      setError("Не удалось подтвердить отправку. Проверьте подключение.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <>
      <Button className="w-full" disabled={disabled} onClick={download}>
        <Download />
        {busy === "download" ? "Готовим PDF…" : "Скачать PDF"}
      </Button>
      <Button className="w-full" variant="outline" disabled={disabled} onClick={open}>
        <Mail />
        {busy === "preview" ? "Готовим расчёт…" : "Оставить заявку"}
      </Button>
      {contact && (
        <ContactRequestDialog
          open
          pocket={contact}
          onOpenChange={(o) => {
            if (!o) setContact(null);
          }}
        />
      )}
      {preview && (
        <Dialog
          open
          onOpenChange={(o) => {
            if (!o && busy !== "send") setPreview(null);
          }}
        >
          <DialogContent className="max-h-[92dvh] max-w-2xl gap-4 overflow-y-auto p-4 sm:p-6">
            <DialogHeader className="pr-8 text-left">
              <DialogTitle>Предварительный расчёт</DialogTitle>
              <DialogDescription>
                Проверьте комплектацию. К письму приложим PDF с оптовой ценой и вашими данными.
              </DialogDescription>
            </DialogHeader>
            <QuoteDetails {...preview} />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button disabled={!!busy} variant="outline" onClick={() => setPreview(null)}>
                Вернуться к расчёту
              </Button>
              <Button disabled={!!busy} onClick={send}>
                <Mail />
                {busy === "send" ? "Отправляем…" : "Отправить на почту"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

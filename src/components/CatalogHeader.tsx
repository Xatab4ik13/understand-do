import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { DealerLoginDialog } from "@/components/DealerLoginDialog";
import { DealerRequestDialog } from "@/components/DealerRequestDialog";
import { SiteMenu } from "@/components/SiteMenu";

import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { useDealerMode, useInvalidateDealerMode } from "@/hooks/useDealerMode";
import { dealerLogout } from "@/lib/api/dealer.functions";
import { logoUrl } from "@/lib/brand";

type ModalKind = null | "dealer-login" | "dealer-request";

export function CatalogHeader() {
  const [modal, setModal] = useState<ModalKind>(null);
  const isDealer = useDealerMode();
  const invalidate = useInvalidateDealerMode();

  const onLogout = async () => {
    try {
      await dealerLogout();
      await invalidate();
      toast.success("Дилерский режим выключен");
    } catch (e) {
      console.error(e);
      toast.error("Не удалось выйти");
    }
  };

  return (
    <>
      <Toaster richColors />
      <header className="glass-bar sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 px-5 md:h-24 md:px-8">
          <Link
            to="/"
            aria-label="Brand Alum — главная"
            className="flex h-14 items-center gap-2.5 md:h-full"
          >
            <img src={logoUrl} alt="Логотип Brand Alum" className="h-full w-auto" />
            <div className="flex flex-col justify-center">
              <div className="inline-flex flex-col">
                <span className="font-display text-2xl font-semibold uppercase leading-[0.82] text-foreground md:text-[2rem]">
                  Brand
                </span>
                <span className="font-display text-2xl font-semibold uppercase leading-[0.82] text-foreground md:text-[2rem]">
                  Alum
                </span>
              </div>
              <span className="mt-1 hidden text-xs font-medium leading-tight text-muted-foreground sm:block">
                Алюминиевые стеклянные перегородки
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1 sm:gap-3">
            {isDealer && (
              <span className="rounded-full bg-muted px-2 py-1.5 text-center text-xs font-medium sm:px-3">
                Режим дилера
              </span>
            )}
            <SiteMenu
              isDealer={isDealer}
              onDealerLogin={() => setModal("dealer-login")}
              onDealerRequest={() => setModal("dealer-request")}
              onLogout={onLogout}
            />
          </div>
        </div>
      </header>

      <DealerLoginDialog
        open={modal === "dealer-login"}
        onOpenChange={(o) => setModal(o ? "dealer-login" : null)}
      />

      <DealerRequestDialog
        open={modal === "dealer-request"}
        onOpenChange={(o) => setModal(o ? "dealer-request" : null)}
      />
    </>
  );
}

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { LoginPasswordInput } from "@/components/LoginPasswordInput";
import { dealerLogin } from "@/lib/api/dealer.functions";
import { useInvalidateDealerMode } from "@/hooks/useDealerMode";
import { toast } from "sonner";

export function DealerLoginDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const invalidate = useInvalidateDealerMode();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setLoading(true);
    try {
      const res = await dealerLogin({ data: { login, password } });
      if (res.ok) {
        toast.success("Дилерский режим включён");
        await invalidate();
        setPassword("");
        onOpenChange(false);
      } else {
        toast.error("Неверный логин или пароль");
      }
    } catch (err) {
      console.error(err);
      toast.error("Ошибка входа");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) setPassword(""); onOpenChange(o); }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Вход для дилеров</DialogTitle>
          
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="dealer-login">Логин</Label>
            <Input
              id="dealer-login"
              autoFocus
              autoComplete="username"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              disabled={loading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dealer-password">Пароль</Label>
            <LoginPasswordInput
              id="dealer-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading || !password}>
              {loading ? "Проверяем…" : "Войти"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

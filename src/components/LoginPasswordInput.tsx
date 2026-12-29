import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type LoginPasswordInputProps = Pick<
  ComponentProps<"input">,
  "id" | "value" | "onChange" | "disabled" | "required" | "maxLength"
>;

export function LoginPasswordInput(props: LoginPasswordInputProps) {
  const [visible, setVisible] = useState(true);
  const label = visible ? "Скрыть пароль" : "Показать пароль";
  const Icon = visible ? Eye : EyeOff;

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        autoComplete="current-password"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className="pr-12 [&::-ms-reveal]:hidden"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute inset-y-0 right-0 size-11 rounded-xl text-muted-foreground [&_svg]:size-5"
        aria-label={label}
        aria-controls={props.id}
        title={label}
        disabled={props.disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setVisible((current) => !current)}
      >
        <Icon aria-hidden="true" />
      </Button>
    </div>
  );
}

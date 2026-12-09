"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, LogIn, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { signInSchema, type SignInInput } from "../schemas";

const LAST_USERNAME_KEY = "qp-last-username";

function signInErrorMessage(status: number | undefined): string {
  if (status === 429) return "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút.";
  if (status === 403) return "Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.";
  if (status === 400 || status === 401 || status === 422) return "Tên đăng nhập hoặc mật khẩu không đúng.";
  return "Có lỗi xảy ra. Hãy kiểm tra kết nối mạng và thử lại.";
}

function readLastUsername(): string {
  try {
    return window.localStorage.getItem(LAST_USERNAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveLastUsername(username: string) {
  try {
    window.localStorage.setItem(LAST_USERNAME_KEY, username);
  } catch {
    // Storage can be unavailable (private mode); signing in still works.
  }
}

export function LoginForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({ resolver: zodResolver(signInSchema), defaultValues: { username: "", password: "" } });

  useEffect(() => {
    const saved = readLastUsername();
    if (saved) setValue("username", saved, { shouldValidate: false });
  }, [setValue]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const identifier = values.username.trim();
    try {
      const { error } = identifier.includes("@")
        ? await authClient.signIn.email({ email: identifier, password: values.password })
        : await authClient.signIn.username({ username: identifier, password: values.password });
      if (error) {
        setFormError(signInErrorMessage(error.status));
        return;
      }
      saveLastUsername(identifier);
      router.replace("/");
      router.refresh();
    } catch {
      setFormError(signInErrorMessage(undefined));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div>
        <Label htmlFor="username">Tên đăng nhập hoặc email</Label>
        <Input
          id="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="@tenban"
          autoFocus
          aria-invalid={Boolean(errors.username)}
          aria-describedby="username-error"
          {...register("username")}
        />
        <FieldError id="username-error">{errors.username?.message}</FieldError>
      </div>
      <div>
        <Label htmlFor="password">Mật khẩu</Label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby="password-error"
            className="pr-12"
            onKeyDown={(event) => setCapsLock(event.getModifierState("CapsLock"))}
            onKeyUp={(event) => setCapsLock(event.getModifierState("CapsLock"))}
            {...register("password")}
          />
          <button
            type="button"
            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((value) => !value)}
            className="absolute inset-y-0 right-0.5 flex w-11 items-center justify-center rounded-full text-muted transition-colors hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/20 focus-visible:outline-none"
          >
            {showPassword ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          </button>
        </div>
        <FieldError id="password-error">{errors.password?.message}</FieldError>
        {capsLock ? (
          <p className="mt-1.5 flex items-center gap-1.5 text-caption text-warning-ink">
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
            Caps Lock đang bật.
          </p>
        ) : null}
      </div>
      {formError ? (
        <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
          {formError}
        </p>
      ) : null}
      <Button type="submit" size="lg" loading={isSubmitting} className="mt-2 w-full">
        {isSubmitting ? null : <LogIn aria-hidden />}
        Đăng nhập
      </Button>
      <p className="text-center text-caption text-muted">
        Quên mật khẩu hoặc chưa có tài khoản? Liên hệ quản trị viên để được hỗ trợ.
      </p>
    </form>
  );
}

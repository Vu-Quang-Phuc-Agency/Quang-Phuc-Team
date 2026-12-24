"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  CheckCircle2,
  CircleAlert,
  Eye,
  EyeOff,
  LockKeyhole,
  LogIn,
  ShieldCheck,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm, type FieldError as FormFieldError } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { BrandLockup } from "./brand-mark";
import { useLanguage, type Lang } from "./language-provider";
import { signInSchema, type SignInInput } from "../schemas";

const LAST_USERNAME_KEY = "qp-last-username";

type ErrorKind = "credentials" | "rate" | "locked" | "network";

const COPY = {
  vi: {
    description: "Đăng nhập để quản lý agency của bạn.",
    heading: "Đăng nhập",
    identifierLabel: "Tên đăng nhập hoặc email",
    identifierPlaceholder: "tenban hoặc email",
    passwordLabel: "Mật khẩu",
    forgot: "Quên mật khẩu?",
    remember: "Ghi nhớ đăng nhập",
    submit: "Đăng nhập",
    submitting: "Đang đăng nhập…",
    success: "Đăng nhập thành công. Đang chuyển hướng…",
    security: "Bảo mật tuyệt đối · Dữ liệu của bạn được bảo vệ.",
    resetHint: "Hệ thống chưa hỗ trợ tự đặt lại mật khẩu. Vui lòng liên hệ quản trị viên để được cấp lại.",
    capsLock: "Caps Lock đang bật.",
    showPassword: "Hiện mật khẩu",
    hidePassword: "Ẩn mật khẩu",
    errors: {
      credentials: "Tên đăng nhập hoặc mật khẩu không đúng.",
      rate: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút.",
      locked: "Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.",
      network: "Có lỗi xảy ra. Hãy kiểm tra kết nối mạng và thử lại.",
    },
  },
  en: {
    description: "Sign in to manage your agency.",
    heading: "Sign in",
    identifierLabel: "Email or username",
    identifierPlaceholder: "username or email",
    passwordLabel: "Password",
    forgot: "Forgot password?",
    remember: "Remember me",
    submit: "Sign in",
    submitting: "Signing in…",
    success: "Signed in successfully. Redirecting…",
    security: "Fully secure · Your data is protected.",
    resetHint: "Self-service password reset isn't available yet. Please contact an administrator.",
    capsLock: "Caps Lock is on.",
    showPassword: "Show password",
    hidePassword: "Hide password",
    errors: {
      credentials: "Incorrect username or password.",
      rate: "Too many attempts. Please try again in 15 minutes.",
      locked: "This account is locked. Please contact an administrator.",
      network: "Something went wrong. Check your connection and try again.",
    },
  },
} as const;

function errorKindFromStatus(status: number | undefined): ErrorKind {
  if (status === 429) return "rate";
  if (status === 403) return "locked";
  if (status === 400 || status === 401 || status === 422) return "credentials";
  return "network";
}

function fieldMessage(error: FormFieldError | undefined, field: "username" | "password", lang: Lang) {
  if (!error) return undefined;
  if (lang === "vi") return error.message;
  if (field === "username") {
    if (error.type === "too_small") return "Username or email must be at least 3 characters.";
    if (error.type === "too_big") return "Username or email is too long.";
    return "Please enter your username or email.";
  }
  if (error.type === "too_small") return "Please enter your password.";
  return "Please check your password.";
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
  const { lang } = useLanguage();
  const copy = COPY[lang];
  const [errorKind, setErrorKind] = useState<ErrorKind | null>(null);
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [showResetHint, setShowResetHint] = useState(false);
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

  const usernameError = fieldMessage(errors.username, "username", lang);
  const passwordError = fieldMessage(errors.password, "password", lang);

  const onSubmit = handleSubmit(async (values) => {
    setErrorKind(null);
    setShowResetHint(false);
    const identifier = values.username.trim();
    try {
      const { error } = identifier.includes("@")
        ? await authClient.signIn.email({ email: identifier, password: values.password, rememberMe: remember })
        : await authClient.signIn.username({ username: identifier, password: values.password, rememberMe: remember });
      if (error) {
        setErrorKind(errorKindFromStatus(error.status));
        return;
      }
      saveLastUsername(identifier);
      setSuccess(true);
      window.setTimeout(() => {
        router.replace("/overview");
        router.refresh();
      }, 900);
    } catch {
      setErrorKind("network");
    }
  });

  return (
    <div>
      <div className="flex flex-col items-center text-center">
        <BrandLockup className="mx-auto h-24" />
        <p className="mt-3 text-sm font-bold text-ink">Quang Phúc Team</p>
        <h1 className="mt-1 text-h1 font-bold tracking-[-0.01em] text-ink">{copy.heading}</h1>
        <p className="mt-1 text-[10px] font-semibold tracking-[0.22em] text-muted uppercase">
          Học · Phát triển · Thành công
        </p>
        <p className="mt-3 text-sm text-body">{copy.description}</p>
      </div>

      <div aria-hidden className="my-6 h-px w-full bg-line-soft" />

      <form
        onSubmit={onSubmit}
        onInput={() => {
          if (errorKind) setErrorKind(null);
        }}
        noValidate
        className="flex flex-col gap-5"
      >
        <div>
          <Label htmlFor="username" className="mb-2">
            {copy.identifierLabel}
          </Label>
          <div className="group relative">
            <UserRound
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted transition-colors group-focus-within:text-brand-ink"
              strokeWidth={1.75}
              aria-hidden
            />
            <Input
              id="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder={copy.identifierPlaceholder}
              autoFocus
              disabled={success}
              aria-invalid={Boolean(errors.username) || Boolean(errorKind)}
              aria-describedby="username-error"
              className="h-14 rounded-sm pr-4 pl-12"
              {...register("username")}
            />
          </div>
          <FieldError id="username-error">{usernameError}</FieldError>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <Label htmlFor="password" className="mb-0">
              {copy.passwordLabel}
            </Label>
            <button
              type="button"
              aria-expanded={showResetHint}
              aria-controls="reset-password-hint"
              onClick={() => setShowResetHint((value) => !value)}
              className="rounded-sm text-caption font-semibold text-brand-ink transition-colors hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/20 focus-visible:outline-none"
            >
              {copy.forgot}
            </button>
          </div>
          <div className="group relative">
            <LockKeyhole
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted transition-colors group-focus-within:text-brand-ink"
              strokeWidth={1.75}
              aria-hidden
            />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              disabled={success}
              aria-invalid={Boolean(errors.password) || Boolean(errorKind)}
              aria-describedby="password-error"
              className="h-14 rounded-sm pr-12 pl-12"
              onKeyDown={(event) => setCapsLock(event.getModifierState("CapsLock"))}
              onKeyUp={(event) => setCapsLock(event.getModifierState("CapsLock"))}
              {...register("password")}
            />
            <button
              type="button"
              disabled={success}
              aria-label={showPassword ? copy.hidePassword : copy.showPassword}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((value) => !value)}
              className="absolute inset-y-0 right-1 my-auto flex size-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface hover:text-ink focus-visible:ring-4 focus-visible:ring-brand/20 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
            >
              {showPassword ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
            </button>
          </div>
          <FieldError id="password-error">{passwordError}</FieldError>
          {capsLock ? (
            <p className="mt-1.5 flex items-center gap-1.5 text-caption text-warning-ink">
              <TriangleAlert className="size-4 shrink-0" aria-hidden />
              {copy.capsLock}
            </p>
          ) : null}
          {showResetHint ? (
            <p
              id="reset-password-hint"
              className="mt-2 rounded-sm border border-brand/20 bg-brand-tint px-3 py-2 text-caption text-brand-ink"
            >
              {copy.resetHint}
            </p>
          ) : null}
        </div>

        <label className="inline-flex w-fit cursor-pointer items-center gap-2.5 text-sm font-medium text-body select-none">
          <span className="relative flex size-5 items-center justify-center">
            <input
              type="checkbox"
              checked={remember}
              disabled={success}
              onChange={(event) => setRemember(event.target.checked)}
              className="peer size-5 appearance-none rounded-xs border border-line bg-card shadow-soft transition-all duration-150 checked:border-brand checked:bg-brand focus-visible:ring-4 focus-visible:ring-brand/20 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />
            <Check
              className="pointer-events-none absolute size-3.5 text-white opacity-0 transition-opacity peer-checked:opacity-100"
              strokeWidth={3}
              aria-hidden
            />
          </span>
          {copy.remember}
        </label>

        {errorKind ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-sm border border-danger/20 bg-danger-tint px-3.5 py-3 text-sm text-danger-ink"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>{copy.errors[errorKind]}</p>
          </div>
        ) : null}

        {success ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-sm border border-success/20 bg-success-tint px-3.5 py-3 text-sm text-success-ink"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>{copy.success}</p>
          </div>
        ) : null}

        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          disabled={success}
          className="mt-1 h-14 w-full text-base"
        >
          {success ? (
            <>
              <CheckCircle2 aria-hidden />
              {copy.submit}
            </>
          ) : isSubmitting ? (
            copy.submitting
          ) : (
            <>
              <LogIn aria-hidden />
              {copy.submit}
            </>
          )}
        </Button>

        <p className="flex items-center justify-center gap-1.5 text-center text-[13px] leading-5 text-muted">
          <ShieldCheck className="size-4 shrink-0 text-brand-ink" aria-hidden />
          {copy.security}
        </p>
      </form>

      <div className="mt-5 border-t border-line-soft pt-4 text-center text-sm text-body">
        <p>
          Chưa có tài khoản?{" "}
          <Link href="/thongtin" className="font-semibold text-brand-ink hover:underline">
            Gửi hồ sơ tham gia
          </Link>
        </p>
        <p className="mt-1">
          Đã gửi hồ sơ?{" "}
          <Link href="/thongtin#tra-cuu" className="font-semibold text-brand-ink hover:underline">
            Tra cứu trạng thái
          </Link>
        </p>
        <p className="mt-2 text-caption text-muted">Tài khoản chỉ hoạt động sau khi hồ sơ được ban quản trị duyệt.</p>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, MessageCircle } from "lucide-react";
import { z } from "zod";
import { adminButton, adminInput, errorMessage, FormError, FormField } from "@/components/admin/ui";
import { LogoImage } from "@/components/ui/Logo";
import {
  type CurrentUser,
  loginSchema,
  resetPasswordSchema,
  useCurrentUser,
  useLogin,
  usePasswordResetOptions,
  useResetPassword,
  useSendResetCode,
} from "@/features/auth/auth";
import { site } from "@/config/site";
import { track } from "@/lib/analytics";
import { type ApiError, apiPost } from "@/lib/api";
import { cn } from "@/lib/cn";
import { homeFor } from "./PortalShell";

const PHONE = /^(03\d{9}|(\+|00)[1-9]\d{7,14})$/;

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  phone: z
    .string()
    .trim()
    .refine((value) => PHONE.test(value.replace(/[\s()-]/g, "")), "Enter a valid phone number, e.g. 0300 1234567."),
  password: z.string().min(8, "Use at least 8 characters.").max(128),
});

function destination(user: CurrentUser, next: string | null) {
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  return safe && user.role === "PATIENT" ? safe : homeFor(user);
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-stone-50 p-5">
      <div className="w-full max-w-sm">
        <Link href="/" className="flex items-center justify-center gap-2.5">
          <LogoImage className="h-10" />
        </Link>
        <div className="mt-6 rounded-2xl bg-white p-7 shadow-sm ring-1 ring-stone-200">
          <h1 className="text-lg font-semibold text-stone-900">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-stone-500">{subtitle}</p> : null}
          {children}
        </div>
      </div>
    </main>
  );
}

export function PortalLogin() {
  const id = useId();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const me = useCurrentUser();
  const login = useLogin();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({});

  useEffect(() => {
    if (me.data) router.replace(destination(me.data, next));
  }, [me.data, next, router]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = loginSchema.safeParse({ identifier, password });
    if (!parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      setErrors({ identifier: fields.identifier?.[0], password: fields.password?.[0] });
      return;
    }
    setErrors({});
    login.mutate(parsed.data);
  };

  return (
    <Card title="Sign in" subtitle="Use the phone number you registered with.">
      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
        <FormField id={`${id}-phone`} label="Phone number" error={errors.identifier}>
          <input
            id={`${id}-phone`}
            type="tel"
            autoComplete="username"
            autoFocus
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            aria-invalid={Boolean(errors.identifier)}
            className={adminInput}
          />
        </FormField>
        <FormField id={`${id}-password`} label="Password" error={errors.password}>
          <input
            id={`${id}-password`}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(errors.password)}
            className={adminInput}
          />
        </FormField>
        <FormError message={login.isError ? errorMessage(login.error) : null} />
        <button type="submit" disabled={login.isPending} className={adminButton("primary", "h-10 w-full")}>
          {login.isPending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          Sign in
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-stone-600">
        New here?{" "}
        <Link
          href={next ? `/register/?next=${encodeURIComponent(next)}` : "/register/"}
          className="font-medium text-brand-800 underline"
        >
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-center text-sm">
        <Link href="/forgot-password/" className="text-stone-600 underline underline-offset-2 hover:text-stone-900">
          Forgot your password?
        </Link>
      </p>
    </Card>
  );
}

export function PortalRegister() {
  const id = useId();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const client = useQueryClient();
  const me = useCurrentUser();
  const [role, setRole] = useState<"PATIENT" | "PROVIDER">(params.get("role") === "physio" ? "PROVIDER" : "PATIENT");
  const [values, setValues] = useState({ name: "", phone: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof values, string>>>({});

  const register = useMutation<CurrentUser, ApiError, typeof values & { role: string }>({
    mutationFn: (body) => apiPost<CurrentUser>("/auth/register", body),
    onSuccess: (user) => {
      // Ads measure sign-ups by role only, never by who signed up.
      track("CompleteRegistration", { content_name: user.role === "PROVIDER" ? "physiotherapist" : "patient" });
      client.setQueryData(["auth", "me"], user);
    },
  });

  useEffect(() => {
    if (me.data) router.replace(destination(me.data, next));
  }, [me.data, next, router]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      setErrors({ name: fields.name?.[0], phone: fields.phone?.[0], password: fields.password?.[0] });
      return;
    }
    setErrors({});
    register.mutate({ ...parsed.data, role });
  };

  const field = (name: keyof typeof values, label: string, type: string, autoComplete: string, hint?: string) => (
    <FormField id={`${id}-${name}`} label={label} hint={hint} error={errors[name]}>
      <input
        id={`${id}-${name}`}
        type={type}
        autoComplete={autoComplete}
        value={values[name]}
        onChange={(event) => setValues((prev) => ({ ...prev, [name]: event.target.value }))}
        aria-invalid={Boolean(errors[name])}
        className={adminInput}
      />
    </FormField>
  );

  return (
    <Card title="Create your account">
      <div role="group" aria-label="Account type" className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-stone-100 p-1">
        {(
          [
            ["PATIENT", "I need a physio"],
            ["PROVIDER", "I am a physio"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={role === value}
            onClick={() => setRole(value)}
            className={cn(
              "h-8 rounded-md text-sm font-medium transition",
              role === value ? "bg-white text-stone-900 shadow-sm" : "text-stone-600",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
        {field("name", "Full name", "text", "name")}
        {field("phone", "Phone number", "tel", "tel", "Stays hidden until 2 hours before a session.")}
        {field("password", "Password", "password", "new-password", "At least 8 characters.")}
        {role === "PROVIDER" ? (
          <p className="text-xs text-stone-600">
            Once approved, we send new requests near you to this number on WhatsApp. You can turn this off in your
            profile.
          </p>
        ) : null}
        <FormError message={register.isError ? errorMessage(register.error) : null} />
        <button type="submit" disabled={register.isPending} className={adminButton("primary", "h-10 w-full")}>
          {register.isPending ? "Creating..." : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-stone-600">
        Already registered?{" "}
        <Link href="/login/" className="font-medium text-brand-800 underline">
          Sign in
        </Link>
      </p>
    </Card>
  );
}

const RESEND_SECONDS = 60;

/**
 * Forgotten password. Once the WhatsApp template is approved the site sends the code itself;
 * until then support send it by hand after checking who is asking. Either way the person types
 * the code here and chooses the new password themselves.
 */
export function PortalForgotPassword() {
  const id = useId();
  const router = useRouter();
  const options = usePasswordResetOptions();
  const send = useSendResetCode();
  const reset = useResetPassword();
  const selfService = options.data?.self_service ?? false;
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [values, setValues] = useState({ code: "", next: "", confirm: "" });
  const [errors, setErrors] = useState<{ phone?: string; code?: string; next?: string; confirm?: string }>({});
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((left) => left - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const phoneError = (value: string) =>
    PHONE.test(value.replace(/[\s()-]/g, "")) ? undefined : "Enter a valid phone number, e.g. 0300 1234567.";

  const sendCode = (event?: FormEvent) => {
    event?.preventDefault();
    const problem = phoneError(phone);
    setErrors({ phone: problem });
    if (problem) return;
    send.mutate(
      { phone: phone.trim() },
      {
        onSuccess: () => {
          setStep("code");
          setWait(RESEND_SECONDS);
        },
      },
    );
  };

  const submitReset = (event: FormEvent) => {
    event.preventDefault();
    const parsed = resetPasswordSchema.safeParse(values);
    const next: typeof errors = { phone: phoneError(phone) };
    if (!parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      Object.assign(next, { code: fields.code?.[0], next: fields.next?.[0], confirm: fields.confirm?.[0] });
    }
    setErrors(next);
    if (!parsed.success || next.phone) return;
    reset.mutate(
      { phone: phone.trim(), code: parsed.data.code, new_password: parsed.data.next },
      { onSuccess: (user) => router.replace(destination(user, null)) },
    );
  };

  const field = (name: "code" | "next" | "confirm", label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <FormField id={`${id}-${name}`} label={label} error={errors[name]}>
      <input
        id={`${id}-${name}`}
        value={values[name]}
        onChange={(event) => setValues((prev) => ({ ...prev, [name]: event.target.value }))}
        aria-invalid={Boolean(errors[name])}
        className={adminInput}
        {...props}
      />
    </FormField>
  );

  const phoneField = (
    <FormField id={`${id}-phone`} label="Phone number" error={errors.phone}>
      <input
        id={`${id}-phone`}
        type="tel"
        autoComplete="tel"
        placeholder="0300 1234567"
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        aria-invalid={Boolean(errors.phone)}
        className={adminInput}
      />
    </FormField>
  );

  if (options.isPending) {
    return (
      <Card title="Reset your password">
        <div role="status" aria-label="Loading" className="mt-6 grid place-items-center py-6">
          <LoaderCircle className="size-5 animate-spin text-stone-400" aria-hidden="true" />
        </div>
      </Card>
    );
  }

  if (selfService && step === "phone") {
    return (
      <Card title="Reset your password" subtitle="We'll send a 6-digit code to your WhatsApp.">
        <form onSubmit={sendCode} noValidate className="mt-6 space-y-4">
          {phoneField}
          <FormError message={send.isError ? errorMessage(send.error) : null} />
          <button type="submit" disabled={send.isPending} className={adminButton("primary", "h-10 w-full")}>
            {send.isPending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
            Send code
          </button>
        </form>
        <BackToLogin />
      </Card>
    );
  }

  const supportText = encodeURIComponent("Assalam o Alaikum, I forgot my Khidmat password. Please send me a reset code.");
  return (
    <Card
      title="Choose a new password"
      subtitle={selfService ? "Enter the code we sent to your WhatsApp. It works for 10 minutes." : undefined}
    >
      {!selfService ? (
        <div className="mt-5 space-y-3 rounded-xl bg-brand-50 p-4 text-sm text-brand-950 ring-1 ring-brand-100">
          <p>
            Message our support on WhatsApp <strong>from the number you registered with</strong>. They&apos;ll check
            it&apos;s you and send you a 6-digit code.
          </p>
          <a
            href={`https://wa.me/${site.whatsappNumber}?text=${supportText}`}
            target="_blank"
            rel="noopener noreferrer"
            className={adminButton("primary", "w-full")}
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            Message support on WhatsApp
          </a>
        </div>
      ) : null}
      <form onSubmit={submitReset} noValidate className="mt-6 space-y-4">
        {phoneField}
        {field("code", "6-digit code", { inputMode: "numeric", autoComplete: "one-time-code", maxLength: 6, placeholder: "123456" })}
        {field("next", "New password", { type: "password", autoComplete: "new-password" })}
        {field("confirm", "Type the new password again", { type: "password", autoComplete: "new-password" })}
        <FormError message={reset.isError ? errorMessage(reset.error) : null} />
        <button type="submit" disabled={reset.isPending} className={adminButton("primary", "h-10 w-full")}>
          {reset.isPending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          Save and sign in
        </button>
      </form>
      {selfService ? (
        <div className="mt-4 space-y-2 text-center text-sm text-stone-600">
          <FormError message={send.isError ? errorMessage(send.error) : null} />
          {wait > 0 ? (
            <p>You can ask for a new code in {wait} seconds.</p>
          ) : (
            <button type="button" onClick={() => sendCode()} disabled={send.isPending} className="underline underline-offset-2 hover:text-stone-900">
              Didn&apos;t get it? Send a new code
            </button>
          )}
        </div>
      ) : null}
      <BackToLogin />
    </Card>
  );
}

function BackToLogin() {
  return (
    <p className="mt-4 text-center text-sm">
      <Link href="/login/" className="text-stone-600 underline underline-offset-2 hover:text-stone-900">
        Back to sign in
      </Link>
    </p>
  );
}

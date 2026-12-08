"use client";

import { FormEvent, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Mail, ShieldCheck, KeyRound } from "lucide-react";
import Image from "next/image";
import { useRouter } from "@/i18n/navigation";

import { prepareSignInLocale } from "@/features/language/locale-preference";
import { getApiErrorMessage } from "@/lib/api/errors";
import { requestOtp, verifyOtp, setupAdminMfa, finishAdminMfa } from "../api";
import { landingPage } from "../roles";
import { useAuthStore } from "../auth-store";
import type { AuthSuccessResponse } from "../types";

type Step = "email" | "email-code" | "setup-password" | "setup-code" | "mfa-code" | "recovery" | "save-codes";
const STEP_KEYS = {
  email: "email", "email-code": "emailCode", "setup-password": "setupPassword", "setup-code": "setupCode",
  "mfa-code": "mfaCode", recovery: "recovery", "save-codes": "saveCodes",
} as const satisfies Record<Step, string>;
/** Unicode first-strong isolate: keeps an email address intact inside right-to-left sentences. */
const isolate = (value: string) => `\u2068${value}\u2069`;

export function OtpLoginForm() {
  const t = useTranslations("authentication.otp");
  const locale = useLocale();
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [challenge, setChallenge] = useState("");
  const [password, setPassword] = useState("");
  const [establishPassword, setEstablishPassword] = useState(false);
  const [reference, setReference] = useState("");
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [authUri, setAuthUri] = useState("");
  const [factorCode, setFactorCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [savedUser, setSavedUser] = useState<AuthSuccessResponse["user"] | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverMessage, setServerMessage] = useState("");
  const [serverError, setServerError] = useState("");

  async function perform(fn: () => Promise<void>) {
    setIsSubmitting(true);
    setServerError("");
    setServerMessage("");
    try {
      await fn();
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  /** Activates the session and opens the landing page, in the account language when it applies. */
  function enterAccount(account: AuthSuccessResponse["user"]) {
    const next = prepareSignInLocale(account, locale);
    setUser(account);
    if (next) router.push(landingPage(account), { locale: next });
    else router.push(landingPage(account));
  }

  function completeLogin(response: AuthSuccessResponse) {
    // Do not activate the authenticated route while recovery codes are visible.
    // GuestOnlyRoute redirects authenticated users away from /auth.
    setChallenge("");
    setPassword("");
    setSecret("");
    setQr("");
    setReference("");
    setAuthUri("");
    setFactorCode("");
    if (response.recovery_codes?.length) {
      setRecoveryCodes(response.recovery_codes);
      setSavedUser(response.user);
      setStep("save-codes");
    } else {
      enterAccount(response.user);
    }
  }

  function handleEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void perform(async () => {
      const response = await requestOtp({ email: email.trim() });
      setServerMessage(response.message);
      setStep("email-code");
    });
  }

  function handleEmailCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(emailCode.trim())) {
      setServerError(t("errors.emailCodeFormat"));
      return;
    }
    void perform(async () => {
      const response = await verifyOtp({ email: email.trim(), code: emailCode.trim() });
      setEmailCode("");
      if ("mfa_required" in response && response.mfa_required) {
        setChallenge(response.challenge);
        setReference(response.approval_reference ?? "");
        setEstablishPassword(Boolean(response.establish_password));
        setStep(response.mfa_enrolled ? "mfa-code" : "setup-password");
        setServerMessage(t("messages.emailVerifiedMfa"));
      } else if ("access" in response) {
        completeLogin(response);
      }
    });
  }

  function handleSetup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void perform(async () => {
      const response = await setupAdminMfa({ challenge, password });
      setPassword("");
      setSecret(response.secret);
      setQr(response.qr_png ?? "");
      setAuthUri(response.otpauth_uri);
      setFactorCode("");
      setStep("setup-code");
      setServerMessage(t("messages.addSecret"));
    });
  }

  function handleFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = factorCode.trim().toUpperCase().replace(/-/g, "");
    const enrollment = step === "setup-code";
    if (!(/^\d{6}$/.test(code) || (!enrollment && /^[0-9A-F]{12}$/.test(code)))) {
      setServerError(t("errors.factorFormat"));
      return;
    }
    void perform(async () => {
      const response = await finishAdminMfa({ challenge, code }, enrollment);
      completeLogin(response);
    });
  }

  function restart() {
    setStep("email");
    setEmailCode("");
    setChallenge("");
    setPassword("");
    setSecret("");
    setQr("");
    setReference("");
    setAuthUri("");
    setFactorCode("");
    setServerError("");
    setServerMessage("");
  }

  const isEmailStep = step === "email";
  const isFactorStep = step === "setup-code" || step === "mfa-code" || step === "recovery";

  return (
    <div className="w-full max-w-md">
      <div className="mb-8">
        <div className="mb-6 flex size-12 items-center justify-center rounded-xl bg-ink text-on-action" aria-hidden="true">
          {isEmailStep ? <Mail size={24} /> : isFactorStep ? <KeyRound size={24} /> : <ShieldCheck size={24} />}
        </div>
        <h1 className="mb-display text-[2.5rem] text-ink">
          {t(`titles.${STEP_KEYS[step]}`)}
        </h1>
        <p className="mt-3 text-[0.9375rem] leading-7 text-muted">
          {step === "email" ? t("descriptions.email")
            : step === "email-code" ? t("descriptions.emailCode", { email: isolate(email) })
              : step === "setup-password" ? t(establishPassword ? "descriptions.setupPasswordNew" : "descriptions.setupPasswordExisting")
                : step === "setup-code" ? t("descriptions.setupCode")
                  : step === "mfa-code" ? t("descriptions.mfaCode")
                    : step === "recovery" ? t("descriptions.recovery")
                      : t("descriptions.saveCodes")}
        </p>
      </div>

      {serverMessage && <p role="status" className="mb-4 rounded-xl border border-success-line bg-success-soft p-3 text-sm text-success">{serverMessage}</p>}
      {serverError && <p role="alert" className="mb-4 rounded-xl border border-danger-line bg-danger-soft p-3 text-sm text-danger">{serverError}</p>}

      {step === "email" && (
        <form onSubmit={handleEmail} className="space-y-4">
          <label className="block text-sm font-medium text-slate-800" htmlFor="login-email">{t("emailLabel")}</label>
          <input id="login-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder={t("emailPlaceholder")} className="mb-control min-h-12" />
          <button disabled={isSubmitting} type="submit" className="w-full mb-btn mb-btn-primary min-h-12 rounded-full">{isSubmitting ? t("sending") : t("sendCode")}</button>
        </form>
      )}

      {step === "email-code" && (
        <form onSubmit={handleEmailCode} className="space-y-4">
          <label htmlFor="email-code" className="block text-sm font-medium text-slate-800">{t("emailCodeLabel")}</label>
          <input id="email-code" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={emailCode} onChange={e => setEmailCode(e.target.value)} className="mb-control min-h-14 text-center font-mono text-xl tracking-[0.5em]" />
          <button disabled={isSubmitting} type="submit" className="w-full mb-btn mb-btn-primary min-h-12 rounded-full">{isSubmitting ? t("checking") : t("verifyEmail")}</button>
        </form>
      )}

      {step === "setup-password" && (
        <form onSubmit={handleSetup} className="space-y-4">
          {reference && <div className="rounded-xl border p-3 text-sm">
            <p>{t("enrollmentInstructions")}</p>
            <code aria-label={t("enrollmentReference")} dir="ltr" className="break-all">{reference}</code>
          </div>}
          <label htmlFor="admin-password" className="block text-sm font-medium text-slate-800">{establishPassword ? t("newPassword") : t("existingPassword")}</label>
          <input id="admin-password" type="password" autoComplete={establishPassword ? "new-password" : "current-password"} required value={password} onChange={e => setPassword(e.target.value)} className="mb-control min-h-12" />
          <button disabled={isSubmitting} type="submit" className="w-full mb-btn mb-btn-primary min-h-12 rounded-full">{isSubmitting ? t("verifying") : t("setUpAuthenticator")}</button>
        </form>
      )}

      {step === "setup-code" && (
        <div className="mb-5 rounded-xl border border-warning-line bg-warning-soft p-4 text-sm">
          {qr && <Image unoptimized width={224} height={224} src={`data:image/png;base64,${qr}`} alt={t("qrAlt")} className="mx-auto max-w-full" />}
          <p className="font-medium">{t("setupKey")}</p>
          <code dir="ltr" className="mt-2 block break-all select-all font-mono text-base">{secret}</code>
          <p className="mt-2 text-xs text-slate-600">{t("setupKeyHint")}</p>
          <details className="mt-2"><summary className="cursor-pointer">{t("showUri")}</summary><code dir="ltr" className="mt-2 block break-all">{authUri}</code></details>
        </div>
      )}

      {isFactorStep && (
        <form onSubmit={handleFactor} className="space-y-4">
          <label htmlFor="factor-code" className="block text-sm font-medium text-slate-800">{step === "recovery" ? t("recoveryCodeLabel") : t("authenticatorCodeLabel")}</label>
          <input id="factor-code" autoComplete="one-time-code" inputMode={step === "recovery" ? "text" : "numeric"} required maxLength={step === "recovery" ? 14 : 6} value={factorCode} onChange={e => setFactorCode(e.target.value)} className="mb-control min-h-14 text-center font-mono text-xl tracking-[0.35em]" />
          <button disabled={isSubmitting} type="submit" className="w-full mb-btn mb-btn-primary min-h-12 rounded-full">{isSubmitting ? t("verifying") : step === "setup-code" ? t("enableAndSignIn") : t("verifyAndSignIn")}</button>
          {step === "mfa-code" && <button type="button" onClick={() => { setFactorCode(""); setStep("recovery"); }} className="w-full text-sm text-slate-600 underline">{t("useRecoveryCode")}</button>}
          {step === "recovery" && <button type="button" onClick={() => { setFactorCode(""); setStep("mfa-code"); }} className="w-full text-sm text-slate-600 underline">{t("useAuthenticator")}</button>}
        </form>
      )}

      {step === "save-codes" && (
        <div className="space-y-4">
          <p className="text-sm font-medium text-danger">{t("codesShownOnce")}</p>
          <div dir="ltr" className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-4 font-mono text-sm">{recoveryCodes.map(code => <code key={code}>{code}</code>)}</div>
          <button type="button" onClick={() => { void navigator.clipboard?.writeText(recoveryCodes.join("\n")); }} className="w-full mb-btn mb-btn-secondary rounded-full">{t("copyCodes")}</button>
          <button type="button" onClick={() => {
            if (!savedUser) return;
            setRecoveryCodes([]);
            setSavedUser(null);
            enterAccount(savedUser);
          }} className="w-full mb-btn mb-btn-primary min-h-12 rounded-full">{t("savedCodes")}</button>
        </div>
      )}

      {step !== "email" && step !== "save-codes" && (
        <button type="button" onClick={restart} className="mt-4 w-full mb-btn mb-btn-secondary rounded-full text-slate-600">{t("startOver")}</button>
      )}
    </div>
  );
}

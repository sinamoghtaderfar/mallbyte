"use client";

import { FormEvent, useState } from "react";
import { Mail, ShieldCheck, KeyRound } from "lucide-react";
import Image from "next/image";
import { useRouter } from "@/i18n/navigation";

import { getApiErrorMessage } from "@/lib/api/errors";
import { requestOtp, verifyOtp, setupAdminMfa, finishAdminMfa } from "../api";
import { landingPage } from "../roles";
import { useAuthStore } from "../auth-store";
import type { AuthSuccessResponse } from "../types";

type Step = "email" | "email-code" | "setup-password" | "setup-code" | "mfa-code" | "recovery" | "save-codes";

export function OtpLoginForm() {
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
      setUser(response.user);
      router.push(landingPage(response.user));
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
      setServerError("Email verification code must be six digits.");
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
        setServerMessage("Email verified. An additional factor is required for privileged accounts.");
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
      setServerMessage("Add the secret to an authenticator app, then confirm the generated code.");
    });
  }

  function handleFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = factorCode.trim().toUpperCase().replace(/-/g, "");
    const enrollment = step === "setup-code";
    if (!(/^\d{6}$/.test(code) || (!enrollment && /^[0-9A-F]{12}$/.test(code)))) {
      setServerError("Enter a six-digit authenticator code or a valid recovery code.");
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
          {step === "email" ? "Sign in to MallByte"
            : step === "email-code" ? "Verify your email"
              : step === "setup-password" ? "Secure your admin account"
                : step === "setup-code" ? "Set up your authenticator"
                  : step === "mfa-code" ? "Authenticator verification"
                    : step === "recovery" ? "Use a recovery code"
                      : "Save your recovery codes"}
        </h1>
        <p className="mt-3 text-[0.9375rem] leading-7 text-muted">
          {step === "email" ? "Receive a one-time code to your email."
            : step === "email-code" ? `Enter the six-digit code sent to ${email}.`
              : step === "setup-password" ? (establishPassword ? "Create a password to protect your privileged account." : "Confirm your existing admin password before enabling MFA.")
                : step === "setup-code" ? "Enter the account secret manually in Google Authenticator, Microsoft Authenticator or another TOTP app."
                  : step === "mfa-code" ? "Enter the six-digit code from your authenticator app."
                    : step === "recovery" ? "Enter one of your unused recovery codes."
                      : "Store these one-time recovery codes securely. They will not be shown again."}
        </p>
      </div>

      {serverMessage && <p role="status" className="mb-4 rounded-xl border border-success-line bg-success-soft p-3 text-sm text-success">{serverMessage}</p>}
      {serverError && <p role="alert" className="mb-4 rounded-xl border border-danger-line bg-danger-soft p-3 text-sm text-danger">{serverError}</p>}

      {step === "email" && (
        <form onSubmit={handleEmail} className="space-y-4">
          <label className="block text-sm font-medium text-slate-800" htmlFor="login-email">Email address</label>
          <input id="login-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className="mb-control min-h-12" />
          <button disabled={isSubmitting} type="submit" className="w-full mb-btn mb-btn-primary min-h-12 rounded-full">{isSubmitting ? "Sending..." : "Send code"}</button>
        </form>
      )}

      {step === "email-code" && (
        <form onSubmit={handleEmailCode} className="space-y-4">
          <label htmlFor="email-code" className="block text-sm font-medium text-slate-800">Email verification code</label>
          <input id="email-code" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={emailCode} onChange={e => setEmailCode(e.target.value)} className="mb-control min-h-14 text-center font-mono text-xl tracking-[0.5em]" />
          <button disabled={isSubmitting} type="submit" className="w-full mb-btn mb-btn-primary min-h-12 rounded-full">{isSubmitting ? "Checking..." : "Verify email"}</button>
        </form>
      )}

      {step === "setup-password" && (
        <form onSubmit={handleSetup} className="space-y-4">
          {reference && <div className="rounded-xl border p-3 text-sm">
            <p>Contact your Super Admin in person or on a known phone number. Ask them to verify your identity and approve this enrollment reference within five minutes.</p>
            <code aria-label="Enrollment reference" className="break-all">{reference}</code>
          </div>}
          <label htmlFor="admin-password" className="block text-sm font-medium text-slate-800">{establishPassword ? "New password" : "Existing admin password"}</label>
          <input id="admin-password" type="password" autoComplete={establishPassword ? "new-password" : "current-password"} required value={password} onChange={e => setPassword(e.target.value)} className="mb-control min-h-12" />
          <button disabled={isSubmitting} type="submit" className="w-full mb-btn mb-btn-primary min-h-12 rounded-full">{isSubmitting ? "Verifying..." : "Set up authenticator"}</button>
        </form>
      )}

      {step === "setup-code" && (
        <div className="mb-5 rounded-xl border border-warning-line bg-warning-soft p-4 text-sm">
          {qr && <Image unoptimized width={224} height={224} src={`data:image/png;base64,${qr}`} alt="Scan with your authenticator app" className="mx-auto max-w-full" />}
          <p className="font-medium">Authenticator setup key</p>
          <code className="mt-2 block break-all select-all font-mono text-base">{secret}</code>
          <p className="mt-2 text-xs text-slate-600">Keep this key private. The setup URI is available for apps that support manual URI entry.</p>
          <details className="mt-2"><summary className="cursor-pointer">Show provisioning URI</summary><code className="mt-2 block break-all">{authUri}</code></details>
        </div>
      )}

      {isFactorStep && (
        <form onSubmit={handleFactor} className="space-y-4">
          <label htmlFor="factor-code" className="block text-sm font-medium text-slate-800">{step === "recovery" ? "Recovery code" : "Authenticator code"}</label>
          <input id="factor-code" autoComplete="one-time-code" inputMode={step === "recovery" ? "text" : "numeric"} required maxLength={step === "recovery" ? 14 : 6} value={factorCode} onChange={e => setFactorCode(e.target.value)} className="mb-control min-h-14 text-center font-mono text-xl tracking-[0.35em]" />
          <button disabled={isSubmitting} type="submit" className="w-full mb-btn mb-btn-primary min-h-12 rounded-full">{isSubmitting ? "Verifying..." : step === "setup-code" ? "Enable MFA and sign in" : "Verify and sign in"}</button>
          {step === "mfa-code" && <button type="button" onClick={() => { setFactorCode(""); setStep("recovery"); }} className="w-full text-sm text-slate-600 underline">Use a recovery code</button>}
          {step === "recovery" && <button type="button" onClick={() => { setFactorCode(""); setStep("mfa-code"); }} className="w-full text-sm text-slate-600 underline">Use authenticator instead</button>}
        </form>
      )}

      {step === "save-codes" && (
        <div className="space-y-4">
          <p className="text-sm font-medium text-danger">These codes are shown only once. Store them in a password manager.</p>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-4 font-mono text-sm">{recoveryCodes.map(code => <code key={code}>{code}</code>)}</div>
          <button type="button" onClick={() => { void navigator.clipboard?.writeText(recoveryCodes.join("\n")); }} className="w-full mb-btn mb-btn-secondary rounded-full">Copy recovery codes</button>
          <button type="button" onClick={() => {
            if (!savedUser) return;
            setRecoveryCodes([]);
            setSavedUser(null);
            setUser(savedUser);
            router.push(landingPage(savedUser));
          }} className="w-full mb-btn mb-btn-primary min-h-12 rounded-full">I saved my recovery codes</button>
        </div>
      )}

      {step !== "email" && step !== "save-codes" && (
        <button type="button" onClick={restart} className="mt-4 w-full mb-btn mb-btn-secondary rounded-full text-slate-600">Start over with another email</button>
      )}
    </div>
  );
}

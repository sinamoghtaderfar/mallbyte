"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { getApiErrorMessage } from "@/lib/api/errors";

import { logout } from "../api";
import { useAuthStore } from "../auth-store";

export function AuthStatusCard() {
  const router = useRouter();

  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    setError("");
    setIsLoggingOut(true);

    try {
      await logout();
    } catch (logoutError) {
      setError(getApiErrorMessage(logoutError));
    } finally {
      setIsLoggingOut(false);
      router.push("/auth");
    }
  }

  if (isLoading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface p-6 shadow-sm">
        <p className="text-sm text-slate-500">Checking your session...</p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-950">
          You are not signed in
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Sign in with your email to continue using MallByte.
        </p>

        <Link
          href="/auth"
          className="mt-5 mb-btn mb-btn-primary"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-surface p-6 shadow-sm">
      <div>
        <p className="text-sm font-medium text-success">Signed in</p>

        <h2 className="mt-2 text-xl font-semibold text-slate-950">
          {user.full_name || "MallByte User"}
        </h2>

        <p className="mt-1 text-sm text-slate-500">{user.email}</p>

        {user.is_seller ? (
          <p className="mt-3 inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            Seller account
          </p>
        ) : null}
      </div>

      {error ? (
        <div className="mt-4 rounded-2xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoggingOut}
        className="mt-6 mb-btn mb-btn-secondary"
      >
        {isLoggingOut ? "Signing out..." : "Sign out"}
      </button>
    </div>
  );
}

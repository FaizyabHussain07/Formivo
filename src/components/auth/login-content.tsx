"use client";

import { useSearchParams } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";

export function LoginContent() {
  const params = useSearchParams();
  const requestedNext = params.get("next") ?? "";
  const next =
    requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/dashboard";
  const errorCode = params.get("error") ?? undefined;

  return <LoginForm next={next} errorCode={errorCode} />;
}

"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";

import { signUpAction, type AuthState } from "@/app/(auth)/actions";
import { GoogleButton } from "@/components/auth/google-button";
import { readAttribution } from "@/lib/analytics/attribution";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const initialState: AuthState = {};

export function SignupForm({
  next = "/dashboard",
  invitation = false,
}: {
  next?: string;
  invitation?: boolean;
}) {
  const [state, formAction, pending] = useActionState(signUpAction, initialState);
  const attributionField = useRef<HTMLInputElement>(null);

  // The traffic source lives in localStorage, so it is written into the hidden field after
  // hydration and carried into the account at sign-up. A direct visit submits an empty value.
  useEffect(() => {
    const touch = readAttribution().firstTouch;
    if (touch && attributionField.current) {
      attributionField.current.value = JSON.stringify(touch);
    }
  }, []);

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <input ref={attributionField} type="hidden" name="attribution" defaultValue="" />
      {state.error ? <Alert tone="error" title={state.error} /> : null}
      {state.notice ? (
        <Alert tone="success" title="Check your email">
          {state.notice}
        </Alert>
      ) : null}

      <GoogleButton next={next} label="Continue with Google" />

      <div className="flex items-center gap-3" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs text-foreground-muted">or sign up with email</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <Field
        label="Your name"
        helperText={
          invitation
            ? "Used to greet you in the shared-form portal."
            : "Used for your workspace name; you can change it later."
        }
        required
      >
        {(control) => (
          <Input
            {...control}
            name="displayName"
            autoComplete="name"
            defaultValue={state.values?.displayName}
            placeholder="Ada Lovelace"
            required
          />
        )}
      </Field>

      <Field label="Work email" required>
        {(control) => (
          <Input
            {...control}
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={state.values?.email}
            placeholder="you@company.com"
            required
          />
        )}
      </Field>

      <Field label="Password" helperText="At least 8 characters." required>
        {(control) => (
          <Input
            {...control}
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        )}
      </Field>

      <Button type="submit" loading={pending} loadingText="Creating account…" className="w-full">
        {invitation ? "Create client account" : "Create free account"}
      </Button>

      <p className="text-xs leading-relaxed text-foreground-muted">
        By creating an account you agree to the{" "}
        <Link href="/terms" className="underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline">
          Privacy Policy
        </Link>
        .
      </p>

      <p className="text-sm text-foreground-secondary">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

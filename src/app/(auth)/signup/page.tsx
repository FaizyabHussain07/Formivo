import type { Metadata } from "next";
import { Suspense } from "react";

import { SignupContent, SignupShell } from "@/components/auth/signup-content";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default function Page() {
  return (
    <Suspense fallback={<SignupShell invitation={false} />}>
      <SignupContent />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";

import { VerifyContent, VerifyShell } from "@/components/auth/verify-content";

export const metadata: Metadata = {
  title: "Verify your email",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={<VerifyShell />}>
      <VerifyContent />
    </Suspense>
  );
}

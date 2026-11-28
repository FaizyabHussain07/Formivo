import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { CodeTabs, type CodeTab } from "@/components/marketing/code-tabs";
import { Reveal } from "@/components/marketing/reveal";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";

const endpoint = `${siteConfig.productionUrl}/api/f/YOUR_FORM_ID`;

const tabs: CodeTab[] = [
  {
    id: "html",
    label: "HTML",
    language: "html",
    code: `<form action="${endpoint}" method="POST">
  <input name="name" required />
  <input name="email" type="email" required />
  <textarea name="message" rows="5"></textarea>

  <!-- optional: your own thank-you page -->
  <input type="hidden" name="_redirect" value="https://your-site.com/thanks" />

  <button type="submit">Send</button>
</form>`,
  },
  {
    id: "react",
    label: "React",
    language: "tsx",
    code: `async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const form = event.currentTarget;

  const response = await fetch("${endpoint}", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(Object.fromEntries(new FormData(form))),
  });

  if (!response.ok) {
    setError("Could not send. Please try again.");
    return;
  }
  form.reset();
  setState("sent");
}`,
  },
  {
    id: "nextjs",
    label: "Next.js",
    language: "tsx",
    code: `// app/contact/actions.ts
"use server";

export async function sendContact(formData: FormData) {
  const response = await fetch("${endpoint}", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(Object.fromEntries(formData)),
  });

  return { ok: response.ok };
}`,
  },
  {
    id: "php",
    label: "PHP",
    language: "php",
    code: `<?php
$payload = json_encode([
  'name'    => $_POST['name'],
  'email'   => $_POST['email'],
  'message' => $_POST['message'],
]);

$ch = curl_init('${endpoint}');
curl_setopt_array($ch, [
  CURLOPT_POST           => true,
  CURLOPT_POSTFIELDS     => $payload,
  CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
  CURLOPT_RETURNTRANSFER => true,
]);

$response = curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);`,
  },
];

const specs = [
  { label: "Method", value: "POST · OPTIONS for CORS preflight" },
  { label: "Content types", value: "JSON, form-encoded, multipart" },
  { label: "Body limit", value: "256 KB per request" },
  { label: "Auth to submit", value: "None · no key in the browser" },
  { label: "Success", value: "201 with a lead id" },
  { label: "Reading data", value: "Requires sign-in or a scoped invite" },
];

export function IntegrationBand() {
  return (
    <section id="connect" className="stage-dark scroll-mt-20 border-b border-white/10">
      <Container className="grid gap-12 py-20 sm:py-24 lg:grid-cols-[0.85fr_1.15fr] lg:items-start lg:gap-16">
        <Reveal className="min-w-0">
          <div className="flex min-w-0 flex-col items-start">
            <span className="eyebrow-light">Simple integration</span>
            <h2 className="mt-5 max-w-md text-3xl leading-[1.1] font-semibold tracking-[-0.028em] text-balance text-white sm:text-4xl lg:text-[2.6rem]">
              One attribute. Your form stays yours.
            </h2>
            <p className="mt-5 max-w-md text-[14.5px] leading-7 text-white/60">
              Create a form, copy its public endpoint, and set it as the action of the form you
              already built. No SDK, no server to deploy, and no secret sitting in client-side
              markup.
            </p>

            <dl className="mt-8 grid w-full max-w-md grid-cols-1 gap-px border-y border-white/10 bg-white/10 sm:grid-cols-2">
              {specs.map((spec) => (
                <div key={spec.label} className="bg-[#071b22] px-4 py-3.5">
                  <dt className="font-mono text-[9px] tracking-[0.14em] text-white/35 uppercase">
                    {spec.label}
                  </dt>
                  <dd className="mt-1 text-[11.5px] leading-5 text-white/75">{spec.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link
                href="/docs/quickstart"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-mint hover:underline"
              >
                Read the quickstart
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/guides"
                className="inline-flex items-center gap-1.5 text-[13px] text-white/55 transition-colors hover:text-white"
              >
                All integration guides
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Reveal>

        <Reveal delay={100} className="min-w-0">
          <div className="flex min-w-0 flex-col gap-3">
            <CodeTabs tabs={tabs} />

            <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0a1a17]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2">
                <span className="font-mono text-[10.5px] text-slate-400">
                  POST /api/f/YOUR_FORM_ID
                </span>
                <span className="font-mono text-[10px] text-brand-mint">201 Created</span>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-slate-200">
                <code>{`{
  "success": true,
  "leadId": "8f21c4a7-…",
  "message": "Submission received."
}`}</code>
              </pre>
            </div>

            <p className="text-[11px] leading-5 text-white/40">
              A plain HTML form gets a built-in confirmation page instead of JSON. Add{" "}
              <code className="font-mono text-white/60">_redirect</code> to send the visitor to your
              own page.
            </p>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

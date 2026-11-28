"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setFailed(false);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-[#071b22]">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
        <span className="font-mono text-[10px] tracking-[0.14em] text-white/40 uppercase">
          Terminal
        </span>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/75 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-mint"
        >
          {copied ? (
            <Check className="size-3" aria-hidden="true" />
          ) : (
            <Copy className="size-3" aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="flex items-center gap-3 px-4 py-5 font-mono text-[13px] sm:text-sm">
        <span aria-hidden="true" className="text-brand-mint">
          $
        </span>
        <code className="text-white/90">{command}</code>
      </div>
      <p
        aria-live="polite"
        className="border-t border-white/10 px-4 py-2 text-[11px] text-white/40"
      >
        {failed
          ? "Clipboard is blocked in this browser. Select the command and copy it manually."
          : copied
            ? "Command copied. Paste it into your agent's terminal."
            : "The command installs the Formivo skill. Nothing runs until you press Enter."}
      </p>
    </div>
  );
}

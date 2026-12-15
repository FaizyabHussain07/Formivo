"use client";

import { cn } from "@/lib/utils/cn";

type AvatarProps = {
  name: string;
  email: string;
  size?: number;
  className?: string;
};

function initials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const first = trimmed.charAt(0);
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2 && parts[1]) {
    const second = parts[1].charAt(0);
    if (second) return `${first}${second}`.toUpperCase();
  }
  return first ? first.toUpperCase() : "?";
}

function colorFromEmail(email: string): string {
  let hash = 0;
  for (let i = 0; i < email.length; i += 1) {
    hash = (hash * 31 + (email.charCodeAt(i) ?? 0)) & 0xffff;
  }
  const hue = hash % 360;
  return `hsl(${hue}, 35%, 55%)`;
}

export function Avatar({ name, email, size = 32, className }: AvatarProps) {
  const initialsValue = initials(name) ?? "?";
  const bg = colorFromEmail(email) ?? "hsl(0, 0%, 50%)";

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold text-white shadow-sm",
        className,
      )}
      style={{
        width: size,
        height: size,
        minWidth: size,
        backgroundColor: bg,
      }}
      aria-label={name}
    >
      <span style={{ fontSize: Math.max(10, Math.round(size * 0.38)) }}>{initialsValue}</span>
    </div>
  );
}

#!/usr/bin/env node
/**
 * Generate the static product social card for Formivo.
 *
 * Used for the homepage and brand-level shares, so the main social card is a single
 * static asset instead of a runtime image route. Other pages still use the dynamic
 * `/og` route with page-specific titles.
 */

import { createCanvas, loadImage } from "canvas";
import type { CanvasRenderingContext2D } from "canvas";

import { writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const WIDTH = 1200;
const HEIGHT = 630;

const FONT_TITLE = "Arial Black, Arial, sans-serif";
const FONT_BODY = "Arial, Helvetica, sans-serif";

const LOGO_PATH = join(__dirname, "..", "public", "formivo-logo.png");
const OUTPUT_PATH = join(__dirname, "..", "public", "og-product.jpg");

function background(c: CanvasRenderingContext2D) {
  const gradient = c.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, "#0b1220");
  gradient.addColorStop(1, "#0a0f18");
  c.fillStyle = gradient;
  c.fillRect(0, 0, WIDTH, HEIGHT);
}

function panels(c: CanvasRenderingContext2D) {
  c.save();
  c.globalAlpha = 0.06;
  c.strokeStyle = "#2dd4bf";
  c.lineWidth = 1;

  c.beginPath();
  c.moveTo(72, 180);
  c.lineTo(WIDTH - 72, 180);
  c.stroke();

  c.beginPath();
  c.moveTo(WIDTH - 330, 180);
  c.lineTo(WIDTH - 330, HEIGHT - 180);
  c.stroke();

  c.beginPath();
  c.moveTo(72, HEIGHT - 180);
  c.lineTo(WIDTH - 72, HEIGHT - 180);
  c.stroke();
  c.restore();
}

function dashboard(c: CanvasRenderingContext2D) {
  const x = WIDTH - 330;
  const y = 180;
  const w = 278;
  const h = HEIGHT - 360;

  c.save();
  c.fillStyle = "#0f172a";
  c.strokeStyle = "#1e293b";
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(x, y, w, h, 14);
  c.fill();
  c.stroke();
  c.restore();

  const text = (string: string, size: number, color: string, top: number, left: number) => {
    c.save();
    c.fillStyle = color;
    c.font = `${size}px ${FONT_BODY}`;
    c.fillText(string, left, top);
    c.restore();
  };

  const topPadding = 22;
  text("formivo", 22, "#2dd4bf", y + topPadding, x + 22);
  text("DASHBOARD", 11, "#64748b", y + topPadding + 30, x + 22);

  const cardColor = "#1e293b";
  const accent = "#2dd4bf";
  const textSoft = "#94a3b8";
  const textStrong = "#e2e8f0";

  const cards = [
    { label: "ACTIVE FORMS", value: "1", sub: "of 1 used" },
    { label: "SUBMISSIONS", value: "1,284", sub: "this month" },
    { label: "CLIENT VIEWS", value: "3", sub: "active" },
  ];

  let cardY = y + 80;
  const cardW = Math.floor((w - 48) / 3) - 8;
  for (let i = 0; i < cards.length; i++) {
    const cx = x + 24 + i * (cardW + 8);
    c.save();
    c.fillStyle = cardColor;
    c.beginPath();
    c.roundRect(cx, cardY, cardW, 86, 10);
    c.fill();
    c.restore();

    text(cards[i].label, 10, textSoft, cardY + 20, cx + 10);
    c.save();
    c.fillStyle = textStrong;
    c.font = `700 ${28}px ${FONT_BODY}`;
    c.fillText(cards[i].value, cx + 10, cardY + 52);
    c.restore();
    text(cards[i].sub, 10, textSoft, cardY + 72, cx + 10);
  }

  const laterY = cardY + 110;
  text("RECENT LEADS", 11, textSoft, laterY, x + 22);
  const rowCount = 4;
  for (let i = 0; i < rowCount; i++) {
    const rowY = laterY + 24 + i * 26;
    c.save();
    c.fillStyle = i % 2 === 0 ? "transparent" : "#0b1220";
    c.fillRect(x + 22, rowY - 4, w - 44, 22);
    c.restore();
    text(`Lead ${i + 1}`, 11, textStrong, rowY, x + 30);
    text(["New", "New", "Read", "Contacted"][i], 11, accent, rowY, x + w - 90);
  }
}

async function drawLogo(c: CanvasRenderingContext2D) {
  const logoSize = 52;
  const logoTop = 160;
  const logoLeft = 72;

  try {
    const logo = await loadImage(LOGO_PATH);
    c.save();
    c.fillStyle = "#0f172a";
    c.beginPath();
    c.roundRect(logoLeft, logoTop, logoSize, logoSize, 12);
    c.fill();
    c.restore();

    c.save();
    c.drawImage(logo, logoLeft, logoTop, logoSize, logoSize);
    c.restore();
    return;
  } catch {
    // Keep the card buildable even when the logo file is unavailable.
  }

  // Fallback abstract connected mark.
  const cx = logoLeft + logoSize / 2;
  const cy = logoTop + logoSize / 2;

  c.save();
  c.fillStyle = "#0f172a";
  c.beginPath();
  c.roundRect(logoLeft, logoTop, logoSize, logoSize, 12);
  c.fill();
  c.restore();

  c.save();
  c.strokeStyle = "#0f172a";
  c.lineWidth = 4;
  c.strokeRect(logoLeft, logoTop, logoSize, logoSize);
  c.restore();

  c.save();
  c.strokeStyle = "#2dd4bf";
  c.lineWidth = 6;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(cx - 18, cy - 18);
  c.lineTo(cx + 18, cy + 18);
  c.stroke();
  c.restore();

  c.save();
  c.fillStyle = "#2dd4bf";
  c.beginPath();
  c.arc(cx - 18, cy - 18, 6, 0, Math.PI * 2);
  c.fill();
  c.restore();

  c.save();
  c.fillStyle = "#0b1220";
  c.beginPath();
  c.arc(cx, cy, 6, 0, Math.PI * 2);
  c.fill();
  c.restore();

  c.save();
  c.fillStyle = "#2dd4bf";
  c.beginPath();
  c.arc(cx + 18, cy + 18, 6, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

async function copyBlock(c: CanvasRenderingContext2D) {
  await drawLogo(c);

  c.save();
  c.fillStyle = "#ffffff";
  c.font = `700 44px ${FONT_TITLE}`;
  c.textBaseline = "alphabetic";
  c.fillText("FORMIVO", 72, 136);
  c.restore();

  c.save();
  c.fillStyle = "#94a3b8";
  c.font = `600 13px ${FONT_BODY}`;
  c.fillText("FORM BACKEND & SUBMISSION MANAGEMENT", 72, 238);
  c.restore();

  c.save();
  c.fillStyle = "#ffffff";
  c.font = `700 68px ${FONT_TITLE}`;
  c.fillText("Forms to ", 72, 380);
  c.fillStyle = "#2dd4bf";
  c.fillText("Leads.", 72 + c.measureText("Forms to ").width, 380);

  c.fillStyle = "#ffffff";
  c.font = `700 68px ${FONT_TITLE}`;
  c.fillText("Leads to ", 72, 456);
  c.fillStyle = "#2dd4bf";
  c.fillText("Clients.", 72 + c.measureText("Leads to ").width, 456);
  c.restore();

  c.save();
  c.fillStyle = "#cbd5e1";
  c.font = `400 20px ${FONT_BODY}`;
  c.fillText("A simple form backend for developers & agencies.", 72, 510);
  c.restore();

  const pillLeft = 72;
  const pillTop = 544;
  const pillText = "formivo.faizyab.me";
  const pillPaddingX = 18;
  const pillPaddingY = 10;
  const pillW = c.measureText(pillText).width + pillPaddingX * 2;
  const pillH = 36;

  c.save();
  c.fillStyle = "#111827";
  c.strokeStyle = "#2dd4bf";
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(pillLeft, pillTop, pillW, pillH, 18);
  c.fill();
  c.stroke();
  c.restore();

  c.save();
  c.fillStyle = "#2dd4bf";
  c.beginPath();
  c.arc(pillLeft + pillPaddingX - 4, pillTop + pillH / 2, 3, 0, Math.PI * 2);
  c.fill();
  c.restore();

  c.save();
  c.fillStyle = "#ffffff";
  c.font = `500 15px ${FONT_BODY}`;
  c.fillText(pillText, pillLeft + pillPaddingX, pillTop + pillH / 2 + 5);
  c.restore();
}

function productBadge(c: CanvasRenderingContext2D) {
  const text = "PRODUCTION-GRADE BACKEND";
  const paddingX = 18;
  const paddingY = 10;
  c.save();
  c.font = `600 14px ${FONT_BODY}`;
  c.fillStyle = "#94a3b8";
  const textW = c.measureText(text).width;
  const padTop = 140;
  const padLeft = 72;
  const w = textW + paddingX * 2;
  const h = 34;

  c.fillStyle = "#111827";
  c.strokeStyle = "#334155";
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(padLeft, padTop, w, h, 17);
  c.fill();
  c.stroke();
  c.restore();

  c.save();
  c.fillStyle = "#2dd4bf";
  c.font = `600 14px ${FONT_BODY}`;
  c.fillText(text, padLeft + paddingX, padTop + h / 2 + 5);
  c.restore();
}

const canvas = createCanvas(WIDTH, HEIGHT);
const ctx = canvas.getContext("2d");

ctx.save();
ctx.textBaseline = "alphabetic";
background(ctx);
panels(ctx);
productBadge(ctx);
await copyBlock(ctx);
dashboard(ctx);
ctx.restore();

writeFileSync(OUTPUT_PATH, canvas.toBuffer("image/jpeg", { quality: 0.92 }));
console.error(`Wrote ${OUTPUT_PATH}`);


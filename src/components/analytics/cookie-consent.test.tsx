import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { readConsentChoice, setConsent } from "@/lib/analytics/client";

import { CookieConsent, CookieSettingsButton } from "./cookie-consent";

vi.mock("@/lib/analytics/client", () => ({
  readConsentChoice: vi.fn(() => null),
  setConsent: vi.fn(),
}));

const readChoice = vi.mocked(readConsentChoice);
const applyConsent = vi.mocked(setConsent);

beforeEach(() => {
  readChoice.mockReset();
  applyConsent.mockReset();
});

describe("CookieConsent", () => {
  it("asks for a choice when none was stored", () => {
    readChoice.mockReturnValue(null);
    render(<CookieConsent />);
    expect(screen.getByRole("dialog", { name: "Cookies and analytics" })).toBeInTheDocument();
  });

  it("stays hidden when a choice already exists", () => {
    readChoice.mockReturnValue("granted");
    render(<CookieConsent />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("records acceptance and closes", async () => {
    readChoice.mockReturnValue(null);
    render(<CookieConsent />);
    await userEvent.click(screen.getByRole("button", { name: "Accept analytics" }));
    expect(applyConsent).toHaveBeenCalledWith(true);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("records the essential-only choice", async () => {
    readChoice.mockReturnValue(null);
    render(<CookieConsent />);
    await userEvent.click(screen.getByRole("button", { name: "Essential only" }));
    expect(applyConsent).toHaveBeenCalledWith(false);
  });

  it("reopens from the footer settings link", async () => {
    readChoice.mockReturnValue("denied");
    render(
      <>
        <CookieSettingsButton />
        <CookieConsent />
      </>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cookie settings" }));
    expect(screen.getByRole("dialog", { name: "Cookies and analytics" })).toBeInTheDocument();
  });
});

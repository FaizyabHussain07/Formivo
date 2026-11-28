import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { ConnectKit } from "./connect-kit";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));

beforeAll(() => {
  Object.assign(navigator, {
    clipboard: { writeText: vi.fn(async () => undefined) },
  });
});

const endpoint = "https://app.formivo.test/api/forms/form-1/submissions";

describe("ConnectKit", () => {
  it("shows the real endpoint and starts in prompt mode", () => {
    render(<ConnectKit endpoint={endpoint} formName="Contact" />);

    expect(screen.getByText(endpoint)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy a prompt" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Formivo skill" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByText(/Prompt for Claude Code/)).toBeInTheDocument();
    expect(screen.getByText(/React · Claude Code/)).toBeInTheDocument();
  });

  it("builds the prompt for the selected stack and agent", async () => {
    render(<ConnectKit endpoint={endpoint} formName="Contact" />);

    await userEvent.click(screen.getByRole("button", { name: "Cursor" }));
    await userEvent.click(screen.getByRole("button", { name: /Next.js/ }));

    expect(screen.getByText(/Prompt for Cursor/)).toBeInTheDocument();
    const promptText = Array.from(document.querySelectorAll("pre"))
      .map((node) => node.textContent ?? "")
      .join("\n");
    expect(promptText).toContain(endpoint);
  });

  it("switches to skills mode with the verified install command and agents", async () => {
    render(<ConnectKit endpoint={endpoint} formName="Contact" />);

    await userEvent.click(screen.getByRole("button", { name: "Formivo skill" }));

    expect(screen.getByRole("button", { name: "Formivo skill" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByText(/npx skills add FormivoDev\/skills/, { selector: "code" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Verified with these agents")).toBeInTheDocument();
    expect(screen.getByText("Claude Code")).toBeInTheDocument();
    expect(screen.getByText("Codex / ChatGPT")).toBeInTheDocument();
    expect(screen.getByText("Gemini CLI")).toBeInTheDocument();
    expect(screen.getByText("Cursor")).toBeInTheDocument();
    expect(screen.queryByText(/Prompt for Claude Code/)).not.toBeInTheDocument();
  });

  it("returns to prompt mode from skills mode", async () => {
    render(<ConnectKit endpoint={endpoint} formName="Contact" />);

    await userEvent.click(screen.getByRole("button", { name: "Formivo skill" }));
    await userEvent.click(screen.getByRole("button", { name: "Copy a prompt" }));

    expect(screen.getByText(/Prompt for Claude Code/)).toBeInTheDocument();
    expect(screen.queryByText("Verified with these agents")).not.toBeInTheDocument();
  });

  it("switches manual snippets between HTML, fetch and cURL", async () => {
    render(<ConnectKit endpoint={endpoint} formName="Contact" />);

    const codeText = () => document.querySelector("pre code")?.textContent ?? "";

    expect(codeText()).toContain("<form action=");
    expect(codeText()).toContain(endpoint);

    await userEvent.click(screen.getByRole("button", { name: "JavaScript fetch" }));
    expect(codeText()).toContain("await fetch(");
    expect(codeText()).toContain(endpoint);

    await userEvent.click(screen.getByRole("button", { name: "cURL" }));
    expect(codeText()).toContain("curl -X POST");
    expect(codeText()).toContain(endpoint);
  });
});

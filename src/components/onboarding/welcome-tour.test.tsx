import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { completeWelcomeTourAction } from "@/app/(developer)/dashboard/actions";

import { WelcomeTour } from "./welcome-tour";

vi.mock("@/app/(developer)/dashboard/actions", () => ({
  completeWelcomeTourAction: vi.fn(async () => undefined),
}));

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});

describe("WelcomeTour", () => {
  it("does not render when the workspace already finished the tour", () => {
    render(<WelcomeTour start={false} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens on the welcome step with progress and a disabled back button", () => {
    render(<WelcomeTour start />);
    const dialog = screen.getByRole("dialog", { name: "Welcome to Formivo" });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 9")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
  });

  it("moves forward and backward through the tour", async () => {
    render(<WelcomeTour start />);
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("dialog", { name: "Your workspace" })).toBeInTheDocument();
    expect(screen.getByText("Step 2 of 9")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("dialog", { name: "Welcome to Formivo" })).toBeInTheDocument();
  });

  it("supports arrow keys and closes with Escape", async () => {
    render(<WelcomeTour start />);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByRole("dialog", { name: "Your workspace" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(completeWelcomeTourAction).toHaveBeenCalled();
  });

  it("finishes from the last step and persists completion", async () => {
    vi.mocked(completeWelcomeTourAction).mockClear();
    render(<WelcomeTour start />);
    for (let step = 0; step < 8; step += 1) {
      await userEvent.click(screen.getByRole("button", { name: "Next" }));
    }
    expect(screen.getByRole("dialog", { name: "You're ready" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Start using Formivo" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(completeWelcomeTourAction).toHaveBeenCalled();
  });

  it("can be dismissed with the skip controls", async () => {
    vi.mocked(completeWelcomeTourAction).mockClear();
    render(<WelcomeTour start />);
    await userEvent.click(screen.getByRole("button", { name: "Skip the welcome tour" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(completeWelcomeTourAction).toHaveBeenCalledOnce();
  });
});

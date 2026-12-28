import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PortalAiDrawer } from "../components/admin/PortalAiDrawer";

describe("Phase 5D — Built-in Smart AI Copilot Drawer (PortalAiDrawer)", () => {
  it("renders quick prompts, invokes askPortalAssistant, and executes navigation action", async () => {
    const askMock = vi.fn().mockResolvedValue({
      success: true,
      data: {
        ok: true,
        provider: "portal-smart-engine",
        model: "built-in-v4",
        mode: "merchandising",
        answer: "Jeddah branch has 50% store compliance.",
        actions: [
          {
            type: "navigate",
            labelAr: "فتح إدارة الميرشندايزنج",
            labelEn: "Open Merchandising Hub",
            targetTab: "merchandising",
          },
        ],
        generatedAt: "2026-12-28T00:00:00Z",
      },
    });
    const navMock = vi.fn();
    const closeMock = vi.fn();

    render(
      <PortalAiDrawer
        isOpen={true}
        onClose={closeMock}
        lang="en"
        onAskAssistant={askMock}
        onNavigate={navMock}
      />,
    );

    fireEvent.click(screen.getByText("Merchandising Compliance Audit"));

    await waitFor(() => {
      expect(askMock).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText(/Jeddah branch has 50% store compliance/i),
      ).toBeTruthy();
    });

    fireEvent.click(screen.getByText("Open Merchandising Hub"));
    expect(navMock).toHaveBeenCalledWith("merchandising");
    expect(closeMock).toHaveBeenCalledTimes(1);
  });
});

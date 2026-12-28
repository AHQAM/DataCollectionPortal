import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { StarterPacksWizardModal } from "../components/admin/org/StarterPacksWizardModal";

describe("Phase 6A — 1-Click Department Starter Packs Wizard", () => {
  it("selects packs, invokes deployDepartmentStarterPack, and displays created summary", async () => {
    const deployMock = vi.fn().mockResolvedValue({
      success: true,
      created: {
        departments: 2,
        roles: 4,
        procedures: 4,
        biAlerts: 2,
        announcements: 2,
      },
      skipped: {
        departments: 0,
        roles: 0,
        procedures: 0,
        biAlerts: 0,
        announcements: 0,
      },
    });

    render(
      <StarterPacksWizardModal
        isOpen={true}
        onClose={vi.fn()}
        lang="en"
        existingDepartmentCodes={["HR"]}
        onDeployPacks={deployMock}
      />,
    );

    expect(screen.getByText("Already Installed")).toBeTruthy();

    fireEvent.click(screen.getByText(/Deploy Selected Packs/i));

    await waitFor(() => {
      expect(deployMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Deployed successfully!/i)).toBeTruthy();
      expect(screen.getByText(/4 procedures/i)).toBeTruthy();
    });
  });
});

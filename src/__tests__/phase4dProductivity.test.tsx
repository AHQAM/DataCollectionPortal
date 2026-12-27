import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CommandPalette } from "../components/admin/CommandPalette";

describe("Phase 4D UI: Global CommandPalette (Ctrl+K)", () => {
  it("filters across modules, procedures, workflows, announcements, and navigates on click", () => {
    const onNavigate = vi.fn();
    const onClose = vi.fn();

    render(
      <CommandPalette
        isOpen
        onClose={onClose}
        lang="en"
        navItems={[
          { id: "dashboard", label: "Dashboard" },
          { id: "bi_hub", label: "BI Hub" },
        ]}
        procedures={[
          {
            procedureId: "HR_LEAVE",
            code: "HR_LEAVE",
            category: "HR",
            titleAr: "طلب إجازة",
            titleEn: "Annual Leave Request",
            status: "Published",
            schemaVersion: 1,
            fields: [],
            approvalSteps: [],
          },
        ]}
        workflowInstances={[]}
        announcements={[
          {
            announcementId: "ANN-1",
            titleAr: "سياسة العمل",
            titleEn: "Remote Work Policy",
            bodyAr: "نص",
            bodyEn: "Body",
            category: "HR",
            priority: "IMPORTANT",
            status: "Published",
            isPinned: false,
            requireAcknowledgement: true,
            ackCount: 0,
            createdBy: "admin",
            createdAt: "2026-12-26T00:00:00.000Z",
          },
        ]}
        savedReports={[]}
        onNavigate={onNavigate}
      />,
    );

    const search = screen.getByRole("textbox", {
      name: /Quick command search/i,
    });
    fireEvent.change(search, { target: { value: "Remote Work" } });

    const match = screen.getByText(/Remote Work Policy/i);
    expect(match).toBeInTheDocument();
    fireEvent.click(match);

    expect(onNavigate).toHaveBeenCalledWith("announcements");
    expect(onClose).toHaveBeenCalled();
  });
});

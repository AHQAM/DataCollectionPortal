import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PortalActionCenter } from "../components/admin/dashboard/PortalActionCenter";
import {
  PORTAL_NAV_ITEMS,
  PORTAL_NAV_SECTIONS,
} from "../components/admin/layout/portalNavConfig";

describe("Enterprise GUI Architecture: Grouped Nav & PortalActionCenter", () => {
  it("groups all portal modules cleanly across 4 logical sections", () => {
    expect(PORTAL_NAV_SECTIONS.map((s) => s.id)).toEqual([
      "workspace",
      "operations",
      "organization",
      "governance",
    ]);
    const sectionIds = new Set(PORTAL_NAV_SECTIONS.map((s) => s.id));
    PORTAL_NAV_ITEMS.forEach((item) => {
      expect(sectionIds.has(item.section)).toBe(true);
    });
  });

  it("renders PortalActionCenter with urgent notices and pending approvals and navigates on click", () => {
    const onNavigate = vi.fn();

    render(
      <PortalActionCenter
        lang="en"
        publishedProceduresCount={8}
        publishedAnnouncementsCount={3}
        activeBiAlertsCount={2}
        pendingApprovals={[
          {
            instanceId: "WF-1",
            referenceNo: "HR-2026-0001",
            procedureId: "HR_LEAVE",
            procedureCode: "HR_LEAVE",
            procedureTitleAr: "إجازة",
            procedureTitleEn: "Annual Leave",
            procedureVersion: 1,
            requesterId: "emp1",
            requesterNameAr: "سالم",
            requesterNameEn: "Salem",
            status: "PendingApproval",
            formData: {},
            fieldsSnapshot: [],
            approvalStepsSnapshot: [],
            currentStepIndex: 0,
            currentApproverIds: ["mgr1"],
            participantIds: ["emp1", "mgr1"],
            approvalHistory: [],
            createdAt: "2026-12-27T08:00:00.000Z",
            submittedAt: "2026-12-27T08:00:00.000Z",
          },
        ]}
        urgentAnnouncements={[
          {
            announcementId: "ANN-1",
            titleAr: "سياسة العرض",
            titleEn: "Q1 Planogram Policy",
            bodyAr: "نص",
            bodyEn: "Follow planogram",
            category: "MERCHANDISING",
            priority: "URGENT",
            status: "Published",
            isPinned: true,
            requireAcknowledgement: true,
            ackCount: 1,
            createdBy: "admin",
            createdAt: "2026-12-27T07:00:00.000Z",
          },
        ]}
        onNavigate={onNavigate}
      />,
    );

    expect(screen.getByText(/Q1 Planogram Policy/i)).toBeInTheDocument();
    expect(screen.getByText(/Annual Leave/i)).toBeInTheDocument();
    expect(screen.getByText(/HR-2026-0001/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Q1 Planogram Policy/i));
    expect(onNavigate).toHaveBeenCalledWith("announcements");

    fireEvent.click(screen.getByText(/Annual Leave/i));
    expect(onNavigate).toHaveBeenCalledWith("workflows");
  });
});

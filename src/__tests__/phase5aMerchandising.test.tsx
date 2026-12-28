import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AdminMerchandising } from "../components/admin/AdminMerchandising";

vi.mock("../context/AppContext", () => ({
  useApp: () => ({
    lang: "en" as const,
    currentUser: {
      userId: "admin1",
      role: "ADMIN",
      branchId: "BR1",
    },
    roles: [],
    users: [
      {
        userId: "rep1",
        username: "rep1",
        userNameAr: "مندوب 1",
        userNameEn: "Rep One",
        role: "REP",
        branchId: "BR1",
      },
    ],
    branches: [
      {
        branchId: "BR1",
        branchNameAr: "الرياض",
        branchNameEn: "Riyadh",
        isActive: true,
      },
    ],
    requests: [],
    fields: [],
    records: [
      {
        recordId: "REC-1",
        requestId: "REQ-1",
        assignmentId: "ASN-1",
        branchId: "BR1",
        branchName: "Riyadh",
        regionNo: "101",
        assignedRegionNo: "101",
        assignedUserId: "rep1",
        userNo: "101",
        userName: "Rep One",
        targetId: "ST-1",
        targetName: "Panda Market",
        rawData: {},
        recordStatus: "Completed",
        completionPercent: 100,
        createdAt: "2026-12-27T08:00:00.000Z",
        updatedAt: "2026-12-27T09:00:00.000Z",
      },
    ],
    recordResponses: {
      "REC-1": {
        gps: "24.7136, 46.6753",
        shelf_photo: "https://storage.googleapis.com/demo/shelf.jpg",
      },
    },
    workflowInstances: [
      {
        instanceId: "WF-OOS-1",
        referenceNo: "MERCH-2026-01",
        procedureId: "MERCH_OOS_ALERT",
        procedureCode: "MERCH_OOS_ALERT",
        procedureTitleAr: "بلاغ نفاد مخزون",
        procedureTitleEn: "Merchandising OOS Alert",
        procedureVersion: 1,
        branchId: "BR1",
        requesterId: "rep1",
        requesterNameAr: "مندوب 1",
        requesterNameEn: "Rep One",
        status: "PendingApproval",
        formData: {},
        fieldsSnapshot: [],
        approvalStepsSnapshot: [],
        currentStepIndex: 0,
        currentApproverIds: ["admin1"],
        participantIds: ["rep1", "admin1"],
        approvalHistory: [],
        createdAt: "2026-12-27T09:00:00.000Z",
        submittedAt: "2026-12-27T09:00:00.000Z",
      },
    ],
    announcements: [
      {
        announcementId: "ANN-M1",
        titleAr: "خطة عرض الرفوف",
        titleEn: "Q1 Shelf Planogram",
        bodyAr: "تطبيق فوري",
        bodyEn: "Apply across hypermarkets",
        category: "MERCHANDISING",
        priority: "IMPORTANT",
        status: "Published",
        isPinned: true,
        requireAcknowledgement: true,
        ackCount: 4,
        createdBy: "admin1",
        createdAt: "2026-12-27T07:00:00.000Z",
      },
    ],
  }),
}));

describe("Phase 5A: Dedicated Merchandising Hub", () => {
  it("renders KPIs, switches across Scorecard, OOS Alerts, and Planograms tabs", () => {
    const onNavigate = vi.fn();
    render(<AdminMerchandising onNavigate={onNavigate} />);

    expect(screen.getByText(/Merchandising Hub/i)).toBeInTheDocument();
    expect(screen.getByText(/Merchandiser Leaderboard/i)).toBeInTheDocument();

    // Switch to Store Scorecard
    fireEvent.click(screen.getByRole("button", { name: /Store Scorecard/i }));
    expect(screen.getByText(/Panda Market/i)).toBeInTheDocument();

    // Switch to OOS & Price Alerts
    fireEvent.click(
      screen.getByRole("button", { name: /OOS & Price Alerts/i }),
    );
    expect(screen.getByText(/MERCH-2026-01/i)).toBeInTheDocument();

    // Switch to Planograms
    fireEvent.click(screen.getByRole("button", { name: /Planograms/i }));
    expect(screen.getByText(/Q1 Shelf Planogram/i)).toBeInTheDocument();
  });
});

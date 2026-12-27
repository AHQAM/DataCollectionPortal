import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BiStoreScorecardTab } from "../components/admin/bi/BiStoreScorecardTab";
import { BiAlertsTab } from "../components/admin/bi/BiAlertsTab";
import type { Branch, RecordItem } from "../types";

const sampleBranches: Branch[] = [
  {
    branchId: "BR1",
    branchNameAr: "فرع الرياض",
    branchNameEn: "Riyadh Branch",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

const sampleRecords: RecordItem[] = [
  {
    recordId: "REC-1",
    requestId: "REQ-1",
    assignmentId: "ASN-1",
    branchId: "BR1",
    branchName: "Riyadh Branch",
    regionNo: "101",
    assignedRegionNo: "101",
    assignedUserId: "rep1",
    userNo: "101",
    userName: "Rep One",
    targetId: "ST-100",
    targetName: "Palm Hypermarket",
    rawData: {},
    recordStatus: "Completed",
    completionPercent: 100,
    createdAt: "2026-12-20T08:00:00.000Z",
    updatedAt: "2026-12-20T09:00:00.000Z",
  },
];

describe("Phase 4C UI: Store Scorecard & Proactive BI Alerts", () => {
  it("computes outlet compliance, GPS proof, and photo proof and handles drill-down click", () => {
    const onSelectStore = vi.fn();
    render(
      <BiStoreScorecardTab
        lang="en"
        records={sampleRecords}
        recordResponses={{
          "REC-1": {
            gps: "24.7136, 46.6753",
            shelf_photo: "https://storage.googleapis.com/demo/shelf.jpg",
          },
        }}
        branches={sampleBranches}
        canExport
        onSelectStore={onSelectStore}
      />,
    );

    expect(screen.getByText(/Palm Hypermarket/i)).toBeInTheDocument();
    expect(screen.getAllByText("100%").length).toBeGreaterThanOrEqual(3);
    fireEvent.click(screen.getByText(/Palm Hypermarket/i));
    expect(onSelectStore).toHaveBeenCalledWith("ST-100", "Palm Hypermarket");
  });

  it("renders BI alerts tab and triggers manual sweep", () => {
    const onRunSweepNow = vi.fn(async () => ({
      success: true,
      evaluated: 1,
      triggered: 1,
      skippedCooldown: 0,
    }));

    render(
      <BiAlertsTab
        lang="en"
        rules={[
          {
            ruleId: "BIALERT-1",
            nameAr: "تنبيه SLA",
            nameEn: "SLA Alert",
            metricType: "SLA_COMPLIANCE_BELOW",
            threshold: 85,
            cooldownHours: 12,
            recipientUserIds: ["admin"],
            notifyDepartmentHead: true,
            isActive: true,
            createdBy: "admin",
          },
        ]}
        departments={[]}
        branches={sampleBranches}
        requests={[]}
        onSaveRule={vi.fn(async () => ({ success: true }))}
        onDeleteRule={vi.fn(async () => ({ success: true }))}
        onRunSweepNow={onRunSweepNow}
      />,
    );

    expect(screen.getByText(/SLA Alert/i)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Run Alert Check Now/i }),
    );
    expect(onRunSweepNow).toHaveBeenCalledTimes(1);
  });
});

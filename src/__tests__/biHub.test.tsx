import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AdminBiHub } from "../components/admin/AdminBiHub";
import * as AppContext from "../context/AppContext";
import {
  computeDynamicPivot,
  extractPhotoAuditItems,
  sanitizeSpreadsheetCell,
} from "../utils/biEngine";
import {
  Branch,
  Department,
  ProcedureDefinition,
  RecordItem,
  RequestField,
  RequestItem,
  SavedBiReport,
  User,
  WorkflowInstance,
} from "../types";

const nowIso = new Date().toISOString();

const mockBranches: Branch[] = [
  {
    branchId: "B1",
    branchNameAr: "فرع الرياض",
    branchNameEn: "Riyadh Branch",
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];

const mockDepartments: Department[] = [
  {
    departmentId: "MERCH",
    code: "MERCH",
    nameAr: "الميرشندايزر",
    nameEn: "Merchandising",
    isActive: true,
  },
];

const mockUsers: User[] = [
  {
    userId: "u-admin",
    username: "admin@co.com",
    regionNo: "admin@co.com",
    allowedRegionNos: ["101"],
    userNo: "ADM-1",
    userNameAr: "مدير النظام",
    userNameEn: "System Admin",
    branchId: "B1",
    branchNameAr: "فرع الرياض",
    branchNameEn: "Riyadh Branch",
    departmentId: "MERCH",
    role: "ADMIN",
    mustChangePassword: false,
    isActive: true,
    failedLoginCount: 0,
    sessionVersion: 1,
    deviceBindingStatus: "UNBOUND",
    maxAllowedDevices: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];

const mockRequests: RequestItem[] = [
  {
    requestId: "REQ-1",
    requestCode: "MERCH-Q4",
    titleAr: "مسح الرفوف",
    titleEn: "Shelf Audit",
    descriptionAr: "",
    descriptionEn: "",
    requestType: "per_record",
    status: "Published",
    priority: "Normal",
    targetBranches: ["B1"],
    targetRegions: ["101"],
    createdBy: "u-admin",
    createdAt: nowIso,
    updatedAt: nowIso,
  } as unknown as RequestItem,
];

const mockFields: RequestField[] = [
  {
    fieldId: "f-facings",
    requestId: "REQ-1",
    fieldKey: "facings",
    fieldLabelAr: "عدد الواجهات",
    fieldLabelEn: "Shelf Facings",
    fieldType: "integer",
    isRequired: true,
    sortOrder: 0,
  } as unknown as RequestField,
  {
    fieldId: "f-photo",
    requestId: "REQ-1",
    fieldKey: "shelf_photo",
    fieldLabelAr: "صورة الرف",
    fieldLabelEn: "Shelf Photo",
    fieldType: "photo",
    isRequired: false,
    sortOrder: 1,
  } as unknown as RequestField,
];

const mockRecords: RecordItem[] = [
  {
    recordId: "REC-1",
    requestId: "REQ-1",
    assignmentId: "A-1",
    assignedUserId: "u-admin",
    assignedRegionNo: "101",
    targetId: "ST-1",
    targetName: "Hypermarket Central",
    branchId: "B1",
    branchName: "Riyadh Branch",
    regionNo: "101",
    userNo: "ADM-1",
    userName: "System Admin",
    rawData: {},
    recordStatus: "Completed",
    completionPercent: 100,
    submittedAt: nowIso,
    completedAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];

const mockResponses: Record<string, Record<string, unknown>> = {
  "REC-1": {
    facings: 12,
    shelf_photo: "https://storage.googleapis.com/demo/shelf1.jpg",
  },
};

const mockProcedures: ProcedureDefinition[] = [];
const mockWorkflows: WorkflowInstance[] = [];
const mockSavedReports: SavedBiReport[] = [
  {
    reportId: "BIR-1",
    titleAr: "تقرير واجهات الفروع",
    titleEn: "Branch Facings Summary",
    dataSource: "FIELD_CAMPAIGNS",
    chartType: "PIVOT",
    sourceId: "REQ-1",
    groupBy: "branch",
    metricFieldKey: "facings",
    metricAggregation: "sum",
    dateRangeDays: 30,
    visibility: "COMPANY",
    createdBy: "u-admin",
  },
];

describe("Phase 1C BI Engine & AdminBiHub", () => {
  const saveBiReport = vi
    .fn()
    .mockResolvedValue({ success: true, reportId: "BIR-NEW" });
  const deleteBiReport = vi.fn().mockResolvedValue({ success: true });
  const rebuildAnalyticsSnapshot = vi
    .fn()
    .mockResolvedValue({ success: true, generatedAt: nowIso });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AppContext, "useApp").mockReturnValue({
      lang: "en",
      currentUser: mockUsers[0],
      roles: [],
      users: mockUsers,
      branches: mockBranches,
      departments: mockDepartments,
      requests: mockRequests,
      fields: mockFields,
      records: mockRecords,
      recordResponses: mockResponses,
      procedures: mockProcedures,
      workflowInstances: mockWorkflows,
      savedReports: mockSavedReports,
      analyticsSnapshot: null,
      saveBiReport,
      deleteBiReport,
      rebuildAnalyticsSnapshot,
      exportBiDataset: vi.fn().mockResolvedValue({
        success: true,
        fileName: "workflow_instances_2026-12-27.ndjson",
        mimeType: "application/x-ndjson",
        rowCount: 0,
        content: "",
        bigQuerySchema: [],
      }),
      sendExecutiveBiDigestNow: vi.fn().mockResolvedValue({
        success: true,
        recipientCount: 2,
        fieldCompletionPercent: 100,
        slaCompliancePercent: 100,
      }),
    } as unknown as ReturnType<typeof AppContext.useApp>);
  });

  it("sanitizes formula-injection characters and computes numeric pivot & photo gallery items", () => {
    expect(sanitizeSpreadsheetCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(sanitizeSpreadsheetCell("+1234")).toBe("'+1234");
    expect(sanitizeSpreadsheetCell(42)).toBe(42);

    const pivot = computeDynamicPivot({
      dataSource: "FIELD_CAMPAIGNS",
      sourceId: "REQ-1",
      groupBy: "branch",
      metricFieldKey: "facings",
      aggregation: "sum",
      records: mockRecords,
      recordResponses: mockResponses,
      workflows: mockWorkflows,
      branches: mockBranches,
      departments: mockDepartments,
      users: mockUsers,
      lang: "en",
    });
    expect(pivot).toHaveLength(1);
    expect(pivot[0].metricValue).toBe(12);

    const photos = extractPhotoAuditItems({
      records: mockRecords,
      recordResponses: mockResponses,
      requests: mockRequests,
      fields: mockFields,
      lang: "en",
    });
    expect(photos).toHaveLength(1);
    expect(photos[0].targetName).toBe("Hypermarket Central");
  });

  it("renders Executive Overview, navigates Pivot / Photo Audit / Saved Reports, and saves a BI report", async () => {
    const user = userEvent.setup();
    render(<AdminBiHub />);

    expect(
      screen.getByText("Merchandising, Sales & Operations BI Hub"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("100%").length).toBeGreaterThanOrEqual(1);

    // Refresh snapshot button
    await user.click(screen.getByRole("button", { name: /Refresh Snapshot/i }));
    expect(rebuildAnalyticsSnapshot).toHaveBeenCalledTimes(1);

    // Switch to Photo Audit Gallery
    await user.click(
      screen.getByRole("button", { name: /Photo Audit Gallery/i }),
    );
    expect(screen.getByText("Hypermarket Central")).toBeInTheDocument();

    // Switch to Saved Reports and load a saved report into Pivot
    await user.click(screen.getByRole("button", { name: /Saved Reports/i }));
    expect(screen.getByText("Branch Facings Summary")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Open View/i }));

    // Now in Dynamic Field Pivot — open Save Report modal and submit
    await user.click(screen.getByRole("button", { name: /Save Report View/i }));
    await user.type(
      screen.getByLabelText(/Report Title \(AR\)/i),
      "تقرير المبيعات الشهري",
    );
    await user.click(screen.getByRole("button", { name: /^Save Report$/i }));

    expect(saveBiReport).toHaveBeenCalledWith(
      expect.objectContaining({
        titleAr: "تقرير المبيعات الشهري",
        dataSource: "FIELD_CAMPAIGNS",
      }),
    );
  });
});

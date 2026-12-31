import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AdminWorkflows } from "../components/admin/AdminWorkflows";
import * as AppContext from "../context/AppContext";
import {
  CustomRole,
  Department,
  ProcedureDefinition,
  User,
  WorkflowInstance,
} from "../types";

const mockDepartments: Department[] = [
  {
    departmentId: "HR",
    code: "HR",
    nameAr: "الموارد البشرية",
    nameEn: "Human Resources",
    isActive: true,
  },
];

const mockRoles: CustomRole[] = [];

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
    departmentId: "HR",
    role: "ADMIN",
    mustChangePassword: false,
    isActive: true,
    failedLoginCount: 0,
    sessionVersion: 1,
    deviceBindingStatus: "UNBOUND",
    maxAllowedDevices: 1,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  },
];

const mockProcedures: ProcedureDefinition[] = [
  {
    procedureId: "HR_LEAVE",
    code: "HR_LEAVE",
    departmentId: "HR",
    category: "HR",
    titleAr: "طلب إجازة سنوية",
    titleEn: "Annual Leave Request",
    descriptionAr: "تقديم طلب إجازة",
    descriptionEn: "Submit annual leave",
    status: "Published",
    schemaVersion: 1,
    fields: [
      {
        fieldKey: "days",
        labelAr: "عدد الأيام",
        labelEn: "Number of Days",
        fieldType: "integer",
        isRequired: true,
        sortOrder: 0,
      },
    ],
    approvalSteps: [
      {
        stepOrder: 1,
        nameAr: "اعتماد المدير",
        nameEn: "Manager Approval",
        approverType: "DIRECT_MANAGER",
        slaHours: 24,
        allowReturnForEdit: true,
        requireCommentOnReject: true,
      },
    ],
  },
];

const mockInstances: WorkflowInstance[] = [
  {
    instanceId: "WF-1001",
    referenceNo: "HR_LEAVE-2026-1001",
    procedureId: "HR_LEAVE",
    procedureCode: "HR_LEAVE",
    procedureTitleAr: "طلب إجازة سنوية",
    procedureTitleEn: "Annual Leave Request",
    procedureVersion: 1,
    departmentId: "HR",
    requesterId: "u-emp",
    requesterNameAr: "أحمد",
    requesterNameEn: "Ahmad",
    status: "PendingApproval",
    formData: { days: 4 },
    fieldsSnapshot: mockProcedures[0].fields,
    approvalStepsSnapshot: mockProcedures[0].approvalSteps,
    currentStepIndex: 0,
    currentApproverIds: ["u-admin"],
    participantIds: ["u-emp", "u-admin"],
    slaDueAt: new Date(Date.now() + 12 * 3600 * 1000).toISOString(),
    approvalHistory: [
      {
        stepIndex: -1,
        stepNameAr: "تقديم الطلب",
        stepNameEn: "Submission",
        actorId: "u-emp",
        actorNameAr: "أحمد",
        actorNameEn: "Ahmad",
        action: "SUBMITTED",
        timestamp: "2026-12-20T09:00:00Z",
      },
    ],
    createdAt: "2026-12-20T09:00:00Z",
    submittedAt: "2026-12-20T09:00:00Z",
  },
];

describe("AdminWorkflows Component", () => {
  const saveProcedure = vi
    .fn()
    .mockResolvedValue({ success: true, procedureId: "SALES_DISC" });
  const submitWorkflowInstance = vi.fn().mockResolvedValue({
    success: true,
    instanceId: "WF-2002",
    referenceNo: "HR_LEAVE-2026-2002",
    status: "PendingApproval",
  });
  const actOnWorkflowInstance = vi
    .fn()
    .mockResolvedValue({ success: true, status: "Approved" });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AppContext, "useApp").mockReturnValue({
      lang: "en",
      currentUser: mockUsers[0],
      departments: mockDepartments,
      roles: mockRoles,
      users: mockUsers,
      procedures: mockProcedures,
      workflowInstances: mockInstances,
      saveProcedure,
      publishProcedure: vi.fn().mockResolvedValue({ success: true }),
      archiveProcedure: vi.fn().mockResolvedValue({ success: true }),
      deleteProcedure: vi.fn().mockResolvedValue({ success: true }),
      submitWorkflowInstance,
      actOnWorkflowInstance,
      resubmitWorkflowInstance: vi.fn().mockResolvedValue({ success: true }),
      cancelWorkflowInstance: vi.fn().mockResolvedValue({ success: true }),
      runWorkflowSlaCheckNow: vi.fn().mockResolvedValue({
        success: true,
        checked: 1,
        overdue: 0,
        reminded: 0,
        escalated: 0,
      }),
    } as unknown as ReturnType<typeof AppContext.useApp>);
  });

  it("renders Procedure Catalog and allows submitting a published procedure", async () => {
    const user = userEvent.setup();
    render(<AdminWorkflows />);

    expect(screen.getByText("Procedures & Approvals Hub")).toBeInTheDocument();
    expect(screen.getByText("Annual Leave Request")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Start Request/i }));
    const daysInput = screen.getByLabelText(/Number of Days/i);
    await user.type(daysInput, "3");
    await user.click(screen.getByRole("button", { name: /Submit Request/i }));

    expect(submitWorkflowInstance).toHaveBeenCalledWith(
      expect.objectContaining({
        procedureId: "HR_LEAVE",
        formData: expect.objectContaining({ days: "3" }),
      }),
    );
  });

  it("switches to Approvals Inbox, opens details modal, and approves a pending request", async () => {
    const user = userEvent.setup();
    render(<AdminWorkflows />);

    await user.click(screen.getByRole("button", { name: /Approvals Inbox/i }));
    expect(screen.getByText("HR_LEAVE-2026-1001")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Review & Act/i }));
    expect(screen.getByText("Submitted Form Data")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Approve$/i }));
    expect(actOnWorkflowInstance).toHaveBeenCalledWith(
      expect.objectContaining({
        instanceId: "WF-1001",
        action: "APPROVE",
      }),
    );
  });

  it("opens the Procedure Builder modal for admins", async () => {
    const user = userEvent.setup();
    render(<AdminWorkflows />);

    await user.click(screen.getByRole("button", { name: /New Procedure/i }));
    expect(
      screen.getByText(/Create Configurable Procedure/i),
    ).toBeInTheDocument();
  });

  it("opens Starter Templates library and creates a draft from a template", async () => {
    const user = userEvent.setup();
    render(<AdminWorkflows />);

    await user.click(
      screen.getByRole("button", { name: /Starter Templates/i }),
    );
    expect(
      screen.getByText(/Company Starter Procedure Templates/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Employee Leave Request")).toBeInTheDocument();

    const quickDraftButtons = screen.getAllByRole("button", {
      name: /Quick Draft/i,
    });
    await user.click(quickDraftButtons[0]);

    expect(saveProcedure).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "HR_LEAVE",
        category: "HR",
      }),
    );
  });

  it("filters and displays the 4 official company forms in Starter Templates", async () => {
    const user = userEvent.setup();
    render(<AdminWorkflows />);

    await user.click(
      screen.getByRole("button", { name: /Starter Templates/i }),
    );
    await user.click(screen.getByRole("button", { name: /Company Official/i }));

    expect(
      screen.getByText("Credit Limit Increase Request"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Exceptional Commercial Offer (FSF#31-13)"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Nafith Promissory Note (Company to Individual)"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Customer Data Extraction & Onboarding (FSF#31-07)"),
    ).toBeInTheDocument();
    expect(screen.getByText("FSF#31-13,rev.0")).toBeInTheDocument();
    expect(screen.getByText("FSF#31-07,rev.0")).toBeInTheDocument();

    const quickDraftButtons = screen.getAllByRole("button", {
      name: /Quick Draft/i,
    });
    expect(quickDraftButtons).toHaveLength(4);
    await user.click(quickDraftButtons[0]);

    expect(saveProcedure).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "SALES_CREDIT_LIMIT",
        category: "Sales",
      }),
    );
  });
});

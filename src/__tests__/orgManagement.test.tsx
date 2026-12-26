import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AdminOrganization } from "../components/admin/AdminOrganization";
import * as AppContext from "../context/AppContext";
import { CustomRole, Department, User } from "../types";

const mockDepartments: Department[] = [
  {
    departmentId: "COMM",
    code: "COMM",
    nameAr: "الإدارة التجارية",
    nameEn: "Commercial",
    parentDepartmentId: null,
    headUserId: "u-mgr",
    isActive: true,
  },
  {
    departmentId: "MERCH",
    code: "MERCH",
    nameAr: "الميرشندايزر",
    nameEn: "Merchandising",
    parentDepartmentId: "COMM",
    headUserId: null,
    isActive: true,
  },
];

const mockRoles: CustomRole[] = [
  {
    roleId: "BI_ANALYST",
    code: "BI_ANALYST",
    nameAr: "محلل تقارير",
    nameEn: "BI Analyst",
    scope: "ALL",
    permissions: {
      canSubmitProcedures: true,
      canApproveRequests: false,
      canManageProcedures: false,
      canManageDepartments: false,
      canManageRoles: false,
      canManageUsers: false,
      canManageFieldCampaigns: false,
      canViewBi: true,
      canExportReports: true,
      canViewAllDepartments: true,
      canViewAllBranches: true,
    },
    isActive: true,
  },
];

const mockUsers: User[] = [
  {
    userId: "u-mgr",
    username: "mgr@co.com",
    regionNo: "mgr@co.com",
    allowedRegionNos: ["101"],
    userNo: "MGR-1",
    userNameAr: "مدير تجاري",
    userNameEn: "Commercial Manager",
    branchId: "B1",
    departmentId: "COMM",
    managerId: null,
    jobTitleAr: "مدير الإدارة التجارية",
    jobTitleEn: "Commercial Director",
    customRoleIds: ["BI_ANALYST"],
    role: "SUPERVISOR",
    mustChangePassword: false,
    isActive: true,
    failedLoginCount: 0,
    sessionVersion: 1,
    deviceBindingStatus: "UNBOUND",
    maxAllowedDevices: 1,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  },
  {
    userId: "u-rep",
    username: "101",
    regionNo: "101",
    allowedRegionNos: ["101"],
    userNo: "REP-101",
    userNameAr: "مندوب ميداني",
    userNameEn: "Field Merchandiser",
    branchId: "B1",
    departmentId: "MERCH",
    managerId: "u-mgr",
    jobTitleAr: "منسق مبيعات",
    jobTitleEn: "Merchandiser",
    customRoleIds: [],
    role: "REP",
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

describe("AdminOrganization Component", () => {
  const createDepartment = vi
    .fn()
    .mockResolvedValue({ success: true, departmentId: "HR" });
  const createRole = vi
    .fn()
    .mockResolvedValue({ success: true, roleId: "HR_MGR" });
  const updateUserOrgAssignment = vi.fn().mockResolvedValue({ success: true });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AppContext, "useApp").mockReturnValue({
      lang: "en",
      users: mockUsers,
      departments: mockDepartments,
      roles: mockRoles,
      createDepartment,
      updateDepartment: vi.fn().mockResolvedValue({ success: true }),
      deleteDepartment: vi.fn().mockResolvedValue({ success: true }),
      createRole,
      updateRole: vi.fn().mockResolvedValue({ success: true }),
      deleteRole: vi.fn().mockResolvedValue({ success: true }),
      updateUserOrgAssignment,
    } as unknown as ReturnType<typeof AppContext.useApp>);
  });

  it("renders department tree, custom roles tab, and reporting hierarchy tab", async () => {
    const user = userEvent.setup();
    render(<AdminOrganization />);

    expect(screen.getByText("Commercial")).toBeInTheDocument();
    expect(screen.getByText("Merchandising")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Custom Roles/i }));
    expect(screen.getByText("BI Analyst")).toBeInTheDocument();
    expect(screen.getByText("View BI Dashboards")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Reporting Hierarchy/i }),
    );
    expect(screen.getByText("Commercial Manager")).toBeInTheDocument();
    expect(screen.getByText("Field Merchandiser")).toBeInTheDocument();
    expect(screen.getByText(/1 direct reports/i)).toBeInTheDocument();
  });

  it("opens Department modal and submits a new configurable department", async () => {
    const user = userEvent.setup();
    render(<AdminOrganization />);

    await user.click(screen.getByRole("button", { name: /Add Department/i }));
    await user.type(screen.getByPlaceholderText(/HR, SALES, MERCH/i), "HR");
    await user.type(
      screen.getByPlaceholderText(/e\.g\. الموارد البشرية/i),
      "الموارد البشرية",
    );
    await user.type(
      screen.getByPlaceholderText(/e\.g\. Human Resources/i),
      "Human Resources",
    );

    await user.click(screen.getByRole("button", { name: /Save Department/i }));

    expect(createDepartment).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "HR",
        nameAr: "الموارد البشرية",
        nameEn: "Human Resources",
      }),
    );
  });
});

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { StepConditionEditor } from "../components/admin/workflows/StepConditionEditor";
import { DelegationModal } from "../components/admin/workflows/DelegationModal";
import type { ProcedureField, User } from "../types";

const sampleFields: ProcedureField[] = [
  {
    fieldKey: "amount",
    labelAr: "المبلغ",
    labelEn: "Amount",
    fieldType: "currency",
    isRequired: true,
    sortOrder: 0,
  },
];

const sampleUsers: User[] = [
  {
    userId: "u_mgr",
    username: "mgr",
    userNo: "1001",
    userNameAr: "المدير الأول",
    userNameEn: "Manager One",
    role: "SUPERVISOR",
    branchId: "BR1",
    regionNo: "101",
    allowedRegionNos: ["101"],
    isActive: true,
    mustChangePassword: false,
    failedLoginCount: 0,
    sessionVersion: 1,
    deviceBindingStatus: "UNBOUND",
    maxAllowedDevices: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    userId: "u_del",
    username: "del",
    userNo: "1002",
    userNameAr: "البديل الثاني",
    userNameEn: "Delegate Two",
    role: "SUPERVISOR",
    branchId: "BR1",
    regionNo: "101",
    allowedRegionNos: ["101"],
    isActive: true,
    mustChangePassword: false,
    failedLoginCount: 0,
    sessionVersion: 1,
    deviceBindingStatus: "UNBOUND",
    maxAllowedDevices: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

describe("Phase 4A UI: StepConditionEditor & DelegationModal", () => {
  it("adds and removes conditional routing rules", () => {
    const onChange = vi.fn();
    render(
      <StepConditionEditor
        lang="en"
        stepIdx={0}
        fields={sampleFields}
        condition={null}
        onChange={onChange}
      />,
    );

    expect(screen.getByText(/Always runs/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Add Condition/i }));

    expect(onChange).toHaveBeenCalledWith({
      combinator: "ALL",
      rules: [{ fieldKey: "amount", operator: "gt", value: "" }],
    });
  });

  it("renders active delegations and allows revoking", () => {
    const onSave = vi.fn(async () => ({ success: true }));
    const onRevoke = vi.fn(async () => ({ success: true }));
    const futureIso = new Date(Date.now() + 86400_000).toISOString();

    render(
      <DelegationModal
        isOpen
        onClose={vi.fn()}
        lang="en"
        currentUser={sampleUsers[0]}
        users={sampleUsers}
        procedures={[]}
        delegations={[
          {
            delegationId: "DEL-1",
            delegatorUserId: "u_mgr",
            delegatorNameEn: "Manager One",
            delegateUserId: "u_del",
            delegateNameEn: "Delegate Two",
            startsAt: new Date(Date.now() - 3600_000).toISOString(),
            endsAt: futureIso,
            procedureIds: [],
            reason: "Annual leave",
            isActive: true,
          },
        ]}
        onSaveDelegation={onSave}
        onRevokeDelegation={onRevoke}
      />,
    );

    expect(screen.getByText(/Active Delegations \(1\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Revoke/i }));
    expect(onRevoke).toHaveBeenCalledWith("DEL-1");
  });
});

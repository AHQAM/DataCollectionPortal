import { CallableContextCompat, HttpsError } from "./gen2";
import { USER_ROLES } from "../roles";

export function assertAdminOrSupervisor(context: CallableContextCompat): void {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "User must be authenticated.");
  }
  const role = context.auth.token.role;
  if (role !== USER_ROLES.ADMIN && role !== USER_ROLES.SUPERVISOR) {
    throw new HttpsError(
      "permission-denied",
      "Only admins or supervisors can perform this action.",
    );
  }
}

export function assertSupervisorBranchScope(
  context: CallableContextCompat,
  branchId?: string | null,
): void {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "User must be authenticated.");
  }
  if (context.auth.token.role === USER_ROLES.ADMIN) {
    return;
  }
  if (context.auth.token.role === USER_ROLES.SUPERVISOR) {
    const callerBranchId = context.auth.token.branchId;
    if (!callerBranchId || (branchId && branchId !== callerBranchId)) {
      throw new HttpsError(
        "permission-denied",
        "Resource is outside your branch scope.",
      );
    }
  }
}

export function assertRequestBranchScope(
  context: CallableContextCompat,
  requestData: Record<string, unknown> | undefined,
): void {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "User must be authenticated.");
  }
  if (context.auth.token.role === USER_ROLES.ADMIN) {
    return;
  }
  if (context.auth.token.role === USER_ROLES.SUPERVISOR) {
    const callerBranchId = context.auth.token.branchId as string | undefined;
    if (!callerBranchId) {
      throw new HttpsError(
        "permission-denied",
        "Supervisor branch scope is missing.",
      );
    }
    const reqBranchId = requestData?.branchId as string | undefined;
    const targetBranches = Array.isArray(requestData?.targetBranches)
      ? (requestData.targetBranches as string[])
      : [];
    const inScope =
      reqBranchId === callerBranchId || targetBranches.includes(callerBranchId);
    if (!inScope) {
      throw new HttpsError(
        "permission-denied",
        "Request is outside your branch scope.",
      );
    }
  }
}

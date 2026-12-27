import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase";
import {
  ApprovalStepDefinition,
  ProcedureField,
  ProcedureVisibility,
  WorkflowAttachment,
  WorkflowComment,
  WorkflowStatus,
} from "../types";

export const workflowApi = {
  saveProcedure: async (payload: {
    procedureId?: string;
    code: string;
    departmentId?: string | null;
    category?: string;
    titleAr: string;
    titleEn?: string;
    descriptionAr?: string;
    descriptionEn?: string;
    fields: ProcedureField[];
    approvalSteps: ApprovalStepDefinition[];
    visibility?: ProcedureVisibility;
  }) => {
    const fn = httpsCallable(functions, "saveProcedure");
    const res = await fn(payload);
    return res.data as {
      success: boolean;
      procedureId: string;
      schemaVersion: number;
    };
  },

  publishProcedure: async (procedureId: string) => {
    const fn = httpsCallable(functions, "publishProcedure");
    const res = await fn({ procedureId });
    return res.data as { success: boolean };
  },

  archiveProcedure: async (procedureId: string) => {
    const fn = httpsCallable(functions, "archiveProcedure");
    const res = await fn({ procedureId });
    return res.data as { success: boolean };
  },

  deleteProcedure: async (procedureId: string) => {
    const fn = httpsCallable(functions, "deleteProcedure");
    const res = await fn({ procedureId });
    return res.data as { success: boolean };
  },

  submitWorkflowInstance: async (payload: {
    procedureId: string;
    formData: Record<string, unknown>;
    comment?: string;
    attachments?: WorkflowAttachment[];
  }) => {
    const fn = httpsCallable(functions, "submitWorkflowInstance");
    const res = await fn(payload);
    return res.data as {
      success: boolean;
      instanceId: string;
      referenceNo: string;
      status: WorkflowStatus;
    };
  },

  actOnWorkflowInstance: async (payload: {
    instanceId: string;
    action: "APPROVE" | "REJECT" | "RETURN" | "REASSIGN";
    comment?: string;
    targetApproverId?: string;
    signatureDataUrl?: string | null;
  }) => {
    const fn = httpsCallable(functions, "actOnWorkflowInstance");
    const res = await fn(payload);
    return res.data as { success: boolean; status: WorkflowStatus };
  },

  resubmitWorkflowInstance: async (payload: {
    instanceId: string;
    formData: Record<string, unknown>;
    comment?: string;
    attachments?: WorkflowAttachment[];
  }) => {
    const fn = httpsCallable(functions, "resubmitWorkflowInstance");
    const res = await fn(payload);
    return res.data as { success: boolean; status: WorkflowStatus };
  },

  cancelWorkflowInstance: async (instanceId: string, reason?: string) => {
    const fn = httpsCallable(functions, "cancelWorkflowInstance");
    const res = await fn({ instanceId, reason });
    return res.data as { success: boolean; status: WorkflowStatus };
  },

  runWorkflowSlaCheckNow: async () => {
    const fn = httpsCallable(functions, "runWorkflowSlaCheckNow");
    const res = await fn({});
    return res.data as {
      success: boolean;
      checked: number;
      overdue: number;
      reminded: number;
      escalated: number;
    };
  },

  saveApprovalDelegation: async (payload: {
    delegationId?: string;
    delegatorUserId?: string;
    delegateUserId: string;
    startsAt: string;
    endsAt: string;
    procedureIds?: string[];
    reason?: string;
    isActive?: boolean;
  }) => {
    const fn = httpsCallable(functions, "saveApprovalDelegation");
    const res = await fn(payload);
    return res.data as { success: boolean; delegationId: string };
  },

  revokeApprovalDelegation: async (delegationId: string) => {
    const fn = httpsCallable(functions, "revokeApprovalDelegation");
    const res = await fn({ delegationId });
    return res.data as { success: boolean };
  },

  addWorkflowComment: async (instanceId: string, text: string) => {
    const fn = httpsCallable(functions, "addWorkflowComment");
    const res = await fn({ instanceId, text });
    return res.data as { success: boolean; comment: WorkflowComment };
  },

  bulkApproveWorkflowInstances: async (
    instanceIds: string[],
    comment?: string,
  ) => {
    const fn = httpsCallable(functions, "bulkApproveWorkflowInstances");
    const res = await fn({ instanceIds, comment });
    return res.data as {
      success: boolean;
      approvedIds: string[];
      failed: Array<{ instanceId: string; reason: string }>;
    };
  },
};

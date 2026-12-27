import { workflowApi } from "../services";
import {
  ApprovalStepDefinition,
  ProcedureField,
  ProcedureVisibility,
  WorkflowAttachment,
  WorkflowStatus,
} from "../types";
import { logAudit } from "../utils/audit";

function extractError(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const e = err as { message?: string; details?: { message?: string } };
    if (e.details?.message) return e.details.message;
    if (e.message) return e.message;
  }
  return fallback;
}

export const useWorkflowOps = () => {
  return {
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
    }): Promise<{
      success: boolean;
      procedureId?: string;
      message?: string;
    }> => {
      try {
        const res = await workflowApi.saveProcedure(payload);
        logAudit(
          payload.procedureId ? "PROCEDURE_UPDATED" : "PROCEDURE_CREATED",
          "PROCEDURE",
          res.procedureId,
          { code: payload.code, version: res.schemaVersion },
        );
        return { success: true, procedureId: res.procedureId };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to save procedure."),
        };
      }
    },

    publishProcedure: async (
      procedureId: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await workflowApi.publishProcedure(procedureId);
        logAudit("PROCEDURE_PUBLISHED", "PROCEDURE", procedureId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to publish procedure."),
        };
      }
    },

    archiveProcedure: async (
      procedureId: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await workflowApi.archiveProcedure(procedureId);
        logAudit("PROCEDURE_ARCHIVED", "PROCEDURE", procedureId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to archive procedure."),
        };
      }
    },

    deleteProcedure: async (
      procedureId: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await workflowApi.deleteProcedure(procedureId);
        logAudit("PROCEDURE_DELETED", "PROCEDURE", procedureId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to delete procedure."),
        };
      }
    },

    submitWorkflowInstance: async (payload: {
      procedureId: string;
      formData: Record<string, unknown>;
      comment?: string;
      attachments?: WorkflowAttachment[];
    }): Promise<{
      success: boolean;
      instanceId?: string;
      referenceNo?: string;
      status?: WorkflowStatus;
      message?: string;
    }> => {
      try {
        const res = await workflowApi.submitWorkflowInstance(payload);
        logAudit("WORKFLOW_SUBMITTED", "WORKFLOW", res.instanceId, {
          procedureId: payload.procedureId,
          referenceNo: res.referenceNo,
        });
        return {
          success: true,
          instanceId: res.instanceId,
          referenceNo: res.referenceNo,
          status: res.status,
        };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to submit request."),
        };
      }
    },

    actOnWorkflowInstance: async (payload: {
      instanceId: string;
      action: "APPROVE" | "REJECT" | "RETURN" | "REASSIGN";
      comment?: string;
      targetApproverId?: string;
      signatureDataUrl?: string | null;
    }): Promise<{
      success: boolean;
      status?: WorkflowStatus;
      message?: string;
    }> => {
      try {
        const res = await workflowApi.actOnWorkflowInstance(payload);
        logAudit(`WORKFLOW_${payload.action}`, "WORKFLOW", payload.instanceId, {
          status: res.status,
        });
        return { success: true, status: res.status };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to process approval action."),
        };
      }
    },

    resubmitWorkflowInstance: async (payload: {
      instanceId: string;
      formData: Record<string, unknown>;
      comment?: string;
      attachments?: WorkflowAttachment[];
    }): Promise<{ success: boolean; message?: string }> => {
      try {
        await workflowApi.resubmitWorkflowInstance(payload);
        logAudit("WORKFLOW_RESUBMITTED", "WORKFLOW", payload.instanceId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to resubmit request."),
        };
      }
    },

    cancelWorkflowInstance: async (
      instanceId: string,
      reason?: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await workflowApi.cancelWorkflowInstance(instanceId, reason);
        logAudit("WORKFLOW_CANCELLED", "WORKFLOW", instanceId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to cancel request."),
        };
      }
    },

    runWorkflowSlaCheckNow: async (): Promise<{
      success: boolean;
      checked?: number;
      overdue?: number;
      reminded?: number;
      escalated?: number;
      message?: string;
    }> => {
      try {
        const res = await workflowApi.runWorkflowSlaCheckNow();
        logAudit("WORKFLOW_SLA_MANUAL_SWEEP", "WORKFLOW", "SLA_SWEEP", {
          checked: res.checked,
          overdue: res.overdue,
          reminded: res.reminded,
          escalated: res.escalated,
        });
        return {
          success: true,
          checked: res.checked,
          overdue: res.overdue,
          reminded: res.reminded,
          escalated: res.escalated,
        };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to run SLA check."),
        };
      }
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
    }): Promise<{
      success: boolean;
      delegationId?: string;
      message?: string;
    }> => {
      try {
        const res = await workflowApi.saveApprovalDelegation(payload);
        logAudit("DELEGATION_SAVED", "WORKFLOW", res.delegationId, {
          delegateUserId: payload.delegateUserId,
          startsAt: payload.startsAt,
          endsAt: payload.endsAt,
        });
        return { success: true, delegationId: res.delegationId };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to save delegation."),
        };
      }
    },

    revokeApprovalDelegation: async (
      delegationId: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await workflowApi.revokeApprovalDelegation(delegationId);
        logAudit("DELEGATION_REVOKED", "WORKFLOW", delegationId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to revoke delegation."),
        };
      }
    },

    addWorkflowComment: async (
      instanceId: string,
      text: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await workflowApi.addWorkflowComment(instanceId, text);
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to post comment."),
        };
      }
    },

    bulkApproveWorkflowInstances: async (
      instanceIds: string[],
      comment?: string,
    ): Promise<{
      success: boolean;
      approvedCount?: number;
      failedCount?: number;
      message?: string;
    }> => {
      try {
        const res = await workflowApi.bulkApproveWorkflowInstances(
          instanceIds,
          comment,
        );
        logAudit("WORKFLOW_BULK_APPROVED", "WORKFLOW", "BULK", {
          approvedCount: res.approvedIds.length,
          failedCount: res.failed.length,
        });
        return {
          success: true,
          approvedCount: res.approvedIds.length,
          failedCount: res.failed.length,
        };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to bulk approve requests."),
        };
      }
    },
  };
};

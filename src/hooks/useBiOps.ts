import {
  biApi,
  SaveBiAlertRulePayload,
  SaveBiReportPayload,
} from "../services/biApi";
import { logAudit } from "../utils/audit";

function extractError(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const e = err as { message?: string; details?: { message?: string } };
    if (e.details?.message) return e.details.message;
    if (e.message) return e.message;
  }
  return fallback;
}

export const useBiOps = () => {
  return {
    saveBiReport: async (
      payload: SaveBiReportPayload,
    ): Promise<{ success: boolean; reportId?: string; message?: string }> => {
      try {
        const res = await biApi.saveBiReport(payload);
        logAudit(
          payload.reportId ? "BI_REPORT_UPDATED" : "BI_REPORT_CREATED",
          "BI_REPORT",
          res.reportId,
          { dataSource: payload.dataSource, groupBy: payload.groupBy },
        );
        return { success: true, reportId: res.reportId };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to save BI report."),
        };
      }
    },

    deleteBiReport: async (
      reportId: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await biApi.deleteBiReport(reportId);
        logAudit("BI_REPORT_DELETED", "BI_REPORT", reportId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to delete BI report."),
        };
      }
    },

    rebuildAnalyticsSnapshot: async (): Promise<{
      success: boolean;
      generatedAt?: string;
      message?: string;
    }> => {
      try {
        const res = await biApi.rebuildAnalyticsSnapshot();
        logAudit("ANALYTICS_SNAPSHOT_REBUILT", "BI_SNAPSHOT", res.snapshotId, {
          generatedAt: res.generatedAt,
        });
        return { success: true, generatedAt: res.generatedAt };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to rebuild analytics snapshot."),
        };
      }
    },

    exportBiDataset: async (payload: {
      dataset: "FIELD_RECORDS" | "WORKFLOW_INSTANCES" | "ANALYTICS_SNAPSHOTS";
      format: "NDJSON" | "CSV";
      dateRangeDays?: number;
      departmentId?: string | null;
      branchId?: string | null;
    }): Promise<{
      success: boolean;
      fileName?: string;
      mimeType?: string;
      rowCount?: number;
      content?: string;
      bigQuerySchema?: Array<{ name: string; type: string; mode: string }>;
      message?: string;
    }> => {
      try {
        const res = await biApi.exportBiDataset(payload);
        logAudit("BI_DATASET_EXPORTED", "BI_CONNECTOR", payload.dataset, {
          format: payload.format,
          rowCount: res.rowCount,
        });
        return {
          success: true,
          fileName: res.fileName,
          mimeType: res.mimeType,
          rowCount: res.rowCount,
          content: res.content,
          bigQuerySchema: res.bigQuerySchema,
        };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to export BI dataset."),
        };
      }
    },

    sendExecutiveBiDigestNow: async (): Promise<{
      success: boolean;
      recipientCount?: number;
      fieldCompletionPercent?: number;
      slaCompliancePercent?: number;
      message?: string;
    }> => {
      try {
        const res = await biApi.sendExecutiveBiDigestNow();
        logAudit("EXECUTIVE_BI_DIGEST_SENT", "BI_DIGEST", res.sentAt, {
          recipientCount: res.recipientCount,
        });
        return {
          success: true,
          recipientCount: res.recipientCount,
          fieldCompletionPercent: res.fieldCompletionPercent,
          slaCompliancePercent: res.slaCompliancePercent,
        };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to send Executive BI Digest."),
        };
      }
    },

    saveBiAlertRule: async (
      payload: SaveBiAlertRulePayload,
    ): Promise<{ success: boolean; ruleId?: string; message?: string }> => {
      try {
        const res = await biApi.saveBiAlertRule(payload);
        logAudit("BI_ALERT_RULE_SAVED", "BI_ALERT", res.ruleId, {
          metricType: payload.metricType,
          threshold: payload.threshold,
        });
        return { success: true, ruleId: res.ruleId };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to save BI alert rule."),
        };
      }
    },

    deleteBiAlertRule: async (
      ruleId: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await biApi.deleteBiAlertRule(ruleId);
        logAudit("BI_ALERT_RULE_DELETED", "BI_ALERT", ruleId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to delete BI alert rule."),
        };
      }
    },

    runBiAlertSweepNow: async (): Promise<{
      success: boolean;
      evaluated?: number;
      triggered?: number;
      skippedCooldown?: number;
      message?: string;
    }> => {
      try {
        const res = await biApi.runBiAlertSweepNow();
        logAudit("BI_ALERT_SWEEP", "BI_ALERT", "MANUAL", {
          evaluated: res.evaluated,
          triggered: res.triggered,
        });
        return {
          success: true,
          evaluated: res.evaluated,
          triggered: res.triggered,
          skippedCooldown: res.skippedCooldown,
        };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to evaluate BI alert rules."),
        };
      }
    },
  };
};

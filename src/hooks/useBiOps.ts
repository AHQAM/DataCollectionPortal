import { biApi, SaveBiReportPayload } from "../services/biApi";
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
  };
};

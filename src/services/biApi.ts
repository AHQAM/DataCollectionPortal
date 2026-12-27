import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase";
import {
  BiAlertMetricType,
  BiChartType,
  BiDataSource,
  BiGroupBy,
  BiMetricAggregation,
  BiReportVisibility,
} from "../types";

export interface SaveBiAlertRulePayload {
  ruleId?: string;
  nameAr: string;
  nameEn?: string;
  metricType: BiAlertMetricType;
  threshold: number;
  fieldKey?: string | null;
  departmentId?: string | null;
  branchId?: string | null;
  requestId?: string | null;
  cooldownHours?: number;
  recipientUserIds?: string[];
  notifyDepartmentHead?: boolean;
  isActive?: boolean;
}

export interface SaveBiReportPayload {
  reportId?: string;
  titleAr: string;
  titleEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  dataSource: BiDataSource;
  chartType: BiChartType;
  sourceId?: string | null;
  groupBy: BiGroupBy;
  metricFieldKey?: string | null;
  metricAggregation: BiMetricAggregation;
  dateRangeDays: number;
  departmentId?: string | null;
  branchId?: string | null;
  visibility: BiReportVisibility;
}

export const biApi = {
  saveBiReport: async (
    payload: SaveBiReportPayload,
  ): Promise<{ success: boolean; reportId: string }> => {
    const fn = httpsCallable<
      SaveBiReportPayload,
      { success: boolean; reportId: string }
    >(functions, "saveBiReport");
    const res = await fn(payload);
    return res.data;
  },

  deleteBiReport: async (reportId: string): Promise<{ success: boolean }> => {
    const fn = httpsCallable<{ reportId: string }, { success: boolean }>(
      functions,
      "deleteBiReport",
    );
    const res = await fn({ reportId });
    return res.data;
  },

  rebuildAnalyticsSnapshot: async (): Promise<{
    success: boolean;
    snapshotId: string;
    generatedAt: string;
    fieldCompletionPercent: number;
    slaCompliancePercent: number;
    avgTurnaroundHours: number;
  }> => {
    const fn = httpsCallable<
      Record<string, never>,
      {
        success: boolean;
        snapshotId: string;
        generatedAt: string;
        fieldCompletionPercent: number;
        slaCompliancePercent: number;
        avgTurnaroundHours: number;
      }
    >(functions, "rebuildAnalyticsSnapshot");
    const res = await fn({});
    return res.data;
  },

  exportBiDataset: async (payload: {
    dataset: "FIELD_RECORDS" | "WORKFLOW_INSTANCES" | "ANALYTICS_SNAPSHOTS";
    format: "NDJSON" | "CSV";
    dateRangeDays?: number;
    departmentId?: string | null;
    branchId?: string | null;
  }): Promise<{
    success: boolean;
    dataset: string;
    format: string;
    fileName: string;
    mimeType: string;
    rowCount: number;
    content: string;
    bigQuerySchema: Array<{ name: string; type: string; mode: string }>;
  }> => {
    const fn = httpsCallable<
      typeof payload,
      {
        success: boolean;
        dataset: string;
        format: string;
        fileName: string;
        mimeType: string;
        rowCount: number;
        content: string;
        bigQuerySchema: Array<{ name: string; type: string; mode: string }>;
      }
    >(functions, "exportBiDataset");
    const res = await fn(payload);
    return res.data;
  },

  sendExecutiveBiDigestNow: async (): Promise<{
    success: boolean;
    sentAt: string;
    recipientCount: number;
    fieldCompletionPercent: number;
    slaCompliancePercent: number;
    avgTurnaroundHours: number;
  }> => {
    const fn = httpsCallable<
      Record<string, never>,
      {
        success: boolean;
        sentAt: string;
        recipientCount: number;
        fieldCompletionPercent: number;
        slaCompliancePercent: number;
        avgTurnaroundHours: number;
      }
    >(functions, "sendExecutiveBiDigestNow");
    const res = await fn({});
    return res.data;
  },

  saveBiAlertRule: async (
    payload: SaveBiAlertRulePayload,
  ): Promise<{ success: boolean; ruleId: string }> => {
    const fn = httpsCallable<
      SaveBiAlertRulePayload,
      { success: boolean; ruleId: string }
    >(functions, "saveBiAlertRule");
    const res = await fn(payload);
    return res.data;
  },

  deleteBiAlertRule: async (ruleId: string): Promise<{ success: boolean }> => {
    const fn = httpsCallable<{ ruleId: string }, { success: boolean }>(
      functions,
      "deleteBiAlertRule",
    );
    const res = await fn({ ruleId });
    return res.data;
  },

  runBiAlertSweepNow: async (): Promise<{
    success: boolean;
    evaluated: number;
    triggered: number;
    skippedCooldown: number;
  }> => {
    const fn = httpsCallable<
      Record<string, never>,
      {
        success: boolean;
        evaluated: number;
        triggered: number;
        skippedCooldown: number;
      }
    >(functions, "runBiAlertSweepNow");
    const res = await fn({});
    return res.data;
  },
};

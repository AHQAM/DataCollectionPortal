import React, { useState } from "react";
import {
  Database,
  Download,
  Copy,
  CheckCircle2,
  Clock,
  Send,
} from "lucide-react";

type DatasetKey =
  "FIELD_RECORDS" | "WORKFLOW_INSTANCES" | "ANALYTICS_SNAPSHOTS";
type ExportFormat = "NDJSON" | "CSV";

interface BiConnectorTabProps {
  lang: "ar" | "en";
  dateRangeDays: number;
  departmentId: string;
  branchId: string;
  canSendDigest?: boolean;
  onSendDigest?: () => Promise<{
    success: boolean;
    recipientCount?: number;
    fieldCompletionPercent?: number;
    slaCompliancePercent?: number;
    message?: string;
  }>;
  onExportDataset: (payload: {
    dataset: DatasetKey;
    format: ExportFormat;
    dateRangeDays: number;
    departmentId: string | null;
    branchId: string | null;
  }) => Promise<{
    success: boolean;
    fileName?: string;
    mimeType?: string;
    rowCount?: number;
    content?: string;
    bigQuerySchema?: Array<{ name: string; type: string; mode: string }>;
    message?: string;
  }>;
}

export const BiConnectorTab: React.FC<BiConnectorTabProps> = ({
  lang,
  dateRangeDays,
  departmentId,
  branchId,
  canSendDigest = false,
  onSendDigest,
  onExportDataset,
}) => {
  const isAr = lang === "ar";
  const [dataset, setDataset] = useState<DatasetKey>("WORKFLOW_INSTANCES");
  const [format, setFormat] = useState<ExportFormat>("NDJSON");
  const [exporting, setExporting] = useState(false);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [digestBanner, setDigestBanner] = useState<string | null>(null);
  const [lastSchema, setLastSchema] = useState<string | null>(null);
  const [lastSummary, setLastSummary] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await onExportDataset({
        dataset,
        format,
        dateRangeDays,
        departmentId: departmentId === "ALL" ? null : departmentId,
        branchId: branchId === "ALL" ? null : branchId,
      });
      if (res.success && res.content !== undefined && res.fileName) {
        const prefix = format === "CSV" ? "\uFEFF" : "";
        const blob = new Blob([prefix + res.content], {
          type: res.mimeType || "text/plain;charset=utf-8",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = res.fileName;
        a.click();
        URL.revokeObjectURL(url);

        if (res.bigQuerySchema) {
          setLastSchema(JSON.stringify(res.bigQuerySchema, null, 2));
        }
        setLastSummary(
          isAr
            ? `تم تصدير ${res.rowCount ?? 0} صف بنجاح (${res.fileName}).`
            : `Exported ${res.rowCount ?? 0} rows (${res.fileName}).`,
        );
      }
    } finally {
      setExporting(false);
    }
  };

  const handleCopySchema = async () => {
    if (!lastSchema) return;
    await navigator.clipboard?.writeText(lastSchema);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendDigest = async () => {
    if (!onSendDigest) return;
    setSendingDigest(true);
    setDigestBanner(null);
    try {
      const res = await onSendDigest();
      if (res.success) {
        setDigestBanner(
          isAr
            ? `تم إرسال الملخص التنفيذي إلى ${res.recipientCount ?? 0} مسؤول (الإنجاز: ${res.fieldCompletionPercent ?? 0}% • SLA: ${res.slaCompliancePercent ?? 100}%).`
            : `Executive digest sent to ${res.recipientCount ?? 0} leaders (Field: ${res.fieldCompletionPercent ?? 0}% • SLA: ${res.slaCompliancePercent ?? 100}%).`,
        );
      } else {
        setDigestBanner(res.message || "Failed to send digest.");
      }
    } finally {
      setSendingDigest(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-purple-700" />
              <span>
                {isAr
                  ? "موصل مستودع البيانات (BigQuery / Looker Studio / Power BI)"
                  : "BI Warehouse Connector (BigQuery / Looker Studio / Power BI)"}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {isAr
                ? "تصدير جداول مهيكلة بصيغة BigQuery NDJSON مع مخطط الجدول التلقائي أو CSV آمن لـ Power BI و Looker Studio."
                : "Export normalized BigQuery-ready NDJSON with matching Table Schema JSON or formula-safe CSV for Power BI & Looker Studio."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
            <Clock className="w-3.5 h-3.5" />
            {isAr
              ? "مجدول يومياً 02:00 ص (Asia/Riyadh)"
              : "Daily Snapshot Scheduled 02:00 (Asia/Riyadh)"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs items-end">
          <div>
            <label
              htmlFor="bi-conn-dataset"
              className="block font-bold text-slate-600 mb-1"
            >
              {isAr ? "مجموعة البيانات" : "Warehouse Dataset"}
            </label>
            <select
              id="bi-conn-dataset"
              value={dataset}
              onChange={(e) => setDataset(e.target.value as DatasetKey)}
              className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white font-bold"
            >
              <option value="FIELD_RECORDS">
                {isAr
                  ? "سجلات الحملات والميرشندايزر (records)"
                  : "Field & Merchandising Records (records)"}
              </option>
              <option value="WORKFLOW_INSTANCES">
                {isAr
                  ? "الإجراءات والاعتمادات (workflowInstances)"
                  : "Procedures & Approvals (workflowInstances)"}
              </option>
              <option value="ANALYTICS_SNAPSHOTS">
                {isAr
                  ? "اللقطات التحليلية اليومية (analyticsSnapshots)"
                  : "Historical Daily Snapshots (analyticsSnapshots)"}
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="bi-conn-format"
              className="block font-bold text-slate-600 mb-1"
            >
              {isAr ? "صيغة التصدير" : "Export Format"}
            </label>
            <select
              id="bi-conn-format"
              value={format}
              onChange={(e) => setFormat(e.target.value as ExportFormat)}
              className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white font-bold"
            >
              <option value="NDJSON">
                {isAr
                  ? "BigQuery NDJSON (مع مخطط الجدول)"
                  : "BigQuery NDJSON (+ Table Schema)"}
              </option>
              <option value="CSV">
                {isAr
                  ? "Power BI / Looker Studio CSV (UTF-8)"
                  : "Power BI / Looker Studio CSV (UTF-8)"}
              </option>
            </select>
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="h-9 px-4 rounded-xl bg-purple-900 hover:bg-purple-950 text-white font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>
              {exporting
                ? isAr
                  ? "جاري تجهيز التصدير..."
                  : "Exporting..."
                : isAr
                  ? "تنزيل مجموعة البيانات"
                  : "Download BI Dataset"}
            </span>
          </button>
        </div>

        {lastSummary && (
          <div className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{lastSummary}</span>
          </div>
        )}

        {lastSchema && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-slate-700">
                {isAr
                  ? "مخطط جدول BigQuery JSON"
                  : "BigQuery Table Schema JSON"}
              </span>
              <button
                type="button"
                onClick={handleCopySchema}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>
                  {copied
                    ? isAr
                      ? "تم النسخ"
                      : "Copied"
                    : isAr
                      ? "نسخ المخطط"
                      : "Copy Schema"}
                </span>
              </button>
            </div>
            <pre
              dir="ltr"
              className="bg-slate-950 text-emerald-300 rounded-xl p-3 text-[11px] overflow-x-auto max-h-52 font-mono"
            >
              {lastSchema}
            </pre>
          </div>
        )}
      </div>

      {/* Weekly Executive KPI Digest Card */}
      {canSendDigest && onSendDigest && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Send className="w-4 h-4 text-purple-700" />
              <span>
                {isAr
                  ? "الملخص التنفيذي الأسبوعي للقيادة (KPI Digest)"
                  : "Weekly Executive BI Digest"}
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              {isAr
                ? "مجدول تلقائياً كل أحد 08:00 ص (Asia/Riyadh) لجميع المديرين والمشرفين ومحللي ذكاء الأعمال — ويمكن إرساله الآن يدوياً."
                : "Scheduled automatically every Sunday at 08:00 (Asia/Riyadh) for all Admins, Supervisors, and BI viewers — or dispatch immediately."}
            </p>
            {digestBanner && (
              <div className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 mt-2">
                {digestBanner}
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={sendingDigest}
            onClick={handleSendDigest}
            className="shrink-0 h-10 px-4 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>
              {sendingDigest
                ? isAr
                  ? "جاري الإرسال..."
                  : "Sending..."
                : isAr
                  ? "إرسال الملخص التنفيذي الآن"
                  : "Send Executive Digest Now"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

import React, { useState } from "react";
import { BellRing, Plus, Trash2, Play, AlertTriangle } from "lucide-react";
import {
  BiAlertMetricType,
  BiAlertRule,
  Branch,
  Department,
  RequestItem,
} from "../../../types";
import { SaveBiAlertRulePayload } from "../../../services/biApi";

interface BiAlertsTabProps {
  lang: "ar" | "en";
  rules: BiAlertRule[];
  departments: Department[];
  branches: Branch[];
  requests: RequestItem[];
  onSaveRule: (
    payload: SaveBiAlertRulePayload,
  ) => Promise<{ success: boolean; message?: string }>;
  onDeleteRule: (
    ruleId: string,
  ) => Promise<{ success: boolean; message?: string }>;
  onRunSweepNow: () => Promise<{
    success: boolean;
    evaluated?: number;
    triggered?: number;
    skippedCooldown?: number;
    message?: string;
  }>;
}

const METRIC_OPTIONS: Array<{
  value: BiAlertMetricType;
  labelAr: string;
  labelEn: string;
  unit: string;
}> = [
  {
    value: "SLA_COMPLIANCE_BELOW",
    labelAr: "انخفاض الالتزام بـ SLA عن (%)",
    labelEn: "SLA Compliance Below (%)",
    unit: "%",
  },
  {
    value: "OVERDUE_WORKFLOWS_ABOVE",
    labelAr: "تجاوز عدد الطلبات المتأخرة",
    labelEn: "Overdue Workflows Above (count)",
    unit: "",
  },
  {
    value: "CAMPAIGN_COMPLETION_BELOW",
    labelAr: "انخفاض إنجاز الحملة الميدانية عن (%)",
    labelEn: "Campaign Completion Below (%)",
    unit: "%",
  },
  {
    value: "FIELD_NUMERIC_ABOVE",
    labelAr: "ارتفاع متوسط حقل ميداني عن (مثال: نفاد مخزون)",
    labelEn: "Field Numeric Avg Above (e.g. OOS Count)",
    unit: "",
  },
  {
    value: "FIELD_NUMERIC_BELOW",
    labelAr: "انخفاض متوسط حقل ميداني عن (مثال: حصة الرف)",
    labelEn: "Field Numeric Avg Below (e.g. Shelf Share)",
    unit: "",
  },
];

export const BiAlertsTab: React.FC<BiAlertsTabProps> = ({
  lang,
  rules,
  departments,
  branches,
  requests,
  onSaveRule,
  onDeleteRule,
  onRunSweepNow,
}) => {
  const isAr = lang === "ar";
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [metricType, setMetricType] = useState<BiAlertMetricType>(
    "SLA_COMPLIANCE_BELOW",
  );
  const [threshold, setThreshold] = useState("85");
  const [fieldKey, setFieldKey] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [requestId, setRequestId] = useState("");
  const [cooldownHours, setCooldownHours] = useState("12");
  const [notifyDepartmentHead, setNotifyDepartmentHead] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const needsFieldKey =
    metricType === "FIELD_NUMERIC_ABOVE" ||
    metricType === "FIELD_NUMERIC_BELOW";

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim()) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await onSaveRule({
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim() || nameAr.trim(),
        metricType,
        threshold: Number(threshold) || 0,
        fieldKey: needsFieldKey ? fieldKey.trim() || null : null,
        departmentId: departmentId || null,
        branchId: branchId || null,
        requestId: requestId || null,
        cooldownHours: Number(cooldownHours) || 12,
        notifyDepartmentHead,
      });
      if (res.success) {
        setNameAr("");
        setNameEn("");
        setFieldKey("");
        setStatusMsg(
          isAr
            ? "تم حفظ قاعدة التنبيه التلقائي بنجاح."
            : "KPI alert rule saved successfully.",
        );
      } else {
        setStatusMsg(res.message || "Failed to save rule.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRunSweep = async () => {
    setSweeping(true);
    setStatusMsg(null);
    try {
      const res = await onRunSweepNow();
      if (res.success) {
        setStatusMsg(
          isAr
            ? `تم فحص ${res.evaluated ?? 0} قاعدة • تم إطلاق ${res.triggered ?? 0} تنبيه • ضمن فترة التهدئة ${res.skippedCooldown ?? 0}`
            : `Evaluated ${res.evaluated ?? 0} rules • Triggered ${res.triggered ?? 0} alerts • In cooldown ${res.skippedCooldown ?? 0}`,
        );
      } else {
        setStatusMsg(res.message || "Alert check failed.");
      }
    } finally {
      setSweeping(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <BellRing className="w-4 h-4 text-amber-600" />
              <span>
                {isAr
                  ? "تنبيهات مؤشرات الأداء الاستباقية (KPI Alerts)"
                  : "Proactive KPI Threshold Alerts"}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? "إرسال إشعارات تلقائية للمديرين عند انخفاض الإنجاز أو SLA أو تجاوز حد حقل ميداني (كل 6 ساعات تلقائياً)."
                : "Automatically notify managers when SLA, field completion, or merchandiser metrics breach thresholds (runs every 6h)."}
            </p>
          </div>
          <button
            type="button"
            disabled={sweeping}
            onClick={handleRunSweep}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>
              {sweeping
                ? isAr
                  ? "جاري الفحص..."
                  : "Evaluating..."
                : isAr
                  ? "فحص التنبيهات الآن"
                  : "Run Alert Check Now"}
            </span>
          </button>
        </div>

        {statusMsg && (
          <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold">
            {statusMsg}
          </div>
        )}

        {/* Create Alert Rule Form */}
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs"
        >
          <div>
            <label
              htmlFor="bi-alert-name-ar"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "اسم التنبيه (عربي) *" : "Rule Name (Arabic) *"}
            </label>
            <input
              id="bi-alert-name-ar"
              type="text"
              required
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder={
                isAr ? "تنبيه انخفاض SLA المبيعات" : "Low Sales SLA Alert"
              }
              className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="bi-alert-name-en"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "اسم التنبيه (إنجليزي)" : "Rule Name (English)"}
            </label>
            <input
              id="bi-alert-name-en"
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Sales SLA Breach"
              className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="bi-alert-metric"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "نوع المؤشر" : "KPI Metric"}
            </label>
            <select
              id="bi-alert-metric"
              value={metricType}
              onChange={(e) =>
                setMetricType(e.target.value as BiAlertMetricType)
              }
              className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white font-bold"
            >
              {METRIC_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {isAr ? opt.labelAr : opt.labelEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bi-alert-threshold"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "قيمة الحد (Threshold) *" : "Threshold Value *"}
            </label>
            <input
              id="bi-alert-threshold"
              type="number"
              step="any"
              required
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white"
            />
          </div>

          {needsFieldKey && (
            <div>
              <label
                htmlFor="bi-alert-fieldkey"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "مفتاح الحقل الميداني *" : "Field Key *"}
              </label>
              <input
                id="bi-alert-fieldkey"
                type="text"
                required
                value={fieldKey}
                onChange={(e) => setFieldKey(e.target.value)}
                placeholder="oos_count"
                className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="bi-alert-dept"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "القسم (اختياري)" : "Department (optional)"}
            </label>
            <select
              id="bi-alert-dept"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white"
            >
              <option value="">
                {isAr ? "جميع الأقسام" : "All Departments"}
              </option>
              {departments.map((d) => (
                <option key={d.departmentId} value={d.departmentId}>
                  {isAr ? d.nameAr : d.nameEn || d.nameAr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bi-alert-branch"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "الفرع (اختياري)" : "Branch (optional)"}
            </label>
            <select
              id="bi-alert-branch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white"
            >
              <option value="">{isAr ? "جميع الفروع" : "All Branches"}</option>
              {branches.map((b) => (
                <option key={b.branchId} value={b.branchId}>
                  {isAr ? b.branchNameAr : b.branchNameEn || b.branchNameAr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bi-alert-req"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "حملة ميدانية (اختياري)" : "Campaign (optional)"}
            </label>
            <select
              id="bi-alert-req"
              value={requestId}
              onChange={(e) => setRequestId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white"
            >
              <option value="">
                {isAr ? "جميع الحملات" : "All Campaigns"}
              </option>
              {requests.map((r) => (
                <option key={r.requestId} value={r.requestId}>
                  {isAr ? r.titleAr : r.titleEn || r.titleAr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bi-alert-cooldown"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "فترة التهدئة (ساعات)" : "Cooldown (hours)"}
            </label>
            <input
              id="bi-alert-cooldown"
              type="number"
              min={1}
              max={168}
              value={cooldownHours}
              onChange={(e) => setCooldownHours(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white"
            />
          </div>

          <div className="flex items-end justify-between gap-2 sm:col-span-2 lg:col-span-3 pt-1">
            <label
              htmlFor="bi-alert-head"
              className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer"
            >
              <input
                id="bi-alert-head"
                type="checkbox"
                checked={notifyDepartmentHead}
                onChange={(e) => setNotifyDepartmentHead(e.target.checked)}
                className="rounded border-slate-300 text-purple-700"
              />
              <span>
                {isAr
                  ? "إشعار مدير القسم تلقائياً"
                  : "Also notify Department Head"}
              </span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-900 hover:bg-purple-950 text-white font-extrabold cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>
                {saving
                  ? isAr
                    ? "جاري الحفظ..."
                    : "Saving..."
                  : isAr
                    ? "إضافة قاعدة تنبيه"
                    : "Add Alert Rule"}
              </span>
            </button>
          </div>
        </form>

        {/* Active Rules List */}
        {rules.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400 font-bold">
            {isAr
              ? "لا توجد قواعد تنبيه KPI مهيأة بعد."
              : "No KPI threshold alert rules configured yet."}
          </div>
        ) : (
          <div className="space-y-2">
            {rules.map((rule) => {
              const meta = METRIC_OPTIONS.find(
                (m) => m.value === rule.metricType,
              );
              return (
                <div
                  key={rule.ruleId}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-white text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-extrabold text-slate-900 flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      <span>
                        {isAr ? rule.nameAr : rule.nameEn || rule.nameAr}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {isAr ? meta?.labelAr : meta?.labelEn}:{" "}
                      <strong className="text-purple-900">
                        {rule.threshold}
                        {meta?.unit}
                      </strong>
                      {rule.fieldKey ? ` (${rule.fieldKey})` : ""} •{" "}
                      {isAr ? "تهدئة" : "Cooldown"} {rule.cooldownHours}h
                      {typeof rule.lastEvaluatedValue === "number" && (
                        <span>
                          {" "}
                          • {isAr ? "آخر قياس:" : "Last value:"}{" "}
                          <strong>{rule.lastEvaluatedValue}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteRule(rule.ruleId)}
                    aria-label={isAr ? "حذف القاعدة" : "Delete rule"}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

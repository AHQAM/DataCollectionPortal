import React, { useMemo, useState } from "react";
import {
  Store,
  TrendingUp,
  Camera,
  AlertTriangle,
  Megaphone,
  MapPin,
  CheckCircle2,
  ArrowUpRight,
  FilePlus,
  ClipboardCheck,
  Award,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { resolveEffectivePermissions } from "../../utils/orgPermissions";
import {
  buildBranchComparison,
  buildRepLeaderboard,
  extractPhotoAuditItems,
} from "../../utils/biEngine";
import { BiStoreScorecardTab } from "./bi/BiStoreScorecardTab";
import { BiPhotoAuditTab } from "./bi/BiPhotoAuditTab";
import { BiDrillDownContext, BiDrillDownDrawer } from "./bi/BiDrillDownDrawer";

type MerchTab = "overview" | "scorecard" | "photos" | "alerts" | "circulars";
type ScorecardFilter = "ALL" | "AT_RISK" | "NO_GPS" | "NO_PHOTO";

interface AdminMerchandisingProps {
  onNavigate?: (moduleId: string) => void;
}

function hasGpsAnswer(resp: Record<string, unknown>): boolean {
  return Object.values(resp).some(
    (v) =>
      (typeof v === "string" && /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(v.trim())) ||
      (v && typeof v === "object" && "lat" in (v as Record<string, unknown>)),
  );
}

function hasPhotoAnswer(resp: Record<string, unknown>): boolean {
  return Object.values(resp).some(
    (v) =>
      (typeof v === "string" &&
        (v.startsWith("https://") || v.startsWith("data:image/"))) ||
      (Array.isArray(v) &&
        v.some(
          (item) => typeof item === "string" && item.startsWith("https://"),
        )),
  );
}

export const AdminMerchandising: React.FC<AdminMerchandisingProps> = ({
  onNavigate,
}) => {
  const {
    lang,
    currentUser,
    roles,
    users,
    branches,
    requests,
    fields,
    records,
    recordResponses,
    workflowInstances,
    announcements,
  } = useApp();

  const isAr = lang === "ar";
  const effectivePerms = useMemo(
    () => resolveEffectivePermissions(currentUser, roles),
    [currentUser, roles],
  );

  const [activeTab, setActiveTab] = useState<MerchTab>("overview");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [scorecardFilter, setScorecardFilter] =
    useState<ScorecardFilter>("ALL");
  const [drillDown, setDrillDown] = useState<BiDrillDownContext | null>(null);

  const scopedRecords = useMemo(
    () =>
      branchFilter === "ALL"
        ? records
        : records.filter((r) => r.branchId === branchFilter),
    [records, branchFilter],
  );

  const merchAlerts = useMemo(() => {
    return (workflowInstances || []).filter((w) => {
      if (branchFilter !== "ALL" && w.branchId !== branchFilter) return false;
      const hay =
        `${w.procedureCode} ${w.procedureTitleAr} ${w.procedureTitleEn}`.toLowerCase();
      return (
        hay.includes("merch") ||
        hay.includes("oos") ||
        hay.includes("price") ||
        hay.includes("shelf") ||
        hay.includes("مخزون") ||
        hay.includes("منافس") ||
        hay.includes("رف")
      );
    });
  }, [workflowInstances, branchFilter]);

  const merchCirculars = useMemo(
    () =>
      (announcements || []).filter(
        (a) => a.status === "Published" && a.category === "MERCHANDISING",
      ),
    [announcements],
  );

  const kpis = useMemo(() => {
    const total = scopedRecords.length;
    const completed = scopedRecords.filter(
      (r) => r.recordStatus === "Completed" || r.recordStatus === "Submitted",
    ).length;
    let gpsVerified = 0;
    let photoVerified = 0;
    for (const r of scopedRecords) {
      const resp = recordResponses[r.recordId] || {};
      if (hasGpsAnswer(resp)) gpsVerified++;
      if (hasPhotoAnswer(resp)) photoVerified++;
    }
    const openAlerts = merchAlerts.filter(
      (w) => w.status === "PendingApproval" || w.status === "ReturnedForEdit",
    ).length;

    return {
      total,
      completed,
      completionPct: total > 0 ? Math.round((completed / total) * 100) : 0,
      gpsPct: total > 0 ? Math.round((gpsVerified / total) * 100) : 0,
      photoPct: total > 0 ? Math.round((photoVerified / total) * 100) : 0,
      openAlerts,
    };
  }, [scopedRecords, recordResponses, merchAlerts]);

  const scorecardRecords = useMemo(() => {
    if (scorecardFilter === "ALL") return scopedRecords;
    if (scorecardFilter === "AT_RISK") {
      return scopedRecords.filter(
        (r) => r.recordStatus !== "Completed" && r.recordStatus !== "Submitted",
      );
    }
    if (scorecardFilter === "NO_GPS") {
      return scopedRecords.filter(
        (r) => !hasGpsAnswer(recordResponses[r.recordId] || {}),
      );
    }
    return scopedRecords.filter(
      (r) => !hasPhotoAnswer(recordResponses[r.recordId] || {}),
    );
  }, [scopedRecords, recordResponses, scorecardFilter]);

  const branchComparison = useMemo(
    () => buildBranchComparison(scopedRecords, branches, lang),
    [scopedRecords, branches, lang],
  );

  const leaderboard = useMemo(
    () => buildRepLeaderboard(scopedRecords, merchAlerts, users, lang),
    [scopedRecords, merchAlerts, users, lang],
  );

  const photoItems = useMemo(
    () =>
      extractPhotoAuditItems({
        records: scopedRecords,
        recordResponses,
        requests,
        fields,
        lang,
      }),
    [scopedRecords, recordResponses, requests, fields, lang],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                {isAr ? "مركز عمليات الميرشندايزنج" : "Merchandising Hub"}
              </h1>
              <p className="text-xs text-slate-500">
                {isAr
                  ? "إدارة التغطية الميدانية، تقييم التزام المتاجر، تدقيق صور الرفوف، بلاغات نفاد المخزون، وتعميمات البلانوجرام."
                  : "Unified workspace for store visit coverage, outlet compliance, shelf photo audits, OOS/price alerts, and planograms."}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={isAr ? "تصفية حسب الفرع" : "Filter by branch"}
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
          >
            <option value="ALL">{isAr ? "جميع الفروع" : "All Branches"}</option>
            {branches.map((b) => (
              <option key={b.branchId} value={b.branchId}>
                {isAr ? b.branchNameAr : b.branchNameEn || b.branchNameAr}
              </option>
            ))}
          </select>

          {onNavigate && (
            <>
              <button
                type="button"
                onClick={() => onNavigate("workflows")}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>{isAr ? "بلاغ نفاد / منافس" : "Report OOS / Price"}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("requests")}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <FilePlus className="w-3.5 h-3.5" />
                <span>{isAr ? "حملة زيارات جديدة" : "New Store Audit"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? "الزيارات المنجزة" : "Completed Visits"}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
            {kpis.completed}{" "}
            <span className="text-xs font-semibold text-slate-400">
              / {kpis.total}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? "نسبة الالتزام" : "Coverage Rate"}</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-extrabold text-indigo-700 mt-1.5 tabular-nums">
            {kpis.completionPct}%
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? "تحقق الموقع GPS" : "GPS Verified"}</span>
            <MapPin className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
            {kpis.gpsPct}%
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? "إثبات صور الرفوف" : "Photo Proof"}</span>
            <Camera className="w-4 h-4 text-violet-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
            {kpis.photoPct}%
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? "بلاغات OOS المفتوحة" : "Open OOS Alerts"}</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1.5 tabular-nums">
            {kpis.openAlerts}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-2 flex flex-wrap items-center gap-1.5">
        {(
          [
            {
              id: "overview",
              icon: TrendingUp,
              ar: "التغطية وأداء الفريق",
              en: "Coverage & Team",
            },
            {
              id: "scorecard",
              icon: Store,
              ar: "تقييم المتاجر",
              en: "Store Scorecard",
            },
            {
              id: "photos",
              icon: Camera,
              ar: `صور الرفوف (${photoItems.length})`,
              en: `Shelf Photos (${photoItems.length})`,
            },
            {
              id: "alerts",
              icon: AlertTriangle,
              ar: `بلاغات النفاد والأسعار (${merchAlerts.length})`,
              en: `OOS & Price Alerts (${merchAlerts.length})`,
            },
            {
              id: "circulars",
              icon: Megaphone,
              ar: `البلانوجرام والتعميمات (${merchCirculars.length})`,
              en: `Planograms (${merchCirculars.length})`,
            },
          ] as Array<{
            id: MerchTab;
            icon: React.ComponentType<{ className?: string }>;
            ar: string;
            en: string;
          }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? tab.ar : tab.en}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Branch Coverage */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
            <h2 className="font-extrabold text-sm text-slate-900">
              {isAr ? "تغطية المتاجر حسب الفرع" : "Store Coverage by Branch"}
            </h2>
            {branchComparison.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center font-semibold">
                {isAr
                  ? "لا توجد زيارات ميدانية مسجلة بعد."
                  : "No store visits recorded yet."}
              </p>
            ) : (
              <div className="space-y-3">
                {branchComparison.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setDrillDown({
                        title: item.label,
                        records: scopedRecords.filter(
                          (r) => r.branchId === item.id,
                        ),
                        workflows: merchAlerts.filter(
                          (w) => w.branchId === item.id,
                        ),
                      })
                    }
                    className="w-full text-start p-2 rounded-xl hover:bg-slate-50 space-y-1.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">
                        {item.label}
                      </span>
                      <span className="font-extrabold text-indigo-700 tabular-nums">
                        {item.percent}% ({item.completed}/{item.total})
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full"
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Merchandiser Leaderboard */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
            <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <span>
                {isAr ? "ترتيب فريق الميرشندايزنج" : "Merchandiser Leaderboard"}
              </span>
            </h2>
            {leaderboard.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center font-semibold">
                {isAr
                  ? "لا يوجد نشاط للمندوبين ضمن الفلتر."
                  : "No rep activity in the selected filter."}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {leaderboard.slice(0, 8).map((row, idx) => (
                  <div
                    key={row.userId}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 font-mono font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {row.userName}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {row.branchName}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-slate-500 font-semibold">
                        {row.completed}/{row.assigned}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                        {row.completionRate}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "scorecard" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ALL", ar: "جميع المتاجر", en: "All Stores" },
                {
                  id: "AT_RISK",
                  ar: "زيارات غير مكتملة",
                  en: "Incomplete Visits",
                },
                { id: "NO_GPS", ar: "بدون تحقق GPS", en: "Missing GPS" },
                { id: "NO_PHOTO", ar: "بدون صور رفوف", en: "Missing Photo" },
              ] as Array<{ id: ScorecardFilter; ar: string; en: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setScorecardFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  scorecardFilter === f.id
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
                }`}
              >
                {isAr ? f.ar : f.en}
              </button>
            ))}
          </div>

          <BiStoreScorecardTab
            lang={lang}
            records={scorecardRecords}
            recordResponses={recordResponses}
            branches={branches}
            canExport={effectivePerms.canExportReports}
            onSelectStore={(storeKey, storeName) =>
              setDrillDown({
                title: isAr
                  ? `سجل زيارات المتجر: ${storeName}`
                  : `Store Visit History: ${storeName}`,
                records: scopedRecords.filter(
                  (r) =>
                    (r.targetId || r.targetName || r.recordId) === storeKey,
                ),
                workflows: [],
              })
            }
          />
        </div>
      )}

      {activeTab === "photos" && (
        <BiPhotoAuditTab lang={lang} photos={photoItems} requests={requests} />
      )}

      {activeTab === "alerts" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-amber-600" />
              <span>
                {isAr
                  ? "بلاغات نفاد المخزون ومراقبة أسعار المنافسين"
                  : "Out-of-Stock & Competitor Price Alert Queue"}
              </span>
            </h2>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("workflows")}
                className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{isAr ? "فتح بوابة الإجراءات" : "Open Workflows"}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {merchAlerts.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 font-semibold">
              {isAr
                ? "لا توجد بلاغات ميرشندايزنج مسجلة حالياً. يمكنك تفعيل قالب MERCH_OOS_ALERT من الإجراءات والاعتمادات."
                : "No merchandising alerts yet. Activate the MERCH_OOS_ALERT starter template under Procedures & Approvals."}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {merchAlerts.map((w) => (
                <div
                  key={w.instanceId}
                  className="py-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      <span className="font-mono text-indigo-700 me-2">
                        {w.referenceNo}
                      </span>
                      {isAr
                        ? w.procedureTitleAr
                        : w.procedureTitleEn || w.procedureTitleAr}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {isAr ? w.requesterNameAr : w.requesterNameEn} •{" "}
                      {new Date(w.submittedAt).toLocaleDateString(
                        isAr ? "ar-SA" : "en-US",
                      )}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px]">
                    {w.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "circulars" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-indigo-600" />
              <span>
                {isAr
                  ? "تعميمات البلانوجرام وتعليمات العرض"
                  : "Planograms & Merchandising Circulars"}
              </span>
            </h2>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("announcements")}
                className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{isAr ? "إدارة التعميمات" : "Manage Notices"}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {merchCirculars.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 font-semibold">
              {isAr
                ? "لا توجد تعميمات ميرشندايزنج منشورة حالياً."
                : "No published merchandising circulars yet."}
            </div>
          ) : (
            <div className="space-y-2.5">
              {merchCirculars.map((ann) => (
                <div
                  key={ann.announcementId}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900">
                      {isAr ? ann.titleAr : ann.titleEn || ann.titleAr}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                      {isAr
                        ? `${ann.ackCount || 0} إقرار قراءة`
                        : `${ann.ackCount || 0} acknowledged`}
                    </span>
                  </div>
                  <p className="text-slate-600 line-clamp-2">
                    {isAr ? ann.bodyAr : ann.bodyEn || ann.bodyAr}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <BiDrillDownDrawer
        lang={lang}
        context={drillDown}
        canExport={effectivePerms.canExportReports}
        onClose={() => setDrillDown(null)}
      />
    </div>
  );
};

export default AdminMerchandising;

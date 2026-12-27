import React, { useMemo } from "react";
import { Store, MapPin, Camera, Download } from "lucide-react";
import { Branch, RecordItem } from "../../../types";
import { exportBiRowsToExcel } from "../../../utils/biEngine";

export interface StoreScorecardRow {
  storeKey: string;
  storeName: string;
  branchName: string;
  totalVisits: number;
  completedVisits: number;
  completionRate: number;
  gpsRate: number;
  photoRate: number;
  lastVisitAt: string | null;
}

interface BiStoreScorecardTabProps {
  lang: "ar" | "en";
  records: RecordItem[];
  recordResponses: Record<string, Record<string, unknown>>;
  branches: Branch[];
  canExport: boolean;
  onSelectStore?: (storeKey: string, storeName: string) => void;
}

export const BiStoreScorecardTab: React.FC<BiStoreScorecardTabProps> = ({
  lang,
  records,
  recordResponses,
  branches,
  canExport,
  onSelectStore,
}) => {
  const isAr = lang === "ar";

  const rows = useMemo<StoreScorecardRow[]>(() => {
    const branchMap = new Map<string, string>();
    branches.forEach((b) =>
      branchMap.set(
        b.branchId,
        isAr ? b.branchNameAr : b.branchNameEn || b.branchNameAr,
      ),
    );

    const grouped = new Map<
      string,
      {
        storeName: string;
        branchId: string;
        total: number;
        completed: number;
        gpsCount: number;
        photoCount: number;
        lastVisitAt: string | null;
      }
    >();

    for (const rec of records) {
      const key = rec.targetId || rec.targetName || rec.recordId;
      const storeName = rec.targetName || rec.targetId || rec.recordId;

      const cur = grouped.get(key) || {
        storeName,
        branchId: rec.branchId,
        total: 0,
        completed: 0,
        gpsCount: 0,
        photoCount: 0,
        lastVisitAt: null,
      };
      cur.total += 1;
      const isDone =
        rec.recordStatus === "Completed" || rec.recordStatus === "Submitted";
      if (isDone) cur.completed += 1;

      const resp = recordResponses[rec.recordId] || {};
      const respValues = Object.values(resp);
      const hasGps = respValues.some(
        (v) =>
          (typeof v === "string" &&
            /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(v.trim())) ||
          (v &&
            typeof v === "object" &&
            "lat" in (v as Record<string, unknown>)),
      );
      const hasPhoto = respValues.some(
        (v) =>
          (typeof v === "string" &&
            (v.startsWith("https://") || v.startsWith("data:image/"))) ||
          (Array.isArray(v) &&
            v.some(
              (item) => typeof item === "string" && item.startsWith("https://"),
            )),
      );
      if (hasGps) cur.gpsCount += 1;
      if (hasPhoto) cur.photoCount += 1;

      const ts = rec.submittedAt || rec.updatedAt || rec.createdAt || null;
      if (ts && (!cur.lastVisitAt || ts > cur.lastVisitAt)) {
        cur.lastVisitAt = ts;
      }
      grouped.set(key, cur);
    }

    return Array.from(grouped.entries())
      .map(([storeKey, item]) => ({
        storeKey,
        storeName: item.storeName,
        branchName: branchMap.get(item.branchId) || item.branchId || "—",
        totalVisits: item.total,
        completedVisits: item.completed,
        completionRate:
          item.total > 0 ? Math.round((item.completed / item.total) * 100) : 0,
        gpsRate:
          item.total > 0 ? Math.round((item.gpsCount / item.total) * 100) : 0,
        photoRate:
          item.total > 0 ? Math.round((item.photoCount / item.total) * 100) : 0,
        lastVisitAt: item.lastVisitAt,
      }))
      .sort(
        (a, b) =>
          b.completionRate - a.completionRate || b.totalVisits - a.totalVisits,
      );
  }, [records, recordResponses, branches, isAr]);

  const handleExport = () => {
    const exportData = rows.map((r) => ({
      [isAr ? "رمز العميل / المتجر" : "Store Code"]: r.storeKey,
      [isAr ? "اسم المتجر" : "Store Name"]: r.storeName,
      [isAr ? "الفرع" : "Branch"]: r.branchName,
      [isAr ? "الزيارات المنجزة" : "Completed"]: r.completedVisits,
      [isAr ? "إجمالي الزيارات" : "Total Visits"]: r.totalVisits,
      [isAr ? "الالتزام %" : "Compliance %"]: r.completionRate,
      [isAr ? "تحقق GPS %" : "GPS Proof %"]: r.gpsRate,
      [isAr ? "إثبات الصور %" : "Photo Proof %"]: r.photoRate,
      [isAr ? "آخر زيارة" : "Last Visit"]: r.lastVisitAt || "",
    }));
    void exportBiRowsToExcel(
      exportData,
      "Scorecard",
      "store-compliance-scorecard.xlsx",
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Store className="w-4 h-4 text-purple-700" />
            <span>
              {isAr
                ? `بطاقة تقييم التزام المتاجر ونقاط البيع (${rows.length})`
                : `Merchandiser Store Compliance Scorecard (${rows.length})`}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAr
              ? "تحليل التغطية الميدانية ونسب الإنجاز وإثبات الموقع والصور لكل نقطة بيع. انقر على أي متجر للتفاصيل."
              : "Outlet-level coverage, completion %, GPS verification, and photo audit proof. Click any store to drill down."}
          </p>
        </div>

        {canExport && rows.length > 0 && (
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? "تصدير Excel" : "Export Excel"}</span>
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="text-center py-8 text-xs text-slate-400 font-bold">
          {isAr
            ? "لا توجد زيارات متاجر ضمن الفلتر الحالي."
            : "No store visits within the current filter."}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 text-start">
                  {isAr ? "المتجر / العميل" : "Store / Outlet"}
                </th>
                <th className="py-2.5 px-3 text-start">
                  {isAr ? "الفرع" : "Branch"}
                </th>
                <th className="py-2.5 px-3 text-center">
                  {isAr ? "المنجز / الكلي" : "Completed / Total"}
                </th>
                <th className="py-2.5 px-3 text-center">
                  {isAr ? "الالتزام" : "Compliance"}
                </th>
                <th className="py-2.5 px-3 text-center">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    GPS
                  </span>
                </th>
                <th className="py-2.5 px-3 text-center">
                  <span className="inline-flex items-center gap-1">
                    <Camera className="w-3 h-3" />
                    {isAr ? "صور" : "Photos"}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.slice(0, 60).map((row) => {
                const badgeClass =
                  row.completionRate >= 85
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : row.completionRate >= 60
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-rose-50 text-rose-700 border-rose-200";
                return (
                  <tr
                    key={row.storeKey}
                    onClick={() => onSelectStore?.(row.storeKey, row.storeName)}
                    className="hover:bg-purple-50/50 cursor-pointer"
                  >
                    <td className="py-2.5 px-3 font-extrabold text-slate-900">
                      {row.storeName}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {row.branchName}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono">
                      {row.completedVisits} / {row.totalVisits}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full border font-extrabold text-[11px] ${badgeClass}`}
                      >
                        {row.completionRate}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-600">
                      {row.gpsRate}%
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-purple-800">
                      {row.photoRate}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

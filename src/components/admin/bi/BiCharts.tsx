import React from "react";
import { TrendingUp, Building2, PieChart, Award } from "lucide-react";
import {
  BiComparisonItem,
  BiRepLeaderboardRow,
  BiTrendPoint,
} from "../../../utils/biEngine";

interface BiChartsProps {
  lang: "ar" | "en";
  trends: BiTrendPoint[];
  branchComparison: BiComparisonItem[];
  departmentComparison: BiComparisonItem[];
  workflowStatusBreakdown: {
    approved: number;
    pending: number;
    returned: number;
    rejected: number;
  };
  leaderboard: BiRepLeaderboardRow[];
  onDrillBranch?: (branchId: string, label: string) => void;
  onDrillDepartment?: (departmentId: string, label: string) => void;
  onDrillUser?: (userId: string, label: string) => void;
}

export const BiCharts: React.FC<BiChartsProps> = ({
  lang,
  trends,
  branchComparison,
  departmentComparison,
  workflowStatusBreakdown,
  leaderboard,
  onDrillBranch,
  onDrillDepartment,
  onDrillUser,
}) => {
  const isAr = lang === "ar";

  const maxTrendVal = Math.max(
    1,
    ...trends.map((t) => Math.max(t.fieldCompleted, t.workflowSubmitted)),
  );

  const svgWidth = 560;
  const svgHeight = 180;
  const padX = 24;
  const padY = 18;
  const plotW = svgWidth - padX * 2;
  const plotH = svgHeight - padY * 2;

  const toCoords = (values: number[]) =>
    values.map((v, i) => {
      const x =
        values.length > 1
          ? padX + (i / (values.length - 1)) * plotW
          : padX + plotW / 2;
      const y = padY + plotH - (v / maxTrendVal) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

  const fieldPoints = toCoords(trends.map((t) => t.fieldCompleted));
  const wfPoints = toCoords(trends.map((t) => t.workflowSubmitted));

  const wfTotal =
    workflowStatusBreakdown.approved +
    workflowStatusBreakdown.pending +
    workflowStatusBreakdown.returned +
    workflowStatusBreakdown.rejected;

  const donutItems = [
    {
      key: "approved",
      label: isAr ? "معتمد" : "Approved",
      value: workflowStatusBreakdown.approved,
      color: "#059669",
      dotClass: "bg-emerald-600",
    },
    {
      key: "pending",
      label: isAr ? "بانتظار الاعتماد" : "Pending",
      value: workflowStatusBreakdown.pending,
      color: "#d97706",
      dotClass: "bg-amber-600",
    },
    {
      key: "returned",
      label: isAr ? "مُرجع للتعديل" : "Returned",
      value: workflowStatusBreakdown.returned,
      color: "#0284c7",
      dotClass: "bg-sky-600",
    },
    {
      key: "rejected",
      label: isAr ? "مرفوض" : "Rejected",
      value: workflowStatusBreakdown.rejected,
      color: "#e11d48",
      dotClass: "bg-rose-600",
    },
  ];

  // Build SVG stroke-dasharray segments for the donut ring
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;
  const donutSegments = donutItems.map((item) => {
    const fraction = wfTotal > 0 ? item.value / wfTotal : 0;
    const len = fraction * circumference;
    const seg = { ...item, len, offset: runningOffset };
    runningOffset += len;
    return seg;
  });

  return (
    <div className="space-y-5">
      {/* Row 1: Daily Trend Chart + Workflow Status Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-purple-700" />
              <span>
                {isAr
                  ? "اتجاه النشاط اليومي (زيارات ميدانية vs إجراءات داخلية)"
                  : "Daily Activity Trend (Field Completions vs Workflow Requests)"}
              </span>
            </h3>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 text-purple-800">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-700" />
                {isAr ? "إنجاز ميداني" : "Field Done"}
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                {isAr ? "طلبات إجراءات" : "Workflows"}
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-48 min-w-[360px]"
              role="img"
              aria-label={
                isAr ? "رسم بياني للنشاط اليومي" : "Daily activity trend chart"
              }
            >
              {[0, 0.5, 1].map((step) => {
                const y = padY + plotH * (1 - step);
                return (
                  <g key={step}>
                    <line
                      x1={padX}
                      x2={svgWidth - padX}
                      y1={y}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={4}
                      y={y + 4}
                      fontSize="9"
                      fill="#64748b"
                      fontFamily="sans-serif"
                    >
                      {Math.round(maxTrendVal * step)}
                    </text>
                  </g>
                );
              })}

              {fieldPoints.length > 0 && (
                <polyline
                  fill="none"
                  stroke="#6b21a8"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={fieldPoints.join(" ")}
                />
              )}

              {wfPoints.length > 0 && (
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={wfPoints.join(" ")}
                />
              )}

              {trends.map((pt, idx) => {
                const x =
                  trends.length > 1
                    ? padX + (idx / (trends.length - 1)) * plotW
                    : padX + plotW / 2;
                const showLabel =
                  idx === 0 ||
                  idx === trends.length - 1 ||
                  idx % Math.max(1, Math.floor(trends.length / 6)) === 0;
                return showLabel ? (
                  <text
                    key={pt.dateKey}
                    x={x}
                    y={svgHeight - 2}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#64748b"
                  >
                    {pt.label}
                  </text>
                ) : null;
              })}
            </svg>
          </div>
        </div>

        {/* Workflow Status Donut */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <PieChart className="w-4 h-4 text-purple-700" />
            <span>
              {isAr ? "توزيع حالات الاعتماد" : "Workflow Status Breakdown"}
            </span>
          </h3>

          <div className="flex items-center justify-center py-2">
            <svg
              width="124"
              height="124"
              viewBox="0 0 120 120"
              role="img"
              aria-label={
                isAr ? "توزيع حالات الطلبات" : "Workflow status donut"
              }
            >
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth="16"
              />
              {donutSegments.map(
                (seg) =>
                  seg.len > 0 && (
                    <circle
                      key={seg.key}
                      cx="60"
                      cy="60"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={`${seg.len} ${circumference - seg.len}`}
                      strokeDashoffset={-seg.offset}
                      transform="rotate(-90 60 60)"
                    />
                  ),
              )}
              <text
                x="60"
                y="57"
                textAnchor="middle"
                fontSize="18"
                fontWeight="800"
                fill="#0f172a"
              >
                {wfTotal}
              </text>
              <text
                x="60"
                y="72"
                textAnchor="middle"
                fontSize="9"
                fill="#64748b"
              >
                {isAr ? "إجمالي الطلبات" : "Requests"}
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {donutItems.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between bg-slate-50 rounded-lg px-2.5 py-1.5"
              >
                <span className="inline-flex items-center gap-1.5 text-slate-600 font-bold">
                  <span className={`w-2 h-2 rounded-full ${item.dotClass}`} />
                  {item.label}
                </span>
                <span className="font-extrabold text-slate-900">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Branch Comparison + Department Workflows */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-purple-700" />
            <span>
              {isAr
                ? "مقارنة إنجاز الفروع والمناطق"
                : "Branch Field Completion Comparison"}
            </span>
          </h3>
          {branchComparison.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              {isAr
                ? "لا توجد بيانات فروع ضمن الفلتر."
                : "No branch records in filter."}
            </p>
          ) : (
            <div className="space-y-3">
              {branchComparison.slice(0, 8).map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => onDrillBranch?.(item.id, item.label)}
                  className="w-full text-start space-y-1 p-1.5 -mx-1.5 rounded-lg hover:bg-purple-50/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 truncate">
                      {item.label}
                    </span>
                    <span className="font-extrabold text-purple-900 shrink-0">
                      {item.percent}% ({item.completed}/{item.total})
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-700 to-indigo-500 rounded-full transition-all"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-700" />
            <span>
              {isAr
                ? "حجم واعتماد إجراءات الأقسام"
                : "Department Procedure Approval Rate"}
            </span>
          </h3>
          {departmentComparison.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              {isAr
                ? "لا توجد طلبات إجراءات ضمن الفلتر."
                : "No department workflows in filter."}
            </p>
          ) : (
            <div className="space-y-3">
              {departmentComparison.slice(0, 8).map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => onDrillDepartment?.(item.id, item.label)}
                  className="w-full text-start space-y-1 p-1.5 -mx-1.5 rounded-lg hover:bg-emerald-50/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 truncate">
                      {item.label}
                    </span>
                    <span className="font-extrabold text-emerald-800 shrink-0">
                      {item.percent}% ({item.completed}/{item.total})
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-600 to-teal-500 rounded-full transition-all"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Merchandiser / Employee Performance Leaderboard */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
          <Award className="w-4 h-4 text-amber-500" />
          <span>
            {isAr
              ? "لوحة أداء الميرشندايزر والمندوبين"
              : "Merchandiser & Field Team Leaderboard"}
          </span>
        </h3>
        {leaderboard.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            {isAr
              ? "لا توجد بيانات أداء متاحة حالياً."
              : "No performance activity yet."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 text-start">#</th>
                  <th className="py-2.5 px-3 text-start">
                    {isAr ? "الموظف / المندوب" : "Employee / Rep"}
                  </th>
                  <th className="py-2.5 px-3 text-start">
                    {isAr ? "الفرع" : "Branch"}
                  </th>
                  <th className="py-2.5 px-3 text-center">
                    {isAr ? "المنجز / المسند" : "Completed / Assigned"}
                  </th>
                  <th className="py-2.5 px-3 text-center">
                    {isAr ? "نسبة الإنجاز" : "Completion %"}
                  </th>
                  <th className="py-2.5 px-3 text-center">
                    {isAr ? "طلبات الإجراءات" : "Procedures"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leaderboard.map((row, idx) => (
                  <tr
                    key={row.userId}
                    onClick={() => onDrillUser?.(row.userId, row.userName)}
                    className="hover:bg-purple-50/50 cursor-pointer"
                  >
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-extrabold text-slate-900">
                      {row.userName}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {row.branchName}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono">
                      {row.completed} / {row.assigned}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-extrabold border border-emerald-200">
                        {row.completionRate}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-purple-800">
                      {row.workflowsSubmitted}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

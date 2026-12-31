import React, { useState } from "react";
import {
  Sparkles,
  X,
  CheckCircle2,
  Users,
  Store,
  TrendingUp,
  Laptop,
  Loader2,
  Rocket,
} from "lucide-react";

export type StarterPackId =
  "HR_PACK" | "MERCHANDISING_PACK" | "SALES_PACK" | "IT_ADMIN_PACK";

interface StarterPacksWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  existingDepartmentCodes: string[];
  onDeployPacks: (payload: {
    packIds: StarterPackId[];
    publishProcedures?: boolean;
    includeAnnouncements?: boolean;
    includeBiAlerts?: boolean;
  }) => Promise<{
    success: boolean;
    created?: {
      departments: number;
      roles: number;
      procedures: number;
      biAlerts: number;
      announcements: number;
    };
    skipped?: {
      departments: number;
      roles: number;
      procedures: number;
      biAlerts: number;
      announcements: number;
    };
    message?: string;
  }>;
}

const PACK_CARDS: Array<{
  id: StarterPackId;
  deptCode: string;
  icon: typeof Users;
  accent: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  itemsAr: string[];
  itemsEn: string[];
}> = [
  {
    id: "MERCHANDISING_PACK",
    deptCode: "MERCH",
    icon: Store,
    accent: "bg-indigo-50 text-indigo-700 border-indigo-200",
    nameAr: "حزمة الميرشندايزنج والجولات الميدانية",
    nameEn: "Merchandising & Retail Execution",
    descAr:
      "تجهيز كامل لإدارة المتاجر، بلاغات نفاد المخزون، وتوثيق البلانوجرام.",
    descEn:
      "Complete retail execution, OOS/price alerts, and planogram audits.",
    itemsAr: [
      "قسم الميرشندايزنج + دور مشرف وميرشندايزر",
      "إجراء بلاغ نفاد مخزون/تسعير بتصعيد تلقائي للعاجل",
      "إجراء توثيق عرض ترويجي وبلانوجرام + تنبيه BI",
    ],
    itemsEn: [
      "Merchandising dept + Lead & Field Merchandiser roles",
      "OOS & Pricing Violation Alert with urgent escalation",
      "Promo & Planogram Audit + BI completion alert",
    ],
  },
  {
    id: "HR_PACK",
    deptCode: "HR",
    icon: Users,
    accent: "bg-emerald-50 text-emerald-700 border-emerald-200",
    nameAr: "حزمة الموارد البشرية",
    nameEn: "HR Operations Pack",
    descAr:
      "رقمنة طلبات الإجازات وخطابات التعريف بالراتب مع مسارات اعتماد ذكية.",
    descEn:
      "Digital leave requests and official salary letters with smart SLA.",
    itemsAr: [
      "قسم الموارد البشرية + مدير وأخصائي HR",
      "طلب إجازة/استئذان (شرط اعتماد تلقائي لأكثر من 3 أيام)",
      "طلب خطاب تعريف + تعميم ترحيبي + تنبيه SLA",
    ],
    itemsEn: [
      "HR department + HR Manager & Specialist roles",
      "Leave Request (conditional HR Head approval > 3 days)",
      "Salary Letter procedure + Welcome circular + SLA alert",
    ],
  },
  {
    id: "SALES_PACK",
    deptCode: "SALES",
    icon: TrendingUp,
    accent: "bg-amber-50 text-amber-700 border-amber-200",
    nameAr: "حزمة المبيعات والعملاء",
    nameEn: "Sales Operations Pack",
    descAr:
      "نماذج الشركة المعتمدة (الحد الائتماني، العرض الاستثنائي، سند نافذ، تفريغ بيانات العملاء) والخصومات.",
    descEn:
      "Official company sales forms (Credit Limit, Exceptional Offer, Nafith Bond, Customer Data) & discounts.",
    itemsAr: [
      "قسم المبيعات + مدير ومندوب مبيعات",
      "طلب رفع الحد الائتماني + العرض الاستثنائي (FSF#31-13)",
      "سند نافذ + تفريغ بيانات العملاء (FSF#31-07) + تنبيه BI",
    ],
    itemsEn: [
      "Sales department + Director & Sales Rep roles",
      "Credit Limit Increase + Exceptional Offer (FSF#31-13)",
      "Nafith Bond + Customer Data Extraction (FSF#31-07) + BI alert",
    ],
  },
  {
    id: "IT_ADMIN_PACK",
    deptCode: "IT_ADMIN",
    icon: Laptop,
    accent: "bg-purple-50 text-purple-700 border-purple-200",
    nameAr: "حزمة تقنية المعلومات والخدمات الإدارية",
    nameEn: "IT & General Services Pack",
    descAr: "طلبات الأجهزة وصلاحيات الأنظمة وطلبات الصيانة والخدمات الداخلية.",
    descEn:
      "IT hardware/access provisioning and facility maintenance workflows.",
    itemsAr: [
      "قسم تقنية المعلومات والخدمات + دور مدير IT",
      "طلب جهاز أو صلاحية نظام + طلب صيانة إدارية",
      "تعميم أمن المعلومات + تنبيه SLA بنسبة 90%",
    ],
    itemsEn: [
      "IT & General Services dept + IT Manager role",
      "Equipment/Access Request + Facility Maintenance",
      "IT Security circular + 90% SLA BI alert",
    ],
  },
];

export const StarterPacksWizardModal: React.FC<
  StarterPacksWizardModalProps
> = ({ isOpen, onClose, lang, existingDepartmentCodes, onDeployPacks }) => {
  const isAr = lang === "ar";
  const [selected, setSelected] = useState<StarterPackId[]>([
    "MERCHANDISING_PACK",
    "HR_PACK",
  ]);
  const [publishProcedures, setPublishProcedures] = useState(true);
  const [includeBiAlerts, setIncludeBiAlerts] = useState(true);
  const [includeAnnouncements, setIncludeAnnouncements] = useState(true);
  const [deploying, setDeploying] = useState(false);
  const [resultMsg, setResultMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  if (!isOpen) return null;

  const existingSet = new Set(
    existingDepartmentCodes.map((c) => c.toUpperCase()),
  );

  const togglePack = (id: StarterPackId) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  };

  const selectAll = () => {
    setSelected(PACK_CARDS.map((p) => p.id));
  };

  const handleDeploy = async () => {
    if (selected.length === 0) return;
    setDeploying(true);
    setResultMsg(null);
    const res = await onDeployPacks({
      packIds: selected,
      publishProcedures,
      includeBiAlerts,
      includeAnnouncements,
    });
    setDeploying(false);

    if (res.success && res.created) {
      const c = res.created;
      const s = res.skipped;
      setResultMsg({
        type: "ok",
        text: isAr
          ? `تم التجهيز بنجاح! أُنشئ: ${c.departments} أقسام، ${c.roles} أدوار، ${c.procedures} إجراءات، ${c.biAlerts} تنبيهات BI، و${c.announcements} تعميمات (تم تجاوز ${(s?.departments || 0) + (s?.procedures || 0)} عناصر موجودة مسبقاً دون تعديلها).`
          : `Deployed successfully! Created: ${c.departments} depts, ${c.roles} roles, ${c.procedures} procedures, ${c.biAlerts} BI alerts, ${c.announcements} circulars (${(s?.departments || 0) + (s?.procedures || 0)} existing items safely preserved).`,
      });
    } else {
      setResultMsg({
        type: "err",
        text:
          res.message ||
          (isAr ? "تعذر تفعيل الحزم المختارة." : "Failed to deploy packs."),
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        isAr
          ? "معالج التجهيز السريع للأقسام"
          : "Department Starter Packs Wizard"
      }
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label={isAr ? "إغلاق المعالج" : "Close wizard"}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs cursor-pointer"
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-indigo-50/80 via-white to-purple-50/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Rocket className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {isAr
                  ? "معالج التجهيز السريع — حزم الأقسام الجاهزة"
                  : "1-Click Company Setup — Department Starter Packs"}
              </h2>
              <p className="text-xs text-slate-500">
                {isAr
                  ? "فعّل الأقسام والأدوار والنماذج وسلاسل الاعتماد وتنبيهات BI بضغطة واحدة (آمن تماماً ولا يستبدل بياناتك المخصصة)."
                  : "Provision departments, roles, bilingual forms, conditional approvals & BI alerts in 1 click (100% idempotent — never overwrites existing items)."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {resultMsg && (
            <div
              className={`px-4 py-3 rounded-2xl text-xs font-bold border ${
                resultMsg.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {resultMsg.text}
            </div>
          )}

          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs font-extrabold text-slate-700">
              {isAr
                ? `اختر حزم الأقسام المراد تفعيلها (${selected.length} من 4)`
                : `Select Department Packs to Deploy (${selected.length} of 4)`}
            </span>
            <button
              type="button"
              onClick={selectAll}
              className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
            >
              {isAr ? "تحديد جميع الحزم (4)" : "Select All Packs (4)"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PACK_CARDS.map((pack) => {
              const Icon = pack.icon;
              const isSelected = selected.includes(pack.id);
              const isAlreadyInstalled = existingSet.has(pack.deptCode);
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => togglePack(pack.id)}
                  className={`text-start p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col gap-3 ${
                    isSelected
                      ? "border-indigo-600 bg-indigo-50/40 shadow-xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${pack.accent}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900">
                          {isAr ? pack.nameAr : pack.nameEn}
                        </div>
                        {isAlreadyInstalled && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full mt-0.5">
                            <CheckCircle2 className="w-3 h-3" />
                            {isAr ? "القسم مفعّل مسبقاً" : "Already Installed"}
                          </span>
                        )}
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        isSelected
                          ? "bg-indigo-600 border-indigo-600 text-white"
                          : "border-slate-300"
                      }`}
                    >
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {isAr ? pack.descAr : pack.descEn}
                  </p>

                  <ul className="space-y-1 text-[11px] text-slate-500">
                    {(isAr ? pack.itemsAr : pack.itemsEn).map((line) => (
                      <li key={line} className="flex items-start gap-1.5">
                        <Sparkles className="w-3 h-3 text-indigo-500 shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>

          {/* Deployment Options */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-5 text-xs font-bold text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={publishProcedures}
                onChange={(e) => setPublishProcedures(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>
                {isAr
                  ? "نشر الإجراءات فوراً للاستخدام"
                  : "Publish procedures immediately"}
              </span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeBiAlerts}
                onChange={(e) => setIncludeBiAlerts(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>
                {isAr
                  ? "تفعيل قواعد تنبيهات BI الاستباقية"
                  : "Include proactive BI KPI alert rules"}
              </span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAnnouncements}
                onChange={(e) => setIncludeAnnouncements(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>
                {isAr
                  ? "إضافة التعميمات الترحيبية ومعايير العمل"
                  : "Include onboarding circulars & SOPs"}
              </span>
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            {isAr ? "إغلاق" : "Close"}
          </button>
          <button
            type="button"
            disabled={deploying || selected.length === 0}
            onClick={() => void handleDeploy()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-xs cursor-pointer"
          >
            {deploying ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Rocket className="w-4 h-4" />
            )}
            <span>
              {isAr
                ? `تفعيل الحزم المختارة (${selected.length})`
                : `Deploy Selected Packs (${selected.length})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

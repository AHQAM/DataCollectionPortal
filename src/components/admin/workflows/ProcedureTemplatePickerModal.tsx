import React, { useMemo, useState } from "react";
import {
  X,
  Sparkles,
  SlidersHorizontal,
  Zap,
  BadgeCheck,
  Search,
} from "lucide-react";
import {
  ProcedureTemplate,
  STARTER_PROCEDURE_TEMPLATES,
} from "./procedureTemplates";

interface ProcedureTemplatePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  onCustomizeTemplate: (template: ProcedureTemplate) => void;
  onQuickCreateTemplate: (template: ProcedureTemplate) => Promise<void>;
}

const CATEGORIES = [
  "ALL",
  "COMPANY",
  "Sales",
  "HR",
  "Merchandising",
  "IT",
  "Operations",
] as const;

export const ProcedureTemplatePickerModal: React.FC<
  ProcedureTemplatePickerModalProps
> = ({ isOpen, onClose, lang, onCustomizeTemplate, onQuickCreateTemplate }) => {
  const isAr = lang === "ar";
  const [category, setCategory] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [creatingId, setCreatingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STARTER_PROCEDURE_TEMPLATES.filter((t) => {
      const catMatch =
        category === "ALL"
          ? true
          : category === "COMPANY"
            ? Boolean(t.isCompanyOfficial)
            : t.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        t.titleAr.toLowerCase().includes(q) ||
        t.titleEn.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        (t.formRef || "").toLowerCase().includes(q) ||
        t.descriptionAr.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  if (!isOpen) return null;

  const handleQuickCreate = async (tpl: ProcedureTemplate) => {
    setCreatingId(tpl.templateId);
    try {
      await onQuickCreateTemplate(tpl);
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-3xl rounded-2xl p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-700" />
              <span>
                {isAr
                  ? "مكتبة قوالب إجراءات الشركة الجاهزة"
                  : "Company Starter Procedure Templates"}
              </span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {isAr
                ? "اختر قالباً جاهزاً لتخصيصه بالكامل أو إضافته كمسودة بنقرة واحدة."
                : "Pick a ready-made department template to customize in the builder or import as a draft in one click."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Pills & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1 rounded-xl text-xs font-bold border cursor-pointer ${
                  category === cat
                    ? cat === "COMPANY"
                      ? "bg-[#0F4285] text-white border-[#0F4285]"
                      : "bg-purple-900 text-white border-purple-900"
                    : cat === "COMPANY"
                      ? "bg-blue-50 text-[#0F4285] border-blue-200 hover:border-[#0F4285]"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:border-purple-300"
                }`}
              >
                {cat === "ALL"
                  ? isAr
                    ? "الكل"
                    : "All"
                  : cat === "COMPANY"
                    ? isAr
                      ? "نماذج الشركة المعتمدة"
                      : "Company Official"
                    : cat}
              </button>
            ))}
          </div>
          <div className="relative sm:w-52 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isAr ? "بحث في القوالب..." : "Search templates..."}
              className="w-full h-8 ps-8 pe-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-purple-400"
            />
          </div>
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((tpl) => (
            <div
              key={tpl.templateId}
              className={`border rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all ${
                tpl.isCompanyOfficial
                  ? "border-blue-200 bg-gradient-to-br from-blue-50/40 via-white to-white hover:border-[#0F4285]"
                  : "border-slate-200 hover:border-purple-300"
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] font-extrabold text-purple-800 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-lg">
                      {tpl.code}
                    </span>
                    {tpl.isCompanyOfficial && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#0F4285] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-lg">
                        <BadgeCheck className="w-3 h-3" />
                        {isAr ? "نموذج الشركة" : "Company Form"}
                      </span>
                    )}
                    {tpl.formRef && (
                      <span className="font-mono text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                        {tpl.formRef}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-slate-500">
                    {tpl.category}
                  </span>
                </div>
                <h3 className="font-extrabold text-xs text-slate-900">
                  {isAr ? tpl.titleAr : tpl.titleEn}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isAr ? tpl.descriptionAr : tpl.descriptionEn}
                </p>
                <div className="text-[10px] font-bold text-slate-400">
                  {isAr
                    ? `${tpl.fields.length} حقل • ${tpl.approvalSteps.length} مراحل اعتماد`
                    : `${tpl.fields.length} fields • ${tpl.approvalSteps.length} approval steps`}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onCustomizeTemplate(tpl)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-900 hover:bg-purple-950 text-white text-[11px] font-extrabold cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{isAr ? "تخصيص في البناء" : "Customize"}</span>
                </button>
                <button
                  type="button"
                  disabled={creatingId === tpl.templateId}
                  onClick={() => handleQuickCreate(tpl)}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>
                    {creatingId === tpl.templateId
                      ? isAr
                        ? "جاري..."
                        : "..."
                      : isAr
                        ? "إنشاء سريع"
                        : "Quick Draft"}
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

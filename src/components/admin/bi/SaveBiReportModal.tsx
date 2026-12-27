import React, { useState, useEffect } from "react";
import { X, BookmarkPlus } from "lucide-react";
import { BiReportVisibility } from "../../../types";

interface SaveBiReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  canShareCompany: boolean;
  onSave: (payload: {
    titleAr: string;
    titleEn: string;
    descriptionAr: string;
    visibility: BiReportVisibility;
  }) => Promise<void>;
}

export const SaveBiReportModal: React.FC<SaveBiReportModalProps> = ({
  isOpen,
  onClose,
  lang,
  canShareCompany,
  onSave,
}) => {
  const isAr = lang === "ar";
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [descriptionAr, setDescriptionAr] = useState("");
  const [visibility, setVisibility] = useState<BiReportVisibility>("PRIVATE");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTitleAr("");
    setTitleEn("");
    setDescriptionAr("");
    setVisibility("PRIVATE");
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleAr.trim()) return;
    setSaving(true);
    try {
      await onSave({
        titleAr: titleAr.trim(),
        titleEn: titleEn.trim() || titleAr.trim(),
        descriptionAr: descriptionAr.trim(),
        visibility,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <BookmarkPlus className="w-4 h-4 text-purple-700" />
            <span>
              {isAr ? "حفظ التقرير التحليلي" : "Save Configurable BI Report"}
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label
              htmlFor="bi-rep-title-ar"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "عنوان التقرير (عربي) *" : "Report Title (AR) *"}
            </label>
            <input
              id="bi-rep-title-ar"
              type="text"
              required
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              placeholder={
                isAr
                  ? "مثال: تقرير توافر الأصناف بالفروع"
                  : "e.g. Branch Stock Availability"
              }
              className="w-full h-9 px-3 rounded-xl border border-slate-300"
            />
          </div>

          <div>
            <label
              htmlFor="bi-rep-title-en"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "عنوان التقرير (إنجليزي)" : "Report Title (EN)"}
            </label>
            <input
              id="bi-rep-title-en"
              type="text"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="e.g. Monthly Merchandising Summary"
              className="w-full h-9 px-3 rounded-xl border border-slate-300"
            />
          </div>

          <div>
            <label
              htmlFor="bi-rep-desc"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "وصف مختصر" : "Description"}
            </label>
            <input
              id="bi-rep-desc"
              type="text"
              value={descriptionAr}
              onChange={(e) => setDescriptionAr(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-slate-300"
            />
          </div>

          <div>
            <label
              htmlFor="bi-rep-vis"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "نطاق المشاركة" : "Sharing Visibility"}
            </label>
            <select
              id="bi-rep-vis"
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as BiReportVisibility)
              }
              className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white font-bold"
            >
              <option value="PRIVATE">
                {isAr ? "خاص بي فقط" : "Private (Only Me)"}
              </option>
              <option value="DEPARTMENT">
                {isAr ? "مشترك مع قسمي" : "Shared with My Department"}
              </option>
              {canShareCompany && (
                <option value="COMPANY">
                  {isAr ? "عام على مستوى الشركة" : "Company-Wide"}
                </option>
              )}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              {isAr ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-purple-900 hover:bg-purple-950 text-white font-extrabold disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? isAr
                  ? "جاري الحفظ..."
                  : "Saving..."
                : isAr
                  ? "حفظ التقرير"
                  : "Save Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

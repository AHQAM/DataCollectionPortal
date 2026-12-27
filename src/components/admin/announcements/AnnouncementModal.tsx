import React, { useEffect, useState } from "react";
import { X, Megaphone, Paperclip, Shield } from "lucide-react";
import {
  AnnouncementCategory,
  AnnouncementPriority,
  CompanyAnnouncement,
  CustomRole,
  Department,
  ProcedureVisibility,
} from "../../../types";
import { uploadWorkflowAttachment } from "../../../utils/workflowStorage";

interface AnnouncementModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  currentUserId: string;
  editing: CompanyAnnouncement | null;
  departments: Department[];
  roles: CustomRole[];
  onSave: (payload: {
    announcementId?: string;
    titleAr: string;
    titleEn: string;
    bodyAr: string;
    bodyEn: string;
    category: AnnouncementCategory;
    priority: AnnouncementPriority;
    isPinned: boolean;
    requireAcknowledgement: boolean;
    attachmentUrl: string | null;
    attachmentName: string | null;
    visibility: ProcedureVisibility;
    expiresAt: string | null;
  }) => Promise<void>;
}

const CATEGORIES: Array<{
  value: AnnouncementCategory;
  labelAr: string;
  labelEn: string;
}> = [
  { value: "GENERAL", labelAr: "عام للشركة", labelEn: "General Company" },
  { value: "HR", labelAr: "الموارد البشرية", labelEn: "HR & Policies" },
  { value: "SALES", labelAr: "المبيعات", labelEn: "Sales" },
  {
    value: "MERCHANDISING",
    labelAr: "الترويج والميرشندايزنج",
    labelEn: "Merchandising",
  },
  { value: "OPERATIONS", labelAr: "العمليات", labelEn: "Operations" },
  { value: "IT", labelAr: "تقنية المعلومات", labelEn: "IT & Systems" },
];

export const AnnouncementModal: React.FC<AnnouncementModalProps> = ({
  isOpen,
  onClose,
  lang,
  currentUserId,
  editing,
  departments,
  roles,
  onSave,
}) => {
  const isAr = lang === "ar";
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [bodyAr, setBodyAr] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [category, setCategory] = useState<AnnouncementCategory>("GENERAL");
  const [priority, setPriority] = useState<AnnouncementPriority>("IMPORTANT");
  const [isPinned, setIsPinned] = useState(false);
  const [requireAcknowledgement, setRequireAcknowledgement] = useState(true);
  const [expiresDate, setExpiresDate] = useState("");
  const [departmentIds, setDepartmentIds] = useState<string[]>([]);
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editing) {
      setTitleAr(editing.titleAr);
      setTitleEn(editing.titleEn || "");
      setBodyAr(editing.bodyAr);
      setBodyEn(editing.bodyEn || "");
      setCategory(editing.category);
      setPriority(editing.priority);
      setIsPinned(editing.isPinned);
      setRequireAcknowledgement(editing.requireAcknowledgement);
      setExpiresDate(editing.expiresAt ? editing.expiresAt.slice(0, 10) : "");
      setDepartmentIds(editing.visibility?.departmentIds || []);
      setRoleIds(editing.visibility?.roleIds || []);
      setAttachmentUrl(editing.attachmentUrl || null);
      setAttachmentName(editing.attachmentName || null);
    } else {
      setTitleAr("");
      setTitleEn("");
      setBodyAr("");
      setBodyEn("");
      setCategory("GENERAL");
      setPriority("IMPORTANT");
      setIsPinned(false);
      setRequireAcknowledgement(true);
      setExpiresDate("");
      setDepartmentIds([]);
      setRoleIds([]);
      setAttachmentUrl(null);
      setAttachmentName(null);
    }
  }, [isOpen, editing]);

  if (!isOpen) return null;

  const toggleId = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUserId) return;
    setUploading(true);
    try {
      const uploaded = await uploadWorkflowAttachment(currentUserId, file);
      setAttachmentUrl(uploaded.url);
      setAttachmentName(uploaded.name);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleAr.trim() || !bodyAr.trim()) return;
    setSaving(true);
    try {
      await onSave({
        announcementId: editing?.announcementId,
        titleAr: titleAr.trim(),
        titleEn: titleEn.trim() || titleAr.trim(),
        bodyAr: bodyAr.trim(),
        bodyEn: bodyEn.trim() || bodyAr.trim(),
        category,
        priority,
        isPinned,
        requireAcknowledgement,
        attachmentUrl,
        attachmentName,
        visibility: {
          departmentIds,
          branchIds: editing?.visibility?.branchIds || [],
          roleIds,
        },
        expiresAt: expiresDate
          ? new Date(`${expiresDate}T23:59:59.000Z`).toISOString()
          : null,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl rounded-2xl p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-purple-700" />
            <span>
              {editing
                ? isAr
                  ? "تعديل التعميم / السياسة"
                  : "Edit Announcement / Policy"
                : isAr
                  ? "إنشاء تعميم أو سياسة داخلية"
                  : "Create Company Announcement"}
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ann-title-ar"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "العنوان (عربي) *" : "Title (Arabic) *"}
              </label>
              <input
                id="ann-title-ar"
                type="text"
                required
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label
                htmlFor="ann-title-en"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "العنوان (إنجليزي)" : "Title (English)"}
              </label>
              <input
                id="ann-title-en"
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label
                htmlFor="ann-category"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "التصنيف" : "Category"}
              </label>
              <select
                id="ann-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as AnnouncementCategory)
                }
                className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white font-bold"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {isAr ? c.labelAr : c.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ann-priority"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "الأولوية" : "Priority"}
              </label>
              <select
                id="ann-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as AnnouncementPriority)
                }
                className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white font-bold"
              >
                <option value="INFO">
                  {isAr ? "معلومة عامة" : "Informational"}
                </option>
                <option value="IMPORTANT">
                  {isAr ? "مهم (إشعار فوري)" : "Important (Push Notify)"}
                </option>
                <option value="URGENT">
                  {isAr ? "عاجل جداً (تنبيه رئيسي)" : "Urgent (Banner + Push)"}
                </option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ann-body-ar"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "المحتوى (عربي) *" : "Body (Arabic) *"}
              </label>
              <textarea
                id="ann-body-ar"
                rows={4}
                required
                value={bodyAr}
                onChange={(e) => setBodyAr(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label
                htmlFor="ann-body-en"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "المحتوى (إنجليزي)" : "Body (English)"}
              </label>
              <textarea
                id="ann-body-en"
                rows={4}
                value={bodyEn}
                onChange={(e) => setBodyEn(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center bg-slate-50 p-3 rounded-xl border border-slate-200">
            <label
              htmlFor="ann-pinned"
              className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer"
            >
              <input
                id="ann-pinned"
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="rounded border-slate-300 text-purple-700"
              />
              <span>{isAr ? "تثبيت في الأعلى" : "Pin to Top"}</span>
            </label>

            <label
              htmlFor="ann-require-ack"
              className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer"
            >
              <input
                id="ann-require-ack"
                type="checkbox"
                checked={requireAcknowledgement}
                onChange={(e) => setRequireAcknowledgement(e.target.checked)}
                className="rounded border-slate-300 text-purple-700"
              />
              <span>
                {isAr ? "يتطلب إقرار قراءة" : "Require Read Acknowledgement"}
              </span>
            </label>

            <div>
              <label
                htmlFor="ann-expires"
                className="block text-[11px] font-bold text-slate-500 mb-0.5"
              >
                {isAr ? "تاريخ الانتهاء (اختياري)" : "Expires On (optional)"}
              </label>
              <input
                id="ann-expires"
                type="date"
                value={expiresDate}
                onChange={(e) => setExpiresDate(e.target.value)}
                className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white"
              />
            </div>
          </div>

          {/* Optional Attachment */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center gap-2 text-slate-700 font-bold">
              <Paperclip className="w-4 h-4 text-purple-700" />
              <span>
                {attachmentName
                  ? attachmentName
                  : isAr
                    ? "مرفق اختياري (PDF / صورة سياسة)"
                    : "Optional Attachment (PDF / Policy Image)"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {attachmentUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setAttachmentUrl(null);
                    setAttachmentName(null);
                  }}
                  className="text-rose-600 font-bold hover:underline cursor-pointer"
                >
                  {isAr ? "إزالة" : "Remove"}
                </button>
              )}
              <label className="px-3 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-900 font-bold cursor-pointer">
                <span>
                  {uploading
                    ? isAr
                      ? "جاري الرفع..."
                      : "Uploading..."
                    : isAr
                      ? "رفع ملف"
                      : "Upload File"}
                </span>
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={handleFileChange}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Targeting Scope */}
          {(departments.length > 0 || roles.length > 0) && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center gap-1.5 font-extrabold text-slate-700">
                <Shield className="w-3.5 h-3.5 text-purple-700" />
                <span>
                  {isAr
                    ? "الفئة المستهدفة (اتركها فارغة للتعميم على جميع موظفي الشركة)"
                    : "Target Audience (leave empty for all company employees)"}
                </span>
              </div>

              {departments.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {departments
                    .filter((d) => d.isActive)
                    .map((d) => {
                      const active = departmentIds.includes(d.departmentId);
                      return (
                        <button
                          key={d.departmentId}
                          type="button"
                          onClick={() =>
                            setDepartmentIds((prev) =>
                              toggleId(prev, d.departmentId),
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            active
                              ? "bg-purple-900 text-white border-purple-900"
                              : "bg-white text-slate-600 border-slate-200"
                          }`}
                        >
                          {isAr ? d.nameAr : d.nameEn || d.nameAr}
                        </button>
                      );
                    })}
                </div>
              )}

              {roles.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {roles
                    .filter((r) => r.isActive)
                    .map((r) => {
                      const active = roleIds.includes(r.roleId);
                      return (
                        <button
                          key={r.roleId}
                          type="button"
                          onClick={() =>
                            setRoleIds((prev) => toggleId(prev, r.roleId))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            active
                              ? "bg-indigo-900 text-white border-indigo-900"
                              : "bg-white text-slate-600 border-slate-200"
                          }`}
                        >
                          {isAr ? r.nameAr : r.nameEn || r.nameAr}
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          )}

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
              disabled={saving || uploading}
              className="px-5 py-2 rounded-xl bg-purple-900 text-white font-bold hover:bg-purple-950 disabled:opacity-50 cursor-pointer"
            >
              {saving
                ? isAr
                  ? "جاري الحفظ..."
                  : "Saving..."
                : isAr
                  ? "حفظ التعميم"
                  : "Save Announcement"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

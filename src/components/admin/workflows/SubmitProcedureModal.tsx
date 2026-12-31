import React, { useState, useEffect } from "react";
import { X, Send, Paperclip, Trash2, UploadCloud } from "lucide-react";
import {
  ProcedureDefinition,
  WorkflowAttachment,
  WorkflowInstance,
} from "../../../types";
import { uploadWorkflowAttachment } from "../../../utils/workflowStorage";

interface SubmitProcedureModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  currentUserId?: string;
  procedure: ProcedureDefinition | null;
  resubmitInstance?: WorkflowInstance | null;
  onSubmit: (payload: {
    formData: Record<string, unknown>;
    comment: string;
    attachments: WorkflowAttachment[];
  }) => Promise<void>;
}

export const SubmitProcedureModal: React.FC<SubmitProcedureModalProps> = ({
  isOpen,
  onClose,
  lang,
  currentUserId = "",
  procedure,
  resubmitInstance = null,
  onSubmit,
}) => {
  const isAr = lang === "ar";
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [attachments, setAttachments] = useState<WorkflowAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fields = resubmitInstance
    ? resubmitInstance.fieldsSnapshot
    : procedure?.fields || [];
  const title = resubmitInstance
    ? isAr
      ? resubmitInstance.procedureTitleAr
      : resubmitInstance.procedureTitleEn
    : procedure
      ? isAr
        ? procedure.titleAr
        : procedure.titleEn || procedure.titleAr
      : "";

  useEffect(() => {
    if (!isOpen) return;
    if (resubmitInstance) {
      setFormData({ ...(resubmitInstance.formData || {}) });
      setAttachments([...(resubmitInstance.attachments || [])]);
    } else {
      setFormData({});
      setAttachments([]);
    }
    setUploadError(null);
    setComment("");
  }, [isOpen, resubmitInstance, procedure]);

  if (!isOpen || (!procedure && !resubmitInstance)) return null;

  const setFieldValue = (key: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0 || !currentUserId) return;
    setUploadError(null);
    setUploading(true);
    try {
      const uploaded: WorkflowAttachment[] = [];
      for (const file of Array.from(fileList).slice(0, 5)) {
        const meta = await uploadWorkflowAttachment(currentUserId, file);
        uploaded.push(meta);
      }
      setAttachments((prev) => [...prev, ...uploaded].slice(0, 10));
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : isAr
            ? "فشل رفع الملف."
            : "Failed to upload file.",
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({ formData, comment: comment.trim(), attachments });
    } finally {
      setSubmitting(false);
    }
  };

  const useTwoCols = fields.length >= 6;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div
        className={`bg-white w-full ${useTwoCols ? "max-w-2xl" : "max-w-xl"} rounded-2xl p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto`}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div>
            <h2 className="font-extrabold text-sm text-slate-900">
              {resubmitInstance
                ? isAr
                  ? `تعديل وإعادة إرسال: ${title}`
                  : `Edit & Resubmit: ${title}`
                : title}
            </h2>
            {resubmitInstance && (
              <div className="text-[11px] font-mono text-purple-700 mt-0.5">
                {resubmitInstance.referenceNo}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div
            className={
              useTwoCols
                ? "grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                : "space-y-4"
            }
          >
            {fields.map((field) => {
              const val = formData[field.fieldKey];
              const inputId = `wf-field-${field.fieldKey}`;
              const label = isAr
                ? field.labelAr
                : field.labelEn || field.labelAr;
              const placeholder = isAr
                ? field.placeholderAr || field.placeholderEn
                : field.placeholderEn || field.placeholderAr;
              const helpText = isAr
                ? field.helpTextAr || field.helpTextEn
                : field.helpTextEn || field.helpTextAr;

              return (
                <div
                  key={field.fieldKey}
                  className={
                    useTwoCols && field.fieldType === "textarea"
                      ? "sm:col-span-2"
                      : ""
                  }
                >
                  <label
                    htmlFor={inputId}
                    className="block font-bold text-slate-700 mb-1"
                  >
                    {label}
                    {field.isRequired && (
                      <span className="text-rose-600 ms-1">*</span>
                    )}
                  </label>

                  {field.fieldType === "textarea" ? (
                    <textarea
                      id={inputId}
                      required={field.isRequired}
                      rows={3}
                      placeholder={placeholder}
                      value={String(val ?? "")}
                      onChange={(e) =>
                        setFieldValue(field.fieldKey, e.target.value)
                      }
                      className="w-full p-3 rounded-xl border border-slate-300"
                    />
                  ) : field.fieldType === "select" ? (
                    <select
                      id={inputId}
                      required={field.isRequired}
                      value={String(val ?? "")}
                      onChange={(e) =>
                        setFieldValue(field.fieldKey, e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white"
                    >
                      <option value="">
                        {isAr ? "— اختر —" : "— Select —"}
                      </option>
                      {(field.options || []).map((opt) => (
                        <option key={opt.id} value={opt.value}>
                          {isAr ? opt.labelAr : opt.labelEn || opt.labelAr}
                        </option>
                      ))}
                    </select>
                  ) : field.fieldType === "yes_no" ? (
                    <select
                      id={inputId}
                      required={field.isRequired}
                      value={String(val ?? "")}
                      onChange={(e) =>
                        setFieldValue(field.fieldKey, e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white"
                    >
                      <option value="">
                        {isAr ? "— اختر —" : "— Select —"}
                      </option>
                      <option value="Yes">{isAr ? "نعم" : "Yes"}</option>
                      <option value="No">{isAr ? "لا" : "No"}</option>
                    </select>
                  ) : field.fieldType === "rating" ? (
                    <select
                      id={inputId}
                      required={field.isRequired}
                      value={String(val ?? "")}
                      onChange={(e) =>
                        setFieldValue(field.fieldKey, Number(e.target.value))
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white"
                    >
                      <option value="">
                        {isAr ? "— تقييم (1 إلى 5) —" : "— Rating (1-5) —"}
                      </option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} / 5
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={inputId}
                      type={
                        field.fieldType === "date"
                          ? "date"
                          : field.fieldType === "integer" ||
                              field.fieldType === "decimal" ||
                              field.fieldType === "currency"
                            ? "number"
                            : "text"
                      }
                      step={
                        field.fieldType === "decimal" ||
                        field.fieldType === "currency"
                          ? "0.01"
                          : undefined
                      }
                      required={field.isRequired}
                      placeholder={placeholder}
                      value={String(val ?? "")}
                      onChange={(e) =>
                        setFieldValue(field.fieldKey, e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-300"
                    />
                  )}
                  {helpText && (
                    <p className="text-[10px] text-slate-400 mt-1">
                      {helpText}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div>
            <label
              htmlFor="wf-submit-files"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr
                ? "مرفقات داعمة (صور / PDF / Excel — اختياري)"
                : "Supporting Attachments (Images / PDF / Excel — Optional)"}
            </label>
            <div className="flex items-center gap-2">
              <label
                htmlFor="wf-submit-files"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-purple-300 bg-purple-50/50 hover:bg-purple-50 text-purple-900 font-bold cursor-pointer"
              >
                <UploadCloud className="w-4 h-4 text-purple-700" />
                <span>
                  {uploading
                    ? isAr
                      ? "جاري الرفع..."
                      : "Uploading..."
                    : isAr
                      ? "إرفاق ملف أو صورة"
                      : "Attach File or Photo"}
                </span>
              </label>
              <input
                id="wf-submit-files"
                type="file"
                multiple
                accept="image/*,application/pdf,.csv,.xls,.xlsx"
                disabled={uploading || !currentUserId}
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            {uploadError && (
              <p className="text-[11px] font-bold text-rose-700 mt-1">
                {uploadError}
              </p>
            )}
            {attachments.length > 0 && (
              <ul className="mt-2 space-y-1">
                {attachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate font-bold text-slate-700">
                      <Paperclip className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                      <span className="truncate">{att.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) =>
                          prev.filter((a) => a.id !== att.id),
                        )
                      }
                      aria-label={isAr ? "إزالة المرفق" : "Remove attachment"}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <label
              htmlFor="wf-submit-comment"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "ملاحظة إضافية (اختياري)" : "Additional Note (Optional)"}
            </label>
            <input
              id="wf-submit-comment"
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300"
            />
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
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-purple-700 text-white font-bold hover:bg-purple-800 inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {submitting
                  ? isAr
                    ? "جاري الإرسال..."
                    : "Submitting..."
                  : resubmitInstance
                    ? isAr
                      ? "إعادة الإرسال للاعتماد"
                      : "Resubmit for Approval"
                    : isAr
                      ? "إرسال الطلب"
                      : "Submit Request"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

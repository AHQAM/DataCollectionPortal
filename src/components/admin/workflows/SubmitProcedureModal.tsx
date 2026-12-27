import React, { useState, useEffect } from "react";
import { X, Send } from "lucide-react";
import { ProcedureDefinition, WorkflowInstance } from "../../../types";

interface SubmitProcedureModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  procedure: ProcedureDefinition | null;
  resubmitInstance?: WorkflowInstance | null;
  onSubmit: (payload: {
    formData: Record<string, unknown>;
    comment: string;
  }) => Promise<void>;
}

export const SubmitProcedureModal: React.FC<SubmitProcedureModalProps> = ({
  isOpen,
  onClose,
  lang,
  procedure,
  resubmitInstance = null,
  onSubmit,
}) => {
  const isAr = lang === "ar";
  const [formData, setFormData] = useState<Record<string, unknown>>({});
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
    } else {
      setFormData({});
    }
    setComment("");
  }, [isOpen, resubmitInstance, procedure]);

  if (!isOpen || (!procedure && !resubmitInstance)) return null;

  const setFieldValue = (key: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({ formData, comment: comment.trim() });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-xl rounded-2xl p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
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
          {fields.map((field) => {
            const val = formData[field.fieldKey];
            const inputId = `wf-field-${field.fieldKey}`;
            const label = isAr ? field.labelAr : field.labelEn || field.labelAr;

            return (
              <div key={field.fieldKey}>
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
                    <option value="">{isAr ? "— اختر —" : "— Select —"}</option>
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
                    <option value="">{isAr ? "— اختر —" : "— Select —"}</option>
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
                    value={String(val ?? "")}
                    onChange={(e) =>
                      setFieldValue(field.fieldKey, e.target.value)
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300"
                  />
                )}
              </div>
            );
          })}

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

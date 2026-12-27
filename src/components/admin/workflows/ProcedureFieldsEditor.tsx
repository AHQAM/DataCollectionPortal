import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { ProcedureField } from "../../../types";
import { PROCEDURE_FIELD_TYPES } from "./workflowConstants";

interface ProcedureFieldsEditorProps {
  lang: "ar" | "en";
  fields: ProcedureField[];
  onAddField: () => void;
  onUpdateField: (idx: number, patch: Partial<ProcedureField>) => void;
  onRemoveField: (idx: number) => void;
}

export const ProcedureFieldsEditor: React.FC<ProcedureFieldsEditorProps> = ({
  lang,
  fields,
  onAddField,
  onUpdateField,
  onRemoveField,
}) => {
  const isAr = lang === "ar";

  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
      <div className="flex items-center justify-between">
        <div className="font-extrabold text-slate-800">
          {isAr
            ? `حقول النموذج الديناميكي (${fields.length})`
            : `Dynamic Form Fields (${fields.length})`}
        </div>
        <button
          type="button"
          onClick={onAddField}
          className="px-3 py-1.5 rounded-lg bg-purple-700 text-white font-bold inline-flex items-center gap-1 hover:bg-purple-800 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isAr ? "إضافة حقل" : "Add Field"}</span>
        </button>
      </div>

      <div className="space-y-2">
        {fields.map((field, idx) => (
          <div
            key={`field-row-${idx}`}
            className="bg-white p-3 rounded-xl border border-slate-200 space-y-2"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                aria-label={
                  isAr ? `مفتاح الحقل ${idx + 1}` : `Field ${idx + 1} key`
                }
                value={field.fieldKey}
                onChange={(e) =>
                  onUpdateField(idx, { fieldKey: e.target.value })
                }
                placeholder="field_key"
                className="h-8 px-2.5 rounded-lg border border-slate-300 font-mono text-[11px]"
              />
              <input
                type="text"
                aria-label={
                  isAr
                    ? `التسمية العربية ${idx + 1}`
                    : `Field ${idx + 1} Arabic label`
                }
                value={field.labelAr}
                onChange={(e) =>
                  onUpdateField(idx, { labelAr: e.target.value })
                }
                placeholder={isAr ? "التسمية (عربي)" : "Label AR"}
                className="h-8 px-2.5 rounded-lg border border-slate-300"
              />
              <input
                type="text"
                aria-label={
                  isAr
                    ? `التسمية الإنجليزية ${idx + 1}`
                    : `Field ${idx + 1} English label`
                }
                value={field.labelEn}
                onChange={(e) =>
                  onUpdateField(idx, { labelEn: e.target.value })
                }
                placeholder={isAr ? "التسمية (إنجليزي)" : "Label EN"}
                className="h-8 px-2.5 rounded-lg border border-slate-300"
              />
              <div className="flex items-center gap-1.5">
                <select
                  aria-label={
                    isAr ? `نوع الحقل ${idx + 1}` : `Field ${idx + 1} type`
                  }
                  value={field.fieldType}
                  onChange={(e) =>
                    onUpdateField(idx, { fieldType: e.target.value })
                  }
                  className="flex-1 h-8 px-2 rounded-lg border border-slate-300 bg-white"
                >
                  {PROCEDURE_FIELD_TYPES.map((ft) => (
                    <option key={ft.value} value={ft.value}>
                      {isAr ? ft.labelAr : ft.labelEn}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onRemoveField(idx)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  aria-label={isAr ? "حذف الحقل" : "Remove field"}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={`field-req-${idx}`}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer"
              >
                <input
                  id={`field-req-${idx}`}
                  type="checkbox"
                  checked={field.isRequired}
                  onChange={(e) =>
                    onUpdateField(idx, { isRequired: e.target.checked })
                  }
                  className="rounded border-slate-300 text-purple-700"
                />
                <span>{isAr ? "حقل إلزامي" : "Required"}</span>
              </label>

              {field.fieldType === "select" && (
                <input
                  type="text"
                  aria-label={
                    isAr ? "خيارات القائمة المنسدلة" : "Dropdown options"
                  }
                  value={(field.options || []).map((o) => o.labelAr).join(", ")}
                  onChange={(e) => {
                    const opts = e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((label, oIdx) => ({
                        id: `opt_${oIdx}`,
                        labelAr: label,
                        labelEn: label,
                        value: label,
                      }));
                    onUpdateField(idx, { options: opts });
                  }}
                  placeholder={
                    isAr
                      ? "خيارات مفصولة بفاصلة: خيار 1, خيار 2"
                      : "Comma-separated options: Opt 1, Opt 2"
                  }
                  className="flex-1 min-w-[200px] h-8 px-2.5 rounded-lg border border-slate-300 text-[11px]"
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

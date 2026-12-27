import React from "react";
import { GitBranch, Plus, Trash2 } from "lucide-react";
import {
  ConditionOperator,
  ProcedureField,
  StepConditionGroup,
  StepConditionRule,
} from "../../../types";
import { CONDITION_OPERATOR_OPTIONS } from "./workflowConstants";

interface StepConditionEditorProps {
  lang: "ar" | "en";
  stepIdx: number;
  fields: ProcedureField[];
  condition: StepConditionGroup | null | undefined;
  onChange: (next: StepConditionGroup | null) => void;
}

export const StepConditionEditor: React.FC<StepConditionEditorProps> = ({
  lang,
  stepIdx,
  fields,
  condition,
  onChange,
}) => {
  const isAr = lang === "ar";
  const selectableFields = fields.filter(
    (f) =>
      f.fieldType !== "static_heading" &&
      f.fieldType !== "static_instruction" &&
      f.fieldType !== "divider",
  );

  const rules = condition?.rules ?? [];
  const combinator = condition?.combinator ?? "ALL";

  const handleAddRule = () => {
    const defaultFieldKey = selectableFields[0]?.fieldKey || "amount";
    const nextRule: StepConditionRule = {
      fieldKey: defaultFieldKey,
      operator: "gt",
      value: "",
    };
    onChange({
      combinator,
      rules: [...rules, nextRule],
    });
  };

  const handleUpdateRule = (
    ruleIdx: number,
    patch: Partial<StepConditionRule>,
  ) => {
    const nextRules = rules.map((r, i) =>
      i === ruleIdx ? { ...r, ...patch } : r,
    );
    onChange({ combinator, rules: nextRules });
  };

  const handleRemoveRule = (ruleIdx: number) => {
    const nextRules = rules.filter((_, i) => i !== ruleIdx);
    onChange(nextRules.length > 0 ? { combinator, rules: nextRules } : null);
  };

  return (
    <div className="pt-2 border-t border-slate-100 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-800">
          <GitBranch className="w-3.5 h-3.5 text-indigo-600" />
          <span>
            {rules.length > 0
              ? isAr
                ? `شرط تنفيذ المرحلة (${rules.length})`
                : `Conditional Routing (${rules.length})`
              : isAr
                ? "تنفيذ دائم (بدون شرط)"
                : "Always runs (no condition)"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {rules.length > 1 && (
            <select
              aria-label={
                isAr
                  ? `منطق شروط المرحلة ${stepIdx + 1}`
                  : `Step ${stepIdx + 1} condition logic`
              }
              value={combinator}
              onChange={(e) =>
                onChange({
                  combinator: e.target.value === "ANY" ? "ANY" : "ALL",
                  rules,
                })
              }
              className="h-7 px-2 rounded-lg border border-indigo-200 bg-indigo-50 text-[10px] font-bold text-indigo-900"
            >
              <option value="ALL">
                {isAr ? "تحقق جميع الشروط (AND)" : "Match ALL (AND)"}
              </option>
              <option value="ANY">
                {isAr ? "تحقق أي شرط (OR)" : "Match ANY (OR)"}
              </option>
            </select>
          )}
          <button
            type="button"
            onClick={handleAddRule}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>{isAr ? "إضافة شرط" : "Add Condition"}</span>
          </button>
        </div>
      </div>

      {rules.length > 0 && (
        <div className="space-y-1.5">
          {rules.map((rule, rIdx) => (
            <div
              key={`cond-${stepIdx}-${rIdx}`}
              className="grid grid-cols-1 sm:grid-cols-[1.3fr_1fr_1fr_auto] gap-1.5 items-center bg-indigo-50/40 p-2 rounded-lg border border-indigo-100"
            >
              {selectableFields.length > 0 ? (
                <select
                  aria-label={isAr ? "الحقل الشرطي" : "Condition field"}
                  value={rule.fieldKey}
                  onChange={(e) =>
                    handleUpdateRule(rIdx, { fieldKey: e.target.value })
                  }
                  className="h-7 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-bold"
                >
                  {selectableFields.map((f) => (
                    <option key={f.fieldKey} value={f.fieldKey}>
                      {isAr ? f.labelAr : f.labelEn || f.labelAr} ({f.fieldKey})
                    </option>
                  ))}
                  {!selectableFields.some(
                    (f) => f.fieldKey === rule.fieldKey,
                  ) && <option value={rule.fieldKey}>{rule.fieldKey}</option>}
                </select>
              ) : (
                <input
                  type="text"
                  aria-label={isAr ? "مفتاح الحقل" : "Field key"}
                  value={rule.fieldKey}
                  onChange={(e) =>
                    handleUpdateRule(rIdx, { fieldKey: e.target.value })
                  }
                  placeholder="field_key"
                  className="h-7 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-mono"
                />
              )}

              <select
                aria-label={isAr ? "معامل المقارنة" : "Condition operator"}
                value={rule.operator}
                onChange={(e) =>
                  handleUpdateRule(rIdx, {
                    operator: e.target.value as ConditionOperator,
                  })
                }
                className="h-7 px-2 rounded-lg border border-slate-200 bg-white text-[11px] font-bold"
              >
                {CONDITION_OPERATOR_OPTIONS.map((op) => (
                  <option key={op.value} value={op.value}>
                    {isAr ? op.labelAr : op.labelEn}
                  </option>
                ))}
              </select>

              <input
                type="text"
                aria-label={isAr ? "قيمة الشرط" : "Condition value"}
                value={String(rule.value ?? "")}
                onChange={(e) =>
                  handleUpdateRule(rIdx, { value: e.target.value })
                }
                placeholder={isAr ? "القيمة (مثال: 5000)" : "Value (e.g. 5000)"}
                className="h-7 px-2 rounded-lg border border-slate-200 bg-white text-[11px]"
              />

              <button
                type="button"
                onClick={() => handleRemoveRule(rIdx)}
                aria-label={isAr ? "حذف الشرط" : "Remove condition"}
                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

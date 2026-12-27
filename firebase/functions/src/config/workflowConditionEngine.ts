import { HttpsError } from "./gen2";

export const VALID_CONDITION_OPERATORS = [
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "in",
  "contains",
] as const;

export type ConditionOperator = (typeof VALID_CONDITION_OPERATORS)[number];

export interface StepConditionRule {
  fieldKey: string;
  operator: ConditionOperator;
  value: string | number | boolean;
}

export interface StepConditionGroup {
  combinator: "ALL" | "ANY";
  rules: StepConditionRule[];
}

const MAX_RULES_PER_STEP = 10;

export function sanitizeStepCondition(raw: unknown): StepConditionGroup | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const src = raw as Record<string, unknown>;
  if (!Array.isArray(src.rules) || src.rules.length === 0) {
    return null;
  }
  if (src.rules.length > MAX_RULES_PER_STEP) {
    throw new HttpsError(
      "invalid-argument",
      `Maximum ${MAX_RULES_PER_STEP} condition rules allowed per approval step.`,
    );
  }

  const combinator: "ALL" | "ANY" = src.combinator === "ANY" ? "ANY" : "ALL";
  const cleanRules: StepConditionRule[] = [];

  for (const item of src.rules) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const r = item as Record<string, unknown>;
    const rawKey = typeof r.fieldKey === "string" ? r.fieldKey.trim() : "";
    const fieldKey = rawKey.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 64);
    if (!fieldKey) continue;

    const rawOp = typeof r.operator === "string" ? r.operator.trim() : "";
    if (!(VALID_CONDITION_OPERATORS as readonly string[]).includes(rawOp)) {
      throw new HttpsError(
        "invalid-argument",
        `Invalid condition operator: ${rawOp}`,
      );
    }

    let value: string | number | boolean;
    if (typeof r.value === "number" && Number.isFinite(r.value)) {
      value = r.value;
    } else if (typeof r.value === "boolean") {
      value = r.value;
    } else if (typeof r.value === "string") {
      value = r.value.trim().slice(0, 200);
    } else {
      value = "";
    }

    cleanRules.push({
      fieldKey,
      operator: rawOp as ConditionOperator,
      value,
    });
  }

  return cleanRules.length > 0 ? { combinator, rules: cleanRules } : null;
}

function toFiniteNumber(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim() !== "") {
    const parsed = Number(val.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function normalizeScalarString(val: unknown): string {
  if (val === undefined || val === null) return "";
  if (typeof val === "boolean") return val ? "true" : "false";
  return String(val).trim().toLowerCase();
}

export function evaluateConditionRule(
  rule: StepConditionRule,
  formData: Record<string, unknown>,
): boolean {
  const actual = formData[rule.fieldKey];
  const expected = rule.value;

  switch (rule.operator) {
    case "eq": {
      const aNum = toFiniteNumber(actual);
      const eNum = toFiniteNumber(expected);
      if (aNum !== null && eNum !== null) return aNum === eNum;
      return normalizeScalarString(actual) === normalizeScalarString(expected);
    }
    case "neq": {
      const aNum = toFiniteNumber(actual);
      const eNum = toFiniteNumber(expected);
      if (aNum !== null && eNum !== null) return aNum !== eNum;
      return normalizeScalarString(actual) !== normalizeScalarString(expected);
    }
    case "gt": {
      const aNum = toFiniteNumber(actual);
      const eNum = toFiniteNumber(expected);
      return aNum !== null && eNum !== null && aNum > eNum;
    }
    case "gte": {
      const aNum = toFiniteNumber(actual);
      const eNum = toFiniteNumber(expected);
      return aNum !== null && eNum !== null && aNum >= eNum;
    }
    case "lt": {
      const aNum = toFiniteNumber(actual);
      const eNum = toFiniteNumber(expected);
      return aNum !== null && eNum !== null && aNum < eNum;
    }
    case "lte": {
      const aNum = toFiniteNumber(actual);
      const eNum = toFiniteNumber(expected);
      return aNum !== null && eNum !== null && aNum <= eNum;
    }
    case "in": {
      const allowedList = String(expected)
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (Array.isArray(actual)) {
        return actual.some((v) =>
          allowedList.includes(normalizeScalarString(v)),
        );
      }
      return allowedList.includes(normalizeScalarString(actual));
    }
    case "contains": {
      const needle = normalizeScalarString(expected);
      if (!needle) return false;
      if (Array.isArray(actual)) {
        return actual.some((v) => normalizeScalarString(v).includes(needle));
      }
      return normalizeScalarString(actual).includes(needle);
    }
    default:
      return true;
  }
}

/**
 * Evaluates whether an approval step should execute given submitted formData.
 * Steps with no condition (or empty rules) always execute.
 */
export function evaluateStepCondition(
  condition: StepConditionGroup | null | undefined,
  formData: Record<string, unknown>,
): boolean {
  if (
    !condition ||
    !Array.isArray(condition.rules) ||
    condition.rules.length === 0
  ) {
    return true;
  }
  if (condition.combinator === "ANY") {
    return condition.rules.some((rule) =>
      evaluateConditionRule(rule, formData),
    );
  }
  return condition.rules.every((rule) => evaluateConditionRule(rule, formData));
}

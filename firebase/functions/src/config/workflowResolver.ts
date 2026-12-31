import { db } from "./db";
import { HttpsError } from "./gen2";
import { USER_ROLES } from "../roles";
import {
  StepConditionGroup,
  sanitizeStepCondition,
} from "./workflowConditionEngine";

export const VALID_APPROVER_TYPES = [
  "DIRECT_MANAGER",
  "DEPARTMENT_HEAD",
  "BRANCH_SUPERVISOR",
  "SPECIFIC_USER",
  "CUSTOM_ROLE",
] as const;

export type ApproverType = (typeof VALID_APPROVER_TYPES)[number];

export const VALID_ESCALATION_ACTIONS = [
  "NOTIFY_ONLY",
  "ESCALATE_TO_MANAGER",
  "ESCALATE_TO_DEPT_HEAD",
  "ESCALATE_TO_USER",
] as const;

export type EscalationActionType = (typeof VALID_ESCALATION_ACTIONS)[number];

export interface ProcedureField {
  fieldKey: string;
  labelAr: string;
  labelEn: string;
  fieldType: string;
  isRequired: boolean;
  placeholderAr?: string;
  placeholderEn?: string;
  helpTextAr?: string;
  helpTextEn?: string;
  options?: Array<{
    id: string;
    labelAr: string;
    labelEn: string;
    value: string;
  }>;
  sortOrder: number;
}

export interface ApprovalStepDefinition {
  stepOrder: number;
  nameAr: string;
  nameEn: string;
  approverType: ApproverType;
  approverUserId: string | null;
  approverDepartmentId: string | null;
  approverRoleId: string | null;
  slaHours: number | null;
  escalateAfterHours?: number | null;
  escalationAction?: EscalationActionType;
  escalationUserId?: string | null;
  condition?: StepConditionGroup | null;
  allowReturnForEdit: boolean;
  requireCommentOnReject: boolean;
}

export interface ProcedureVisibility {
  departmentIds: string[];
  branchIds: string[];
  roleIds: string[];
}

const MAX_FIELDS = 100;
const MAX_STEPS = 10;
const MAX_FORM_DATA_BYTES = 256 * 1024;
const MAX_TEXT_LEN = 200;

export function sanitizeStringList(raw: unknown, maxItems = 50): string[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<string>();
  for (const item of raw) {
    if (
      typeof item === "string" &&
      item.trim().length > 0 &&
      item.length <= 64
    ) {
      out.add(item.trim());
    }
    if (out.size >= maxItems) break;
  }
  return Array.from(out);
}

export function sanitizeVisibility(raw: unknown): ProcedureVisibility {
  const src =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    departmentIds: sanitizeStringList(src.departmentIds),
    branchIds: sanitizeStringList(src.branchIds),
    roleIds: sanitizeStringList(src.roleIds),
  };
}

export function sanitizeProcedureFields(raw: unknown): ProcedureField[] {
  if (!Array.isArray(raw)) {
    throw new HttpsError("invalid-argument", "fields must be an array.");
  }
  if (raw.length > MAX_FIELDS) {
    throw new HttpsError(
      "invalid-argument",
      `Maximum ${MAX_FIELDS} fields allowed per procedure.`,
    );
  }

  const seenKeys = new Set<string>();
  return raw.map((item, idx) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new HttpsError(
        "invalid-argument",
        `Invalid field at index ${idx}.`,
      );
    }
    const f = item as Record<string, unknown>;
    const rawKey = typeof f.fieldKey === "string" ? f.fieldKey.trim() : "";
    const fieldKey = rawKey.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 64);
    if (!fieldKey || seenKeys.has(fieldKey)) {
      throw new HttpsError(
        "invalid-argument",
        `Field key at index ${idx} is missing or duplicated.`,
      );
    }
    seenKeys.add(fieldKey);

    const labelAr =
      typeof f.labelAr === "string" && f.labelAr.trim()
        ? f.labelAr.trim().slice(0, MAX_TEXT_LEN)
        : fieldKey;
    const labelEn =
      typeof f.labelEn === "string" && f.labelEn.trim()
        ? f.labelEn.trim().slice(0, MAX_TEXT_LEN)
        : labelAr;
    const rawFieldType =
      typeof f.fieldType === "string" && f.fieldType.trim()
        ? f.fieldType.trim()
        : typeof f.type === "string" && f.type.trim()
          ? f.type.trim()
          : "text";
    const fieldType = (
      rawFieldType === "number" ? "decimal" : rawFieldType
    ).slice(0, 40);

    const options = Array.isArray(f.options)
      ? f.options
          .filter((o) => o && typeof o === "object")
          .slice(0, 100)
          .map((o, oIdx) => {
            const opt = o as Record<string, unknown>;
            const val = String(opt.value ?? opt.labelEn ?? opt.labelAr ?? oIdx)
              .trim()
              .slice(0, 120);
            const oAr = String(opt.labelAr ?? val)
              .trim()
              .slice(0, 120);
            const oEn = String(opt.labelEn ?? oAr)
              .trim()
              .slice(0, 120);
            return {
              id: String(opt.id ?? `opt_${oIdx}`).slice(0, 64),
              labelAr: oAr,
              labelEn: oEn,
              value: val,
            };
          })
      : undefined;

    const cleanField: ProcedureField = {
      fieldKey,
      labelAr,
      labelEn,
      fieldType,
      isRequired: Boolean(
        f.isRequired !== undefined ? f.isRequired : f.required,
      ),
      sortOrder: typeof f.sortOrder === "number" ? f.sortOrder : idx,
    };
    if (typeof f.placeholderAr === "string" && f.placeholderAr.trim()) {
      cleanField.placeholderAr = f.placeholderAr.trim().slice(0, MAX_TEXT_LEN);
    }
    if (typeof f.placeholderEn === "string" && f.placeholderEn.trim()) {
      cleanField.placeholderEn = f.placeholderEn.trim().slice(0, MAX_TEXT_LEN);
    }
    if (typeof f.helpTextAr === "string" && f.helpTextAr.trim()) {
      cleanField.helpTextAr = f.helpTextAr.trim().slice(0, 400);
    }
    if (typeof f.helpTextEn === "string" && f.helpTextEn.trim()) {
      cleanField.helpTextEn = f.helpTextEn.trim().slice(0, 400);
    }
    if (options && options.length > 0) {
      cleanField.options = options;
    }
    return cleanField;
  });
}

export function sanitizeApprovalSteps(raw: unknown): ApprovalStepDefinition[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  if (raw.length > MAX_STEPS) {
    throw new HttpsError(
      "invalid-argument",
      `Maximum ${MAX_STEPS} approval steps allowed per procedure.`,
    );
  }

  return raw.map((item, idx) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new HttpsError(
        "invalid-argument",
        `Invalid approval step at index ${idx}.`,
      );
    }
    const s = item as Record<string, unknown>;
    const approverType = s.approverType;
    if (
      typeof approverType !== "string" ||
      !(VALID_APPROVER_TYPES as readonly string[]).includes(approverType)
    ) {
      throw new HttpsError(
        "invalid-argument",
        `Invalid approverType at step ${idx + 1}.`,
      );
    }

    const nameAr =
      typeof s.nameAr === "string" && s.nameAr.trim()
        ? s.nameAr.trim().slice(0, 120)
        : `المرحلة ${idx + 1}`;
    const nameEn =
      typeof s.nameEn === "string" && s.nameEn.trim()
        ? s.nameEn.trim().slice(0, 120)
        : `Step ${idx + 1}`;

    const approverUserId =
      typeof s.approverUserId === "string" && s.approverUserId.trim()
        ? s.approverUserId.trim().slice(0, 128)
        : null;
    const approverDepartmentId =
      typeof s.approverDepartmentId === "string" &&
      s.approverDepartmentId.trim()
        ? s.approverDepartmentId.trim().slice(0, 64)
        : null;
    const approverRoleId =
      typeof s.approverRoleId === "string" && s.approverRoleId.trim()
        ? s.approverRoleId.trim().slice(0, 64)
        : null;

    if (approverType === "SPECIFIC_USER" && !approverUserId) {
      throw new HttpsError(
        "invalid-argument",
        `Step ${idx + 1} requires approverUserId for SPECIFIC_USER.`,
      );
    }
    if (approverType === "CUSTOM_ROLE" && !approverRoleId) {
      throw new HttpsError(
        "invalid-argument",
        `Step ${idx + 1} requires approverRoleId for CUSTOM_ROLE.`,
      );
    }

    const rawSla = s.slaHours;
    const slaHours =
      typeof rawSla === "number" &&
      Number.isFinite(rawSla) &&
      rawSla > 0 &&
      rawSla <= 720
        ? Math.round(rawSla)
        : null;

    const rawEscHours = s.escalateAfterHours;
    const escalateAfterHours =
      typeof rawEscHours === "number" &&
      Number.isFinite(rawEscHours) &&
      rawEscHours >= 0 &&
      rawEscHours <= 720
        ? Math.round(rawEscHours)
        : null;

    const rawEscAction = s.escalationAction;
    const escalationAction: EscalationActionType =
      typeof rawEscAction === "string" &&
      (VALID_ESCALATION_ACTIONS as readonly string[]).includes(rawEscAction)
        ? (rawEscAction as EscalationActionType)
        : "NOTIFY_ONLY";

    const escalationUserId =
      typeof s.escalationUserId === "string" && s.escalationUserId.trim()
        ? s.escalationUserId.trim().slice(0, 128)
        : null;

    if (escalationAction === "ESCALATE_TO_USER" && !escalationUserId) {
      throw new HttpsError(
        "invalid-argument",
        `Step ${idx + 1} requires escalationUserId for ESCALATE_TO_USER.`,
      );
    }

    const condition = sanitizeStepCondition(s.condition);

    return {
      stepOrder: idx + 1,
      nameAr,
      nameEn,
      approverType: approverType as ApproverType,
      approverUserId,
      approverDepartmentId,
      approverRoleId,
      slaHours,
      escalateAfterHours,
      escalationAction,
      escalationUserId,
      ...(condition ? { condition } : {}),
      allowReturnForEdit: s.allowReturnForEdit !== false,
      requireCommentOnReject: s.requireCommentOnReject !== false,
    };
  });
}

export function validateFormDataAgainstFields(
  formData: unknown,
  fields: ProcedureField[],
): Record<string, unknown> {
  if (!formData || typeof formData !== "object" || Array.isArray(formData)) {
    throw new HttpsError(
      "invalid-argument",
      "formData must be a valid key-value object.",
    );
  }
  if (
    Buffer.byteLength(JSON.stringify(formData), "utf8") > MAX_FORM_DATA_BYTES
  ) {
    throw new HttpsError("invalid-argument", "Form payload is too large.");
  }

  const record = formData as Record<string, unknown>;
  for (const field of fields) {
    if (!field.isRequired) continue;
    if (
      field.fieldType === "static_heading" ||
      field.fieldType === "static_instruction" ||
      field.fieldType === "divider"
    ) {
      continue;
    }
    const val = record[field.fieldKey];
    const isEmpty =
      val === undefined ||
      val === null ||
      (typeof val === "string" && val.trim().length === 0) ||
      (Array.isArray(val) && val.length === 0);
    if (isEmpty) {
      throw new HttpsError(
        "invalid-argument",
        `الحقل المطلوب غير مكتمل: ${field.labelAr} | Missing required field: ${field.labelEn}`,
      );
    }
  }

  return record;
}

export function computeSlaDueAt(slaHours: number | null): string | null {
  if (!slaHours || slaHours <= 0) return null;
  return new Date(Date.now() + slaHours * 60 * 60 * 1000).toISOString();
}

/**
 * Resolves the concrete list of approver user IDs for a given approval step.
 */
export async function resolveStepApprovers(
  step: ApprovalStepDefinition,
  requesterData: Record<string, unknown>,
  procedureDepartmentId: string | null,
): Promise<string[]> {
  const approvers = new Set<string>();

  if (step.approverType === "DIRECT_MANAGER") {
    const managerId = requesterData.managerId;
    if (typeof managerId === "string" && managerId.trim()) {
      approvers.add(managerId.trim());
    }
  } else if (step.approverType === "DEPARTMENT_HEAD") {
    const deptId =
      step.approverDepartmentId ||
      (typeof requesterData.departmentId === "string"
        ? requesterData.departmentId
        : null) ||
      procedureDepartmentId;
    if (deptId) {
      const deptDoc = await db.collection("departments").doc(deptId).get();
      const headId = deptDoc.exists ? deptDoc.data()?.headUserId : null;
      if (typeof headId === "string" && headId.trim()) {
        approvers.add(headId.trim());
      }
    }
  } else if (step.approverType === "BRANCH_SUPERVISOR") {
    const branchId = requesterData.branchId;
    if (typeof branchId === "string" && branchId.trim()) {
      const supSnap = await db
        .collection("users")
        .where("branchId", "==", branchId.trim())
        .where("role", "==", USER_ROLES.SUPERVISOR)
        .where("isActive", "==", true)
        .limit(20)
        .get();
      supSnap.docs.forEach((d) => approvers.add(d.id));
    }
  } else if (step.approverType === "SPECIFIC_USER") {
    if (step.approverUserId) {
      const userDoc = await db
        .collection("users")
        .doc(step.approverUserId)
        .get();
      if (userDoc.exists && userDoc.data()?.isActive !== false) {
        approvers.add(userDoc.id);
      }
    }
  } else if (step.approverType === "CUSTOM_ROLE") {
    if (step.approverRoleId) {
      const roleSnap = await db
        .collection("users")
        .where("customRoleIds", "array-contains", step.approverRoleId)
        .where("isActive", "==", true)
        .limit(30)
        .get();
      roleSnap.docs.forEach((d) => approvers.add(d.id));
    }
  }

  return Array.from(approvers);
}

/**
 * Resolves active Out-of-Office (OOO) approval delegations for a list of approver IDs.
 * Includes cycle protection (max 5 hops) so circular delegations never loop infinitely.
 * Returns final approver IDs plus a map `{ delegateUserId: originalDelegatorUserId }`.
 */
export async function applyActiveDelegations(
  approverIds: string[],
  procedureId: string | null = null,
  nowMs: number = Date.now(),
): Promise<{
  approverIds: string[];
  delegatedFromMap: Record<string, string>;
}> {
  if (approverIds.length === 0) {
    return { approverIds: [], delegatedFromMap: {} };
  }

  const finalSet = new Set<string>();
  const delegatedFromMap: Record<string, string> = {};

  for (const originalId of approverIds) {
    let currentId = originalId;
    const visited = new Set<string>([originalId]);

    for (let hop = 0; hop < 5; hop++) {
      let snapDocs: Array<{ data: () => Record<string, unknown> | undefined }> =
        [];
      try {
        const snap = await db
          .collection("approvalDelegations")
          .where("delegatorUserId", "==", currentId)
          .where("isActive", "==", true)
          .limit(10)
          .get();
        if (snap && Array.isArray(snap.docs)) {
          snapDocs = snap.docs;
        }
      } catch {
        break;
      }

      const activeMatch = snapDocs
        .map((d) => d.data())
        .find((del): del is Record<string, unknown> => {
          if (!del || del.isActive !== true) return false;
          const startsMs =
            typeof del.startsAt === "string" ? Date.parse(del.startsAt) : NaN;
          const endsMs =
            typeof del.endsAt === "string" ? Date.parse(del.endsAt) : NaN;
          if (Number.isNaN(startsMs) || Number.isNaN(endsMs)) return false;
          if (nowMs < startsMs || nowMs > endsMs) return false;

          const scopedProcs = Array.isArray(del.procedureIds)
            ? del.procedureIds.filter((p): p is string => typeof p === "string")
            : [];
          if (
            scopedProcs.length > 0 &&
            procedureId &&
            !scopedProcs.includes(procedureId)
          ) {
            return false;
          }
          return (
            typeof del.delegateUserId === "string" &&
            del.delegateUserId.trim().length > 0
          );
        });

      if (!activeMatch) break;
      const nextId = String(activeMatch.delegateUserId).trim();
      if (visited.has(nextId)) break;
      visited.add(nextId);
      currentId = nextId;
    }

    finalSet.add(currentId);
    if (currentId !== originalId && !delegatedFromMap[currentId]) {
      delegatedFromMap[currentId] = originalId;
    }
  }

  return {
    approverIds: Array.from(finalSet),
    delegatedFromMap,
  };
}

export async function resolveStepApproversWithDelegations(
  step: ApprovalStepDefinition,
  requesterData: Record<string, unknown>,
  procedureDepartmentId: string | null,
  procedureId: string | null = null,
): Promise<{
  approverIds: string[];
  delegatedFromMap: Record<string, string>;
}> {
  const baseIds = await resolveStepApprovers(
    step,
    requesterData,
    procedureDepartmentId,
  );
  return applyActiveDelegations(baseIds, procedureId);
}

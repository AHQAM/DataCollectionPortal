import React, { useState, useMemo } from "react";
import {
  X,
  CheckCircle2,
  XCircle,
  RotateCcw,
  UserPlus,
  Ban,
  Printer,
  Copy,
  Check,
  Clock,
  FileText,
  History,
  Paperclip,
  MessageSquare,
  Send,
} from "lucide-react";
import { Department, User, WorkflowInstance } from "../../../types";
import {
  getSlaInfo,
  WORKFLOW_ACTION_LABELS,
  WORKFLOW_STATUS_META,
} from "./workflowConstants";
import { SignaturePad } from "./SignaturePad";

interface WorkflowDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  instance: WorkflowInstance | null;
  currentUser: User | null;
  users: User[];
  departments: Department[];
  onAct: (payload: {
    instanceId: string;
    action: "APPROVE" | "REJECT" | "RETURN" | "REASSIGN";
    comment?: string;
    targetApproverId?: string;
    signatureDataUrl?: string | null;
  }) => Promise<void>;
  onCancel: (instanceId: string, reason?: string) => Promise<void>;
  onOpenResubmit: (instance: WorkflowInstance) => void;
  onAddComment?: (
    instanceId: string,
    text: string,
  ) => Promise<{ success: boolean; message?: string }>;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatFieldValue(value: unknown, lang: "ar" | "en"): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") {
    return value
      ? lang === "ar"
        ? "نعم"
        : "Yes"
      : lang === "ar"
        ? "لا"
        : "No";
  }
  if (value === "yes") return lang === "ar" ? "نعم" : "Yes";
  if (value === "no") return lang === "ar" ? "لا" : "No";
  if (Array.isArray(value)) return value.map(String).join(", ");
  return String(value);
}

export const WorkflowDetailModal: React.FC<WorkflowDetailModalProps> = ({
  isOpen,
  onClose,
  lang,
  instance,
  currentUser,
  users,
  departments,
  onAct,
  onCancel,
  onOpenResubmit,
  onAddComment,
}) => {
  const isAr = lang === "ar";
  const [comment, setComment] = useState("");
  const [discussionInput, setDiscussionInput] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [reassignUserId, setReassignUserId] = useState("");
  const [showReassign, setShowReassign] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copiedOutlook, setCopiedOutlook] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const deptName = useMemo(() => {
    if (!instance?.departmentId) return null;
    const dept = departments.find(
      (d) => d.departmentId === instance.departmentId,
    );
    if (!dept) return null;
    return isAr ? dept.nameAr : dept.nameEn || dept.nameAr;
  }, [instance, departments, isAr]);

  const activeUsers = useMemo(
    () => users.filter((u) => u.isActive && u.userId !== currentUser?.userId),
    [users, currentUser],
  );

  if (!isOpen || !instance) return null;

  const statusMeta = WORKFLOW_STATUS_META[instance.status];
  const currentStep =
    instance.approvalStepsSnapshot[instance.currentStepIndex] || null;
  const sla =
    instance.status === "PendingApproval"
      ? getSlaInfo(instance.slaDueAt, lang)
      : null;

  const isCurrentApprover =
    instance.status === "PendingApproval" &&
    Boolean(
      currentUser &&
      (instance.currentApproverIds.includes(currentUser.userId) ||
        currentUser.role === "ADMIN"),
    );

  const canCancel =
    (instance.status === "PendingApproval" ||
      instance.status === "ReturnedForEdit") &&
    Boolean(
      currentUser &&
      (instance.requesterId === currentUser.userId ||
        currentUser.role === "ADMIN"),
    );

  const canResubmit =
    instance.status === "ReturnedForEdit" &&
    instance.requesterId === currentUser?.userId;

  const handleAction = async (
    action: "APPROVE" | "REJECT" | "RETURN" | "REASSIGN",
  ) => {
    setLocalError(null);
    if (
      action === "REJECT" &&
      currentStep?.requireCommentOnReject &&
      !comment.trim()
    ) {
      setLocalError(
        isAr
          ? "يرجى كتابة سبب الرفض في خانة الملاحظات."
          : "Please enter a rejection reason in the comment box.",
      );
      return;
    }
    if (action === "REASSIGN" && !reassignUserId) {
      setLocalError(
        isAr
          ? "يرجى اختيار الموظف البديل لإعادة الإسناد."
          : "Please select a target user to reassign.",
      );
      return;
    }

    setBusy(true);
    try {
      await onAct({
        instanceId: instance.instanceId,
        action,
        comment: comment.trim() || undefined,
        targetApproverId: action === "REASSIGN" ? reassignUserId : undefined,
        signatureDataUrl: action === "APPROVE" ? signatureDataUrl : undefined,
      });
      setComment("");
      setSignatureDataUrl(null);
      setReassignUserId("");
      setShowReassign(false);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      await onCancel(instance.instanceId, comment.trim() || undefined);
      setComment("");
    } finally {
      setBusy(false);
    }
  };

  const handlePrintOfficialForm = () => {
    const printWin = window.open("", "_blank", "width=850,height=950");
    if (!printWin) return;
    const dir = isAr ? "rtl" : "ltr";
    const title = isAr
      ? instance.procedureTitleAr
      : instance.procedureTitleEn || instance.procedureTitleAr;

    const fieldRows = instance.fieldsSnapshot
      .map((field) => {
        const label = isAr ? field.labelAr : field.labelEn || field.labelAr;
        const val = formatFieldValue(instance.formData[field.fieldKey], lang);
        return `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(val)}</td></tr>`;
      })
      .join("");

    const historyRows = instance.approvalHistory
      .map((h) => {
        const actionLabel = WORKFLOW_ACTION_LABELS[h.action];
        const sigHtml =
          h.signatureDataUrl &&
          h.signatureDataUrl.startsWith("data:image/png;base64,")
            ? `<div style="margin-top:6px"><img src="${escapeHtml(h.signatureDataUrl)}" alt="Signature" style="max-height:44px;border:1px solid #e2e8f0;border-radius:4px;padding:2px;" /></div>`
            : "";
        return `<tr>
          <td>${escapeHtml(isAr ? h.stepNameAr : h.stepNameEn)}</td>
          <td>${escapeHtml(isAr ? h.actorNameAr : h.actorNameEn)}</td>
          <td>${escapeHtml(isAr ? actionLabel.ar : actionLabel.en)}</td>
          <td>${escapeHtml(h.comment || "—")}${sigHtml}</td>
          <td>${escapeHtml(new Date(h.timestamp).toLocaleString(isAr ? "ar-SA" : "en-US"))}</td>
        </tr>`;
      })
      .join("");

    printWin.document.write(`<!doctype html>
      <html dir="${dir}" lang="${lang}">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(instance.referenceNo)} - ${escapeHtml(title)}</title>
        <style>
          body { font-family: Arial, Tahoma, sans-serif; color: #0f172a; padding: 28px; }
          .header { border-bottom: 2px solid #4c1d95; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-start; }
          h1 { margin: 0 0 6px 0; font-size: 20px; color: #4c1d95; }
          .meta { font-size: 12px; color: #475569; line-height: 1.6; }
          .badge { display: inline-block; padding: 4px 10px; border-radius: 99px; border: 1px solid #cbd5e1; font-size: 12px; font-weight: bold; }
          h2 { font-size: 14px; margin: 20px 0 8px 0; color: #1e293b; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 14px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: start; vertical-align: top; }
          th { background: #f8fafc; width: 32%; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1>${escapeHtml(title)}</h1>
            <div class="meta">
              ${isAr ? "الرقم المرجعي" : "Reference"}: <strong>${escapeHtml(instance.referenceNo)}</strong> |
              ${isAr ? "مقدم الطلب" : "Requester"}: ${escapeHtml(isAr ? instance.requesterNameAr : instance.requesterNameEn)}
              ${deptName ? ` | ${isAr ? "القسم" : "Department"}: ${escapeHtml(deptName)}` : ""}
            </div>
          </div>
          <span class="badge">${escapeHtml(isAr ? statusMeta.labelAr : statusMeta.labelEn)}</span>
        </div>
        <h2>${isAr ? "بيانات النموذج" : "Form Data"}</h2>
        <table><tbody>${fieldRows}</tbody></table>
        <h2>${isAr ? "سجل الاعتمادات والتوقيعات" : "Approval History"}</h2>
        <table>
          <thead>
            <tr>
              <th>${isAr ? "المرحلة" : "Step"}</th>
              <th>${isAr ? "المسؤول" : "Actor"}</th>
              <th>${isAr ? "الإجراء" : "Action"}</th>
              <th>${isAr ? "الملاحظات" : "Comment"}</th>
              <th>${isAr ? "التاريخ" : "Timestamp"}</th>
            </tr>
          </thead>
          <tbody>${historyRows}</tbody>
        </table>
      </body>
      </html>`);
    printWin.document.close();
    printWin.focus();
    printWin.print();
  };

  const handleCopyForOutlook = async () => {
    const dir = isAr ? "rtl" : "ltr";
    const align = isAr ? "right" : "left";
    const title = isAr
      ? instance.procedureTitleAr
      : instance.procedureTitleEn || instance.procedureTitleAr;

    const rowsHtml = instance.fieldsSnapshot
      .map((field) => {
        const label = isAr ? field.labelAr : field.labelEn || field.labelAr;
        const val = formatFieldValue(instance.formData[field.fieldKey], lang);
        return `<tr><td width="44%" bgcolor="#F3F6FA" style="font-family:Tahoma,Arial,sans-serif;font-size:14px;line-height:24px;color:#0F4285;text-align:${align};vertical-align:top;padding:9px 10px;border-bottom:1px solid #DCE5EF;background-color:#F3F6FA;font-weight:bold;">${escapeHtml(label)}</td><td width="56%" style="font-family:Tahoma,Arial,sans-serif;font-size:14px;line-height:24px;color:#0F4285;text-align:${align};vertical-align:top;padding:9px 10px;border-bottom:1px solid #DCE5EF;white-space:pre-wrap;">${escapeHtml(val)}</td></tr>`;
      })
      .join("");

    const markup = `<table role="presentation" dir="${dir}" align="center" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;table-layout:fixed;border-collapse:collapse;background-color:#ffffff;border:1px solid #DCE5EF;"><tr><td bgcolor="#0F4285" style="font-family:Tahoma,Arial,sans-serif;font-size:18px;line-height:28px;color:#ffffff;background-color:#0F4285;font-weight:bold;padding:12px 16px;text-align:${align};">${escapeHtml(title)} (${escapeHtml(instance.referenceNo)})</td></tr><tr><td style="font-family:Tahoma,Arial,sans-serif;font-size:14px;line-height:24px;color:#0F4285;text-align:${align};padding:14px;">${isAr ? "الإخوة الكرام،" : "Dear Team,"}</td></tr><tr><td style="padding:0 14px 16px;"><table dir="${dir}" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;table-layout:fixed;border-collapse:collapse;">${rowsHtml}</table></td></tr><tr><td style="font-family:Tahoma,Arial,sans-serif;font-size:13px;line-height:22px;color:#0F4285;text-align:${align};padding:0 14px 14px;">${isAr ? "الحالة:" : "Status:"} <strong>${escapeHtml(isAr ? statusMeta.labelAr : statusMeta.labelEn)}</strong> • ${isAr ? "مقدم الطلب:" : "Requester:"} ${escapeHtml(isAr ? instance.requesterNameAr : instance.requesterNameEn)}</td></tr></table>`;

    const plainText = [
      `${title} (${instance.referenceNo})`,
      ...instance.fieldsSnapshot.map((field) => {
        const label = isAr ? field.labelAr : field.labelEn || field.labelAr;
        return `${label}: ${formatFieldValue(instance.formData[field.fieldKey], lang)}`;
      }),
    ].join("\n");

    try {
      if (
        typeof ClipboardItem !== "undefined" &&
        navigator.clipboard &&
        navigator.clipboard.write
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([markup], { type: "text/html" }),
            "text/plain": new Blob([plainText], { type: "text/plain" }),
          }),
        ]);
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(plainText);
      }
      setCopiedOutlook(true);
      setTimeout(() => setCopiedOutlook(false), 2500);
    } catch {
      setLocalError(
        isAr
          ? "تعذر النسخ التلقائي إلى الحافظة."
          : "Could not copy automatically to clipboard.",
      );
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl rounded-2xl p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-extrabold text-purple-900 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-lg">
                {instance.referenceNo}
              </span>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusMeta.badgeClass}`}
              >
                {isAr ? statusMeta.labelAr : statusMeta.labelEn}
              </span>
              {sla && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                    sla.isOverdue
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : "bg-slate-50 text-slate-600 border-slate-200"
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {sla.label}
                </span>
              )}
            </div>
            <h2 className="font-extrabold text-base text-slate-900">
              {isAr
                ? instance.procedureTitleAr
                : instance.procedureTitleEn || instance.procedureTitleAr}
            </h2>
            <p className="text-xs text-slate-500">
              {isAr ? "مقدم الطلب:" : "Requester:"}{" "}
              <strong className="text-slate-700">
                {isAr
                  ? instance.requesterNameAr
                  : instance.requesterNameEn || instance.requesterNameAr}
              </strong>
              {deptName ? ` • ${deptName}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyForOutlook}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-blue-50 hover:bg-blue-100 text-[#0F4285] border border-blue-200 cursor-pointer"
              title={
                isAr
                  ? "نسخ النموذج المنسّق للصق في Outlook"
                  : "Copy formatted table for Outlook"
              }
            >
              {copiedOutlook ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedOutlook
                  ? isAr
                    ? "تم النسخ"
                    : "Copied"
                  : isAr
                    ? "نسخ لـ Outlook"
                    : "Outlook"}
              </span>
            </button>
            <button
              type="button"
              onClick={handlePrintOfficialForm}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title={isAr ? "طباعة النموذج الرسمي" : "Print Official Form"}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isAr ? "طباعة" : "Print"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              aria-label={isAr ? "إغلاق" : "Close"}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Form Data Snapshot */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
            <FileText className="w-4 h-4 text-purple-700" />
            <span>{isAr ? "بيانات الطلب" : "Submitted Form Data"}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50/80 border border-slate-200 rounded-xl p-4">
            {instance.fieldsSnapshot.map((field) => (
              <div
                key={field.fieldKey}
                className={
                  field.fieldType === "textarea" ? "sm:col-span-2" : ""
                }
              >
                <div className="text-[11px] font-bold text-slate-500">
                  {isAr ? field.labelAr : field.labelEn || field.labelAr}
                </div>
                <div className="text-xs font-bold text-slate-900 mt-0.5 whitespace-pre-wrap">
                  {formatFieldValue(instance.formData[field.fieldKey], lang)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Attachments */}
        {instance.attachments && instance.attachments.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
              <Paperclip className="w-4 h-4 text-purple-700" />
              <span>
                {isAr
                  ? `المرفقات الداعمة (${instance.attachments.length})`
                  : `Supporting Attachments (${instance.attachments.length})`}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {instance.attachments.map((att) => {
                const isImg = att.contentType.startsWith("image/");
                return (
                  <a
                    key={att.id}
                    href={att.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:border-purple-300 transition-colors"
                  >
                    {isImg ? (
                      <img
                        src={att.url}
                        alt={att.name}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <Paperclip className="w-5 h-5 text-purple-700 shrink-0" />
                    )}
                    <span className="text-xs font-bold text-purple-900 truncate">
                      {att.name}
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {/* Approval Progress & History */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
            <History className="w-4 h-4 text-purple-700" />
            <span>{isAr ? "سجل مراحل الاعتماد" : "Approval Timeline"}</span>
          </div>
          <div className="space-y-2 border-s-2 border-purple-200 ps-4">
            {instance.approvalHistory.map((entry, idx) => {
              const actionInfo = WORKFLOW_ACTION_LABELS[entry.action];
              return (
                <div
                  key={`${entry.timestamp}-${idx}`}
                  className="bg-white border border-slate-200 rounded-xl p-3 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-extrabold text-slate-900">
                      {isAr ? entry.stepNameAr : entry.stepNameEn}{" "}
                      <span className={`ms-1 ${actionInfo.colorClass}`}>
                        • {isAr ? actionInfo.ar : actionInfo.en}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {new Date(entry.timestamp).toLocaleString(
                        isAr ? "ar-SA" : "en-US",
                      )}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {isAr ? entry.actorNameAr : entry.actorNameEn}
                    {entry.delegatedFromUserId && (
                      <span className="ms-1.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                        {isAr ? "بتفويض OOO" : "Via OOO Delegation"}
                      </span>
                    )}
                  </div>
                  {entry.comment && (
                    <div className="text-[11px] bg-slate-50 border border-slate-100 rounded-lg p-2 text-slate-700">
                      {entry.comment}
                    </div>
                  )}
                  {entry.signatureDataUrl && (
                    <div className="pt-1">
                      <img
                        src={entry.signatureDataUrl}
                        alt={isAr ? "توقيع المعتمد" : "Approver signature"}
                        className="h-12 max-w-[200px] object-contain border border-slate-200 rounded-lg bg-slate-50 p-1"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Inline Discussion Thread */}
        <div className="space-y-2.5 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
            <MessageSquare className="w-4 h-4 text-indigo-600" />
            <span>
              {isAr
                ? `مناقشة واستفسارات الطلب (${(instance.comments || []).length})`
                : `Request Discussion (${(instance.comments || []).length})`}
            </span>
          </div>

          {(instance.comments || []).length > 0 && (
            <div className="space-y-2 max-h-44 overflow-y-auto pe-1">
              {(instance.comments || []).map((c) => (
                <div
                  key={c.commentId}
                  className="bg-indigo-50/40 border border-indigo-100 rounded-xl p-2.5 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-indigo-950">
                      {isAr ? c.authorNameAr : c.authorNameEn || c.authorNameAr}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(c.createdAt).toLocaleString(
                        isAr ? "ar-SA" : "en-US",
                      )}
                    </span>
                  </div>
                  <p className="text-slate-700 whitespace-pre-wrap">{c.text}</p>
                </div>
              ))}
            </div>
          )}

          {onAddComment && (
            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label={
                  isAr ? "أضف تعليقاً أو استفساراً" : "Add discussion comment"
                }
                value={discussionInput}
                onChange={(e) => setDiscussionInput(e.target.value)}
                placeholder={
                  isAr
                    ? "اكتب استفساراً أو توضيحاً قبل الاعتماد..."
                    : "Ask a clarifying question or post a note..."
                }
                className="flex-1 h-9 px-3 rounded-xl border border-slate-200 text-xs"
              />
              <button
                type="button"
                disabled={postingComment || !discussionInput.trim()}
                onClick={async () => {
                  if (!discussionInput.trim()) return;
                  setPostingComment(true);
                  try {
                    const res = await onAddComment(
                      instance.instanceId,
                      discussionInput.trim(),
                    );
                    if (res.success) setDiscussionInput("");
                  } finally {
                    setPostingComment(false);
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isAr ? "إرسال" : "Send"}</span>
              </button>
            </div>
          )}
        </div>

        {/* Decision / Action Controls */}
        {(isCurrentApprover || canCancel || canResubmit) && (
          <div className="border-t border-slate-200 pt-4 space-y-3">
            {localError && (
              <div className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {localError}
              </div>
            )}

            {(isCurrentApprover || canCancel) && (
              <div>
                <label
                  htmlFor="wf-detail-comment"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  {isAr
                    ? "ملاحظات القرار / السبب"
                    : "Decision Comment / Reason"}
                </label>
                <textarea
                  id="wf-detail-comment"
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={
                    isAr
                      ? "أضف ملاحظة اختيارية (مطلوبة عند الرفض)"
                      : "Optional comment (required on rejection)"
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            )}

            {isCurrentApprover && (
              <SignaturePad
                lang={lang}
                value={signatureDataUrl}
                onChange={setSignatureDataUrl}
              />
            )}

            {showReassign && isCurrentApprover && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                <div className="flex-1">
                  <label
                    htmlFor="wf-reassign-user"
                    className="block text-xs font-bold text-amber-900 mb-1"
                  >
                    {isAr ? "إعادة إسناد المرحلة إلى" : "Reassign Step To"}
                  </label>
                  <select
                    id="wf-reassign-user"
                    value={reassignUserId}
                    onChange={(e) => setReassignUserId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-amber-300 rounded-xl"
                  >
                    <option value="">
                      {isAr ? "-- اختر موظفاً --" : "-- Select User --"}
                    </option>
                    {activeUsers.map((u) => (
                      <option key={u.userId} value={u.userId}>
                        {isAr
                          ? u.userNameAr || u.username
                          : u.userNameEn || u.userNameAr || u.username}{" "}
                        ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction("REASSIGN")}
                  className="px-4 py-2 rounded-xl text-xs font-extrabold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer disabled:opacity-50"
                >
                  {isAr ? "تأكيد الإسناد" : "Confirm Reassign"}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {isCurrentApprover && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction("APPROVE")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isAr ? "اعتماد" : "Approve"}</span>
                    </button>

                    {currentStep?.allowReturnForEdit && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAction("RETURN")}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>
                          {isAr ? "إرجاع للتعديل" : "Return for Edit"}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction("REJECT")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>{isAr ? "رفض" : "Reject"}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setShowReassign((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer disabled:opacity-50"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{isAr ? "إعادة إسناد" : "Reassign"}</span>
                    </button>
                  </>
                )}

                {canResubmit && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenResubmit(instance);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>
                      {isAr ? "تعديل وإعادة إرسال" : "Edit & Resubmit"}
                    </span>
                  </button>
                )}
              </div>

              {canCancel && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCancel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 cursor-pointer disabled:opacity-50"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>{isAr ? "إلغاء الطلب" : "Cancel Request"}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

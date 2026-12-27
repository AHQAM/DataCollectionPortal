import React, { useMemo, useState } from "react";
import {
  ClipboardCheck,
  Plus,
  Search,
  Inbox,
  FileText,
  Layers,
  CheckCircle2,
  Clock,
  FolderKanban,
  BellRing,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { resolveEffectivePermissions } from "../../utils/orgPermissions";
import {
  ProcedureDefinition,
  WorkflowInstance,
  WorkflowStatus,
} from "../../types";
import { ProcedureCatalogTab } from "./workflows/ProcedureCatalogTab";
import { WorkflowInboxTab } from "./workflows/WorkflowInboxTab";
import { ProcedureBuilderModal } from "./workflows/ProcedureBuilderModal";
import { SubmitProcedureModal } from "./workflows/SubmitProcedureModal";
import { WorkflowDetailModal } from "./workflows/WorkflowDetailModal";
import { ProcedureTemplatePickerModal } from "./workflows/ProcedureTemplatePickerModal";
import { ProcedureTemplate } from "./workflows/procedureTemplates";
import { DelegationModal } from "./workflows/DelegationModal";

type ActiveTab = "catalog" | "inbox" | "my_requests" | "all";

export const AdminWorkflows: React.FC = () => {
  const {
    lang,
    currentUser,
    departments,
    roles,
    users,
    procedures,
    workflowInstances,
    approvalDelegations,
    saveProcedure,
    publishProcedure,
    archiveProcedure,
    deleteProcedure,
    submitWorkflowInstance,
    actOnWorkflowInstance,
    resubmitWorkflowInstance,
    cancelWorkflowInstance,
    runWorkflowSlaCheckNow,
    saveApprovalDelegation,
    revokeApprovalDelegation,
    addWorkflowComment,
    bulkApproveWorkflowInstances,
  } = useApp();

  const isAr = lang === "ar";
  const currentUserId = currentUser?.userId || "";

  const effectivePerms = useMemo(
    () => resolveEffectivePermissions(currentUser, roles),
    [currentUser, roles],
  );
  const canManageProcedures = effectivePerms.canManageProcedures;
  const canViewAllRequests =
    effectivePerms.canViewAllDepartments || canManageProcedures;

  const [activeTab, setActiveTab] = useState<ActiveTab>("catalog");
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<WorkflowStatus | "ALL">(
    "ALL",
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] =
    useState<ProcedureTemplate | null>(null);
  const [editingProcedure, setEditingProcedure] =
    useState<ProcedureDefinition | null>(null);
  const [submittingProcedure, setSubmittingProcedure] =
    useState<ProcedureDefinition | null>(null);
  const [resubmittingInstance, setResubmittingInstance] =
    useState<WorkflowInstance | null>(null);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(
    null,
  );
  const [runningSla, setRunningSla] = useState(false);
  const [delegationModalOpen, setDelegationModalOpen] = useState(false);

  const activeDelegationCount = useMemo(() => {
    const nowMs = Date.now();
    return (approvalDelegations || []).filter(
      (d) =>
        d.isActive &&
        Date.parse(d.endsAt) > nowMs &&
        (d.delegatorUserId === currentUserId ||
          d.delegateUserId === currentUserId),
    ).length;
  }, [approvalDelegations, currentUserId]);

  const inboxInstances = useMemo(
    () =>
      workflowInstances.filter(
        (inst) =>
          inst.status === "PendingApproval" &&
          inst.currentApproverIds.includes(currentUserId),
      ),
    [workflowInstances, currentUserId],
  );

  const myRequests = useMemo(
    () =>
      workflowInstances.filter((inst) => inst.requesterId === currentUserId),
    [workflowInstances, currentUserId],
  );

  const selectedInstance = useMemo(
    () =>
      selectedInstanceId
        ? workflowInstances.find((w) => w.instanceId === selectedInstanceId) ||
          null
        : null,
    [workflowInstances, selectedInstanceId],
  );

  const stats = useMemo(() => {
    const publishedCount = procedures.filter(
      (p) => p.status === "Published",
    ).length;
    const myOpenCount = myRequests.filter(
      (w) => w.status === "PendingApproval" || w.status === "ReturnedForEdit",
    ).length;
    const approvedCount = workflowInstances.filter(
      (w) => w.status === "Approved",
    ).length;
    return {
      publishedCount,
      pendingMyApproval: inboxInstances.length,
      myOpenCount,
      approvedCount,
    };
  }, [procedures, myRequests, inboxInstances, workflowInstances]);

  const notify = (type: "success" | "error", text: string) => {
    setFeedback({ type, text });
  };

  const handleSaveProcedure = async (payload: {
    procedureId?: string;
    code: string;
    departmentId: string | null;
    category: string;
    titleAr: string;
    titleEn: string;
    descriptionAr: string;
    descriptionEn: string;
    fields: ProcedureDefinition["fields"];
    approvalSteps: ProcedureDefinition["approvalSteps"];
    visibility?: ProcedureDefinition["visibility"];
  }) => {
    const res = await saveProcedure(payload);
    if (res.success) {
      setBuilderOpen(false);
      setEditingProcedure(null);
      setSelectedTemplate(null);
      notify(
        "success",
        isAr ? "تم حفظ الإجراء بنجاح." : "Procedure saved successfully.",
      );
    } else {
      notify("error", res.message || (isAr ? "فشل الحفظ." : "Save failed."));
    }
  };

  const handleQuickCreateTemplate = async (tpl: ProcedureTemplate) => {
    const res = await saveProcedure({
      code: tpl.code,
      departmentId: null,
      category: tpl.category,
      titleAr: tpl.titleAr,
      titleEn: tpl.titleEn,
      descriptionAr: tpl.descriptionAr,
      descriptionEn: tpl.descriptionEn,
      fields: tpl.fields,
      approvalSteps: tpl.approvalSteps,
    });
    if (res.success) {
      setTemplatePickerOpen(false);
      notify(
        "success",
        isAr
          ? `تم إنشاء المسودة "${tpl.titleAr}" بنجاح. يمكنك تعديلها ونشرها الآن.`
          : `Draft "${tpl.titleEn}" created. You can customize and publish it now.`,
      );
    } else {
      notify("error", res.message || "Failed to import template.");
    }
  };

  const handlePublish = async (proc: ProcedureDefinition) => {
    const res = await publishProcedure(proc.procedureId);
    notify(
      res.success ? "success" : "error",
      res.success
        ? isAr
          ? `تم نشر الإجراء "${proc.titleAr}".`
          : `Procedure "${proc.titleEn || proc.titleAr}" published.`
        : res.message || "Publish failed.",
    );
  };

  const handleArchive = async (proc: ProcedureDefinition) => {
    const res = await archiveProcedure(proc.procedureId);
    notify(
      res.success ? "success" : "error",
      res.success
        ? isAr
          ? "تم أرشفة الإجراء."
          : "Procedure archived."
        : res.message || "Archive failed.",
    );
  };

  const handleDelete = async (proc: ProcedureDefinition) => {
    const res = await deleteProcedure(proc.procedureId);
    notify(
      res.success ? "success" : "error",
      res.success
        ? isAr
          ? "تم حذف الإجراء."
          : "Procedure deleted."
        : res.message || "Delete failed.",
    );
  };

  const handleSubmitOrResubmit = async (payload: {
    formData: Record<string, unknown>;
    comment: string;
    attachments: NonNullable<WorkflowInstance["attachments"]>;
  }) => {
    if (resubmittingInstance) {
      const res = await resubmitWorkflowInstance({
        instanceId: resubmittingInstance.instanceId,
        formData: payload.formData,
        comment: payload.comment || undefined,
        attachments: payload.attachments,
      });
      if (res.success) {
        setResubmittingInstance(null);
        notify(
          "success",
          isAr
            ? "تمت إعادة إرسال الطلب للاعتماد."
            : "Request resubmitted for approval.",
        );
      } else {
        notify("error", res.message || "Resubmit failed.");
      }
      return;
    }

    if (!submittingProcedure) return;
    const res = await submitWorkflowInstance({
      procedureId: submittingProcedure.procedureId,
      formData: payload.formData,
      comment: payload.comment || undefined,
      attachments: payload.attachments,
    });
    if (res.success) {
      setSubmittingProcedure(null);
      setActiveTab("my_requests");
      notify(
        "success",
        isAr
          ? `تم تقديم الطلب بنجاح (${res.referenceNo || ""}).`
          : `Request submitted (${res.referenceNo || ""}).`,
      );
    } else {
      notify("error", res.message || "Submission failed.");
    }
  };

  const handleWorkflowAction = async (payload: {
    instanceId: string;
    action: "APPROVE" | "REJECT" | "RETURN" | "REASSIGN";
    comment?: string;
    targetApproverId?: string;
    signatureDataUrl?: string | null;
  }) => {
    const res = await actOnWorkflowInstance(payload);
    if (res.success) {
      setSelectedInstanceId(null);
      notify(
        "success",
        isAr
          ? "تم تنفيذ الإجراء وتحديث حالة الطلب."
          : "Workflow action recorded successfully.",
      );
    } else {
      notify("error", res.message || "Action failed.");
    }
  };

  const handleCancelWorkflow = async (instanceId: string, reason?: string) => {
    const res = await cancelWorkflowInstance(instanceId, reason);
    if (res.success) {
      setSelectedInstanceId(null);
      notify("success", isAr ? "تم إلغاء الطلب." : "Request cancelled.");
    } else {
      notify("error", res.message || "Cancel failed.");
    }
  };

  const handleRunSlaSweep = async () => {
    setRunningSla(true);
    try {
      const res = await runWorkflowSlaCheckNow();
      if (res.success) {
        notify(
          "success",
          isAr
            ? `فحص SLA: تم فحص ${res.checked ?? 0} طلب • متأخر ${res.overdue ?? 0} • تذكير ${res.reminded ?? 0} • تصعيد ${res.escalated ?? 0}`
            : `SLA Sweep: Checked ${res.checked ?? 0} • Overdue ${res.overdue ?? 0} • Reminded ${res.reminded ?? 0} • Escalated ${res.escalated ?? 0}`,
        );
      } else {
        notify("error", res.message || "SLA check failed.");
      }
    } finally {
      setRunningSla(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <ClipboardCheck className="w-6 h-6 text-purple-800" />
            <span>
              {isAr
                ? "بوابة الإجراءات وسلاسل الاعتماد"
                : "Procedures & Approvals Hub"}
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isAr
              ? "نماذج داخلية قابلة للتخصيص لجميع الأقسام مع محرك موافقات متعدد المراحل ومؤشرات SLA."
              : "Configurable internal company procedures with multi-step approval routing and SLA tracking."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setDelegationModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-extrabold cursor-pointer"
          >
            <UserCheck className="w-4 h-4 text-indigo-600" />
            <span>{isAr ? "تفويض OOO" : "OOO Delegation"}</span>
            {activeDelegationCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px]">
                {activeDelegationCount}
              </span>
            )}
          </button>

          {canManageProcedures && (
            <>
              <button
                type="button"
                disabled={runningSla}
                onClick={handleRunSlaSweep}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 text-amber-900 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                <BellRing className="w-4 h-4 text-amber-600" />
                <span>
                  {runningSla
                    ? isAr
                      ? "جاري فحص SLA..."
                      : "Checking SLA..."
                    : isAr
                      ? "فحص وتصعيد SLA الآن"
                      : "Run SLA Check"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTemplatePickerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-900 text-xs font-extrabold cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-purple-700" />
                <span>{isAr ? "قوالب جاهزة" : "Starter Templates"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingProcedure(null);
                  setSelectedTemplate(null);
                  setBuilderOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-900 hover:bg-purple-950 text-white text-xs font-extrabold shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isAr ? "بناء إجراء جديد" : "New Procedure"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-xs font-bold border ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-rose-50 text-rose-800 border-rose-200"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline cursor-pointer"
          >
            {isAr ? "إغلاق" : "Dismiss"}
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? "الإجراءات المنشورة" : "Published Procedures"}</span>
            <FolderKanban className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {stats.publishedCount}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? "بانتظار اعتمادي" : "Pending My Approval"}</span>
            <Inbox className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">
            {stats.pendingMyApproval}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? "طلباتي المفتوحة" : "My Open Requests"}</span>
            <Clock className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {stats.myOpenCount}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? "الطلبات المعتمدة" : "Approved Requests"}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            {stats.approvedCount}
          </div>
        </div>
      </div>

      {/* Tabs + Search/Filter */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("catalog")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "catalog"
                ? "bg-purple-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isAr ? "كتالوج الإجراءات" : "Procedure Catalog"}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("inbox")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "inbox"
                ? "bg-purple-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            <span>{isAr ? "صندوق الاعتمادات" : "Approvals Inbox"}</span>
            {inboxInstances.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  activeTab === "inbox"
                    ? "bg-white text-purple-900"
                    : "bg-amber-500 text-white"
                }`}
              >
                {inboxInstances.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("my_requests")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "my_requests"
                ? "bg-purple-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isAr ? "طلباتي" : "My Requests"}</span>
          </button>

          {canViewAllRequests && (
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                activeTab === "all"
                  ? "bg-purple-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>{isAr ? "جميع الطلبات" : "All Requests"}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="search"
              aria-label={
                isAr
                  ? "بحث في الإجراءات والطلبات"
                  : "Search procedures and requests"
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isAr ? "بحث بالاسم أو الرقم..." : "Search title or ref..."
              }
              className="w-full ps-8 pe-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {activeTab === "catalog" && (
            <select
              aria-label={isAr ? "تصفية حسب القسم" : "Filter by department"}
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
            >
              <option value="ALL">
                {isAr ? "كل الأقسام" : "All Departments"}
              </option>
              <option value="COMPANY">
                {isAr ? "عام على مستوى الشركة" : "Company-Wide"}
              </option>
              {departments
                .filter((d) => d.isActive)
                .map((d) => (
                  <option key={d.departmentId} value={d.departmentId}>
                    {isAr ? d.nameAr : d.nameEn || d.nameAr}
                  </option>
                ))}
            </select>
          )}
        </div>
      </div>

      {/* Tab Views */}
      {activeTab === "catalog" && (
        <ProcedureCatalogTab
          lang={lang}
          procedures={procedures}
          departments={departments}
          canManage={canManageProcedures}
          searchQuery={searchQuery}
          departmentFilter={departmentFilter}
          onStartProcedure={(proc) => setSubmittingProcedure(proc)}
          onCreateProcedure={() => {
            setEditingProcedure(null);
            setBuilderOpen(true);
          }}
          onEditProcedure={(proc) => {
            setEditingProcedure(proc);
            setBuilderOpen(true);
          }}
          onPublishProcedure={handlePublish}
          onArchiveProcedure={handleArchive}
          onDeleteProcedure={handleDelete}
        />
      )}

      {activeTab === "inbox" && (
        <WorkflowInboxTab
          lang={lang}
          mode="inbox"
          instances={inboxInstances}
          departments={departments}
          currentUserId={currentUserId}
          searchQuery={searchQuery}
          statusFilter="PendingApproval"
          onStatusFilterChange={setStatusFilter}
          onSelectInstance={(inst) => setSelectedInstanceId(inst.instanceId)}
          onResubmitInstance={(inst) => setResubmittingInstance(inst)}
          onBulkApprove={async (ids, batchComment) => {
            const res = await bulkApproveWorkflowInstances(ids, batchComment);
            notify(
              res.success ? "success" : "error",
              res.success
                ? isAr
                  ? `تم اعتماد ${res.approvedCount ?? 0} طلبات بنجاح.`
                  : `Bulk approved ${res.approvedCount ?? 0} requests.`
                : res.message || "Bulk approval failed.",
            );
            return res;
          }}
        />
      )}

      {activeTab === "my_requests" && (
        <WorkflowInboxTab
          lang={lang}
          mode="my_requests"
          instances={myRequests}
          departments={departments}
          currentUserId={currentUserId}
          searchQuery={searchQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onSelectInstance={(inst) => setSelectedInstanceId(inst.instanceId)}
          onResubmitInstance={(inst) => setResubmittingInstance(inst)}
          onBulkApprove={async (ids, batchComment) => {
            const res = await bulkApproveWorkflowInstances(ids, batchComment);
            notify(
              res.success ? "success" : "error",
              res.success
                ? isAr
                  ? `تم اعتماد ${res.approvedCount ?? 0} طلبات بنجاح.`
                  : `Bulk approved ${res.approvedCount ?? 0} requests.`
                : res.message || "Bulk approval failed.",
            );
            return res;
          }}
        />
      )}

      {activeTab === "all" && canViewAllRequests && (
        <WorkflowInboxTab
          lang={lang}
          mode="all"
          instances={workflowInstances}
          departments={departments}
          currentUserId={currentUserId}
          searchQuery={searchQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onSelectInstance={(inst) => setSelectedInstanceId(inst.instanceId)}
          onResubmitInstance={(inst) => setResubmittingInstance(inst)}
          onBulkApprove={async (ids, batchComment) => {
            const res = await bulkApproveWorkflowInstances(ids, batchComment);
            notify(
              res.success ? "success" : "error",
              res.success
                ? isAr
                  ? `تم اعتماد ${res.approvedCount ?? 0} طلبات بنجاح.`
                  : `Bulk approved ${res.approvedCount ?? 0} requests.`
                : res.message || "Bulk approval failed.",
            );
            return res;
          }}
        />
      )}

      {/* Modals */}
      <ProcedureBuilderModal
        isOpen={builderOpen}
        onClose={() => {
          setBuilderOpen(false);
          setEditingProcedure(null);
          setSelectedTemplate(null);
        }}
        lang={lang}
        editingProcedure={editingProcedure}
        initialTemplate={selectedTemplate}
        departments={departments}
        roles={roles}
        users={users}
        onSave={handleSaveProcedure}
      />

      <ProcedureTemplatePickerModal
        isOpen={templatePickerOpen}
        onClose={() => setTemplatePickerOpen(false)}
        lang={lang}
        onCustomizeTemplate={(tpl) => {
          setTemplatePickerOpen(false);
          setEditingProcedure(null);
          setSelectedTemplate(tpl);
          setBuilderOpen(true);
        }}
        onQuickCreateTemplate={handleQuickCreateTemplate}
      />

      <SubmitProcedureModal
        isOpen={Boolean(submittingProcedure || resubmittingInstance)}
        onClose={() => {
          setSubmittingProcedure(null);
          setResubmittingInstance(null);
        }}
        lang={lang}
        currentUserId={currentUserId}
        procedure={submittingProcedure}
        resubmitInstance={resubmittingInstance}
        onSubmit={handleSubmitOrResubmit}
      />

      <WorkflowDetailModal
        isOpen={Boolean(selectedInstance)}
        onClose={() => setSelectedInstanceId(null)}
        lang={lang}
        instance={selectedInstance}
        currentUser={currentUser}
        users={users}
        departments={departments}
        onAct={handleWorkflowAction}
        onCancel={handleCancelWorkflow}
        onOpenResubmit={(inst) => setResubmittingInstance(inst)}
        onAddComment={addWorkflowComment}
      />

      <DelegationModal
        isOpen={delegationModalOpen}
        onClose={() => setDelegationModalOpen(false)}
        lang={lang}
        currentUser={currentUser}
        users={users}
        procedures={procedures}
        delegations={approvalDelegations || []}
        onSaveDelegation={async (payload) => {
          const res = await saveApprovalDelegation(payload);
          if (res.success) {
            notify(
              "success",
              isAr
                ? "تم تفعيل تفويض الاعتمادات بنجاح."
                : "Approval delegation activated.",
            );
          }
          return res;
        }}
        onRevokeDelegation={async (delegationId) => {
          const res = await revokeApprovalDelegation(delegationId);
          notify(
            res.success ? "success" : "error",
            res.success
              ? isAr
                ? "تم إلغاء التفويض."
                : "Delegation revoked."
              : res.message || "Revoke failed.",
          );
          return res;
        }}
      />
    </div>
  );
};

export default AdminWorkflows;

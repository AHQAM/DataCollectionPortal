import React, { useMemo, useState } from "react";
import {
  Megaphone,
  Plus,
  Pin,
  CheckCircle2,
  Send,
  Archive,
  Edit3,
  Users,
  Paperclip,
  Search,
  AlertTriangle,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { resolveEffectivePermissions } from "../../utils/orgPermissions";
import { AnnouncementCategory, CompanyAnnouncement } from "../../types";
import { AnnouncementModal } from "./announcements/AnnouncementModal";
import { AnnouncementComplianceModal } from "./announcements/AnnouncementComplianceModal";

type FilterMode = "ALL" | "PENDING_ACK" | "PINNED" | "DRAFTS";

export const AdminAnnouncements: React.FC = () => {
  const {
    lang,
    currentUser,
    departments,
    roles,
    users,
    announcements,
    announcementAcks,
    saveAnnouncement,
    publishAnnouncement,
    archiveAnnouncement,
    acknowledgeAnnouncement,
  } = useApp();

  const isAr = lang === "ar";
  const currentUserId = currentUser?.userId || "";
  const effectivePerms = useMemo(
    () => resolveEffectivePermissions(currentUser, roles),
    [currentUser, roles],
  );
  const canManage =
    currentUser?.role === "ADMIN" ||
    effectivePerms.canManageProcedures ||
    effectivePerms.canManageOrg;

  const [filterMode, setFilterMode] = useState<FilterMode>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<
    AnnouncementCategory | "ALL"
  >("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyAnnouncement | null>(null);
  const [complianceTarget, setComplianceTarget] =
    useState<CompanyAnnouncement | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const myAckMap = useMemo(() => {
    const map = new Map<string, string>();
    (announcementAcks || [])
      .filter((a) => a.userId === currentUserId)
      .forEach((a) => map.set(a.announcementId, a.acknowledgedAt));
    return map;
  }, [announcementAcks, currentUserId]);

  const visibleAnnouncements = useMemo(() => {
    const nowMs = Date.now();
    return (announcements || []).filter((ann) => {
      if (!canManage && ann.status !== "Published") return false;
      if (!canManage && ann.expiresAt && Date.parse(ann.expiresAt) < nowMs) {
        return false;
      }
      if (!canManage && ann.visibility && currentUser) {
        const depts = ann.visibility.departmentIds || [];
        if (
          depts.length > 0 &&
          (!currentUser.departmentId ||
            !depts.includes(currentUser.departmentId))
        ) {
          return false;
        }
        const visRoles = ann.visibility.roleIds || [];
        if (visRoles.length > 0) {
          const uRoles = currentUser.customRoleIds || [];
          if (
            !visRoles.some((r) => uRoles.includes(r) || currentUser.role === r)
          ) {
            return false;
          }
        }
      }
      return true;
    });
  }, [announcements, canManage, currentUser]);

  const filteredAnnouncements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleAnnouncements.filter((ann) => {
      if (filterMode === "PENDING_ACK") {
        if (
          ann.status !== "Published" ||
          !ann.requireAcknowledgement ||
          myAckMap.has(ann.announcementId)
        ) {
          return false;
        }
      } else if (filterMode === "PINNED") {
        if (!ann.isPinned) return false;
      } else if (filterMode === "DRAFTS") {
        if (ann.status !== "Draft") return false;
      }

      if (categoryFilter !== "ALL" && ann.category !== categoryFilter) {
        return false;
      }

      if (q) {
        const hay =
          `${ann.titleAr} ${ann.titleEn} ${ann.bodyAr} ${ann.bodyEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visibleAnnouncements, filterMode, categoryFilter, searchQuery, myAckMap]);

  const pendingAckCount = useMemo(
    () =>
      visibleAnnouncements.filter(
        (ann) =>
          ann.status === "Published" &&
          ann.requireAcknowledgement &&
          !myAckMap.has(ann.announcementId),
      ).length,
    [visibleAnnouncements, myAckMap],
  );

  const handleAcknowledge = async (ann: CompanyAnnouncement) => {
    setBusyId(ann.announcementId);
    try {
      const res = await acknowledgeAnnouncement(ann.announcementId);
      setFeedback({
        type: res.success ? "success" : "error",
        text: res.success
          ? isAr
            ? "تم تسجيل إقرار القراءة بنجاح."
            : "Read acknowledgement recorded."
          : res.message || "Failed to acknowledge.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (ann: CompanyAnnouncement) => {
    setBusyId(ann.announcementId);
    try {
      const res = await publishAnnouncement(ann.announcementId);
      setFeedback({
        type: res.success ? "success" : "error",
        text: res.success
          ? isAr
            ? `تم نشر التعميم بنجاح (تم إشعار ${res.notifiedCount ?? 0} موظف).`
            : `Announcement published (${res.notifiedCount ?? 0} employees notified).`
          : res.message || "Publish failed.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleArchive = async (ann: CompanyAnnouncement) => {
    setBusyId(ann.announcementId);
    try {
      const res = await archiveAnnouncement(ann.announcementId);
      setFeedback({
        type: res.success ? "success" : "error",
        text: res.success
          ? isAr
            ? "تمت أرشفة التعميم."
            : "Announcement archived."
          : res.message || "Archive failed.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <Megaphone className="w-6 h-6 text-purple-800" />
            <span>
              {isAr
                ? "مركز التعميمات والسياسات الداخلية"
                : "Company Announcements & Policy Hub"}
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isAr
              ? "التعميمات الإدارية، سياسات الموارد البشرية، وتعليمات التشغيل والمبيعات مع تتبع إقرارات القراءة."
              : "Internal memos, HR policies, merchandising circulars, and auditable read acknowledgements."}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-900 hover:bg-purple-950 text-white text-xs font-extrabold shadow-sm cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? "تعميم / سياسة جديدة" : "New Announcement"}</span>
          </button>
        )}
      </div>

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
            className="underline cursor-pointer"
          >
            {isAr ? "إغلاق" : "Dismiss"}
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "ALL", ar: "الكل", en: "All" },
              {
                id: "PENDING_ACK",
                ar: `بانتظار إقراري (${pendingAckCount})`,
                en: `Pending My Ack (${pendingAckCount})`,
              },
              { id: "PINNED", ar: "مثبّت", en: "Pinned" },
              ...(canManage
                ? [{ id: "DRAFTS", ar: "مسودات", en: "Drafts" }]
                : []),
            ] as Array<{ id: FilterMode; ar: string; en: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                filterMode === tab.id
                  ? "bg-purple-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {isAr ? tab.ar : tab.en}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={isAr ? "تصفية بالتصنيف" : "Filter by category"}
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as AnnouncementCategory | "ALL")
            }
            className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
          >
            <option value="ALL">
              {isAr ? "جميع التصنيفات" : "All Categories"}
            </option>
            <option value="GENERAL">{isAr ? "عام" : "General"}</option>
            <option value="HR">{isAr ? "الموارد البشرية" : "HR"}</option>
            <option value="SALES">{isAr ? "المبيعات" : "Sales"}</option>
            <option value="MERCHANDISING">
              {isAr ? "الميرشندايزنج" : "Merchandising"}
            </option>
            <option value="OPERATIONS">
              {isAr ? "العمليات" : "Operations"}
            </option>
            <option value="IT">{isAr ? "تقنية المعلومات" : "IT"}</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label={isAr ? "بحث في التعميمات" : "Search announcements"}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? "بحث في التعميمات..." : "Search notices..."}
              className="h-9 ps-8 pe-3 rounded-xl border border-slate-200 text-xs w-52"
            />
          </div>
        </div>
      </div>

      {/* Announcements List */}
      {filteredAnnouncements.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500 font-bold">
          {isAr
            ? "لا توجد تعميمات مطابقة للفلتر الحالي."
            : "No announcements match the current filter."}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAnnouncements.map((ann) => {
            const ackedAt = myAckMap.get(ann.announcementId);
            const priorityClass =
              ann.priority === "URGENT"
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : ann.priority === "IMPORTANT"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-sky-50 text-sky-800 border-sky-200";
            return (
              <div
                key={ann.announcementId}
                className={`bg-white rounded-2xl border p-5 space-y-3 shadow-xs ${
                  ann.priority === "URGENT"
                    ? "border-rose-300"
                    : ann.isPinned
                      ? "border-purple-300"
                      : "border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ann.isPinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 text-[10px] font-extrabold">
                          <Pin className="w-3 h-3" />
                          <span>{isAr ? "مثبّت" : "Pinned"}</span>
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${priorityClass}`}
                      >
                        {ann.priority === "URGENT" && (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        <span>{ann.priority}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                        {ann.category}
                      </span>
                      {ann.status !== "Published" && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-extrabold">
                          {ann.status}
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      {isAr ? ann.titleAr : ann.titleEn || ann.titleAr}
                    </h2>
                    <div className="text-[11px] text-slate-500">
                      {isAr
                        ? ann.createdByNameAr || ann.createdBy
                        : ann.createdByNameEn ||
                          ann.createdByNameAr ||
                          ann.createdBy}{" "}
                      •{" "}
                      {new Date(
                        ann.publishedAt || ann.createdAt,
                      ).toLocaleDateString(isAr ? "ar-SA" : "en-US")}
                    </div>
                  </div>

                  {canManage && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ann.status === "Draft" && (
                        <button
                          type="button"
                          disabled={busyId === ann.announcementId}
                          onClick={() => handlePublish(ann)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>{isAr ? "نشر" : "Publish"}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(ann);
                          setModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{isAr ? "تعديل" : "Edit"}</span>
                      </button>
                      {ann.requireAcknowledgement && (
                        <button
                          type="button"
                          onClick={() => setComplianceTarget(ann)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[11px] font-bold cursor-pointer"
                        >
                          <Users className="w-3 h-3" />
                          <span>
                            {isAr
                              ? `الالتزام (${ann.ackCount || 0})`
                              : `Compliance (${ann.ackCount || 0})`}
                          </span>
                        </button>
                      )}
                      {ann.status !== "Archived" && (
                        <button
                          type="button"
                          disabled={busyId === ann.announcementId}
                          onClick={() => handleArchive(ann)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 text-slate-600 hover:text-rose-700 text-[11px] font-bold cursor-pointer"
                        >
                          <Archive className="w-3 h-3" />
                          <span>{isAr ? "أرشفة" : "Archive"}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                  {isAr ? ann.bodyAr : ann.bodyEn || ann.bodyAr}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div>
                    {ann.attachmentUrl && (
                      <a
                        href={ann.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-800 hover:underline"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>
                          {ann.attachmentName ||
                            (isAr ? "عرض المرفق" : "View Attachment")}
                        </span>
                      </a>
                    )}
                  </div>

                  {ann.status === "Published" && ann.requireAcknowledgement && (
                    <div>
                      {ackedAt ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {isAr
                              ? `تم الإقرار بتاريخ ${new Date(ackedAt).toLocaleDateString("ar-SA")}`
                              : `Acknowledged on ${new Date(ackedAt).toLocaleDateString("en-US")}`}
                          </span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === ann.announcementId}
                          onClick={() => handleAcknowledge(ann)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-900 hover:bg-purple-950 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {isAr
                              ? "أقرّ بأنني قرأت وفهمت هذا التعميم"
                              : "I have read and understood"}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AnnouncementModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        lang={lang}
        currentUserId={currentUserId}
        editing={editing}
        departments={departments}
        roles={roles}
        onSave={async (payload) => {
          const res = await saveAnnouncement(payload);
          if (res.success) {
            setModalOpen(false);
            setEditing(null);
            setFeedback({
              type: "success",
              text: isAr
                ? "تم حفظ التعميم بنجاح."
                : "Announcement saved successfully.",
            });
          } else {
            setFeedback({
              type: "error",
              text: res.message || "Failed to save announcement.",
            });
          }
        }}
      />

      <AnnouncementComplianceModal
        isOpen={Boolean(complianceTarget)}
        onClose={() => setComplianceTarget(null)}
        lang={lang}
        announcement={complianceTarget}
        acks={announcementAcks || []}
        users={users}
        departments={departments}
      />
    </div>
  );
};

export default AdminAnnouncements;

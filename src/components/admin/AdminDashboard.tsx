import React, { useState } from "react";
import { Rocket } from "lucide-react";
import { useUIStore } from "../../stores/uiStore";
import { useDataStore } from "../../stores/dataStore";
import { useApp } from "../../context/AppContext";
import { DashboardBanner } from "./dashboard/DashboardBanner";
import { PortalActionCenter } from "./dashboard/PortalActionCenter";
import { KpiCardsGrid } from "./dashboard/KpiCardsGrid";
import { BranchProgress } from "./dashboard/BranchProgress";
import { CurrentCampaignsList } from "./dashboard/CurrentCampaignsList";
import { RecentAuditActivity } from "./dashboard/RecentAuditActivity";
import { resolveEffectivePermissions } from "../../utils/orgPermissions";
import { StarterPacksWizardModal } from "./org/StarterPacksWizardModal";

interface Props {
  onNavigate: (module: string) => void;
}

export const AdminDashboard: React.FC<Props> = ({ onNavigate }) => {
  const { lang } = useUIStore();
  const {
    requests: allRequests,
    records,
    users,
    branches,
    departments,
    roles,
    procedures,
    workflowInstances,
    announcements,
    announcementAcks,
    biAlertRules,
    auditLogs,
  } = useDataStore();
  const { currentUser, deployDepartmentStarterPack } = useApp();
  const [showStarterPacks, setShowStarterPacks] = useState(false);
  const isAdmin = currentUser ? currentUser.role === "ADMIN" : true;
  const isSupervisor = currentUser?.role === "SUPERVISOR";
  const effectivePerms = resolveEffectivePermissions(currentUser, roles);
  const pendingApprovalsList = currentUser
    ? workflowInstances.filter(
        (inst) =>
          inst.status === "PendingApproval" &&
          inst.currentApproverIds.includes(currentUser.userId),
      )
    : [];
  const pendingApprovalCount = pendingApprovalsList.length;

  const publishedAnnouncements = (announcements || []).filter(
    (ann) => ann.status === "Published",
  );
  const urgentAnnouncementsList = currentUser
    ? publishedAnnouncements.filter(
        (ann) =>
          ann.requireAcknowledgement &&
          !(announcementAcks || []).some(
            (a) =>
              a.announcementId === ann.announcementId &&
              a.userId === currentUser.userId,
          ),
      )
    : [];
  const pendingAnnouncementCount = urgentAnnouncementsList.length;
  const publishedProceduresCount = (procedures || []).filter(
    (p) => p.status === "Published",
  ).length;
  const activeBiAlertsCount = (biAlertRules || []).filter(
    (r) => r.isActive,
  ).length;

  const requests = allRequests.filter(
    (r) =>
      !isSupervisor ||
      (r.targetBranches || []).includes(currentUser?.branchId || ""),
  );

  // Calculations
  const activeRequests = requests.filter(
    (r) => r.status === "Published",
  ).length;
  const draftRequests = requests.filter((r) => r.status === "Draft").length;

  const totalAssignedRecords = records.length;
  const completedRecords = records.filter(
    (r) => r.recordStatus === "Completed",
  ).length;
  const pendingRecords = records.filter(
    (r) => r.recordStatus === "Pending" || r.recordStatus === "DraftSaved",
  ).length;
  const overallPercentage =
    totalAssignedRecords > 0
      ? Math.round((completedRecords / totalAssignedRecords) * 100)
      : 0;

  const lockedUsersCount = users.filter(
    (u) => u.lockedUntil && new Date(u.lockedUntil) > new Date(),
  ).length;

  // Branch statistics
  const branchStats = branches.map((branch) => {
    const branchRecords = records.filter((r) => r.branchId === branch.branchId);
    const completed = branchRecords.filter(
      (r) => r.recordStatus === "Completed",
    ).length;
    const total = branchRecords.length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      branch,
      total,
      completed,
      pct,
    };
  });

  return (
    <div className="space-y-6">
      <DashboardBanner
        lang={lang}
        onNavigate={onNavigate}
        role={currentUser?.role}
        pendingApprovalCount={pendingApprovalCount}
        pendingAnnouncementCount={pendingAnnouncementCount}
        canManageOrg={effectivePerms.canManageOrg}
      />

      {isAdmin &&
        ((departments || []).length === 0 ||
          publishedProceduresCount === 0) && (
          <div className="bg-gradient-to-r from-indigo-50 via-white to-purple-50 border border-indigo-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Rocket className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {lang === "ar"
                    ? "جهّز بوابة شركتك خلال ثوانٍ — حزم الأقسام الجاهزة"
                    : "Launch Your Company Portal in Seconds — 1-Click Starter Packs"}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {lang === "ar"
                    ? "فعّل حزم الميرشندايزنج والموارد البشرية والمبيعات وتقنية المعلومات بنماذجها ومسارات اعتمادها وتنبيهات BI بضغطة واحدة."
                    : "Provision Merchandising, HR, Sales & IT departments, bilingual forms, conditional approvals, and BI alerts in one click."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowStarterPacks(true)}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shrink-0 cursor-pointer"
            >
              {lang === "ar" ? "فتح معالج التجهيز السريع" : "Open Quick Setup"}
            </button>
          </div>
        )}

      <PortalActionCenter
        lang={lang}
        pendingApprovals={pendingApprovalsList}
        urgentAnnouncements={urgentAnnouncementsList}
        publishedProceduresCount={publishedProceduresCount}
        publishedAnnouncementsCount={publishedAnnouncements.length}
        activeBiAlertsCount={activeBiAlertsCount}
        onNavigate={onNavigate}
      />

      <KpiCardsGrid
        lang={lang}
        activeRequests={activeRequests}
        draftRequests={draftRequests}
        overallPercentage={overallPercentage}
        totalAssignedRecords={totalAssignedRecords}
        completedRecords={completedRecords}
        pendingRecords={pendingRecords}
        users={users}
        lockedUsersCount={lockedUsersCount}
        role={currentUser?.role}
      />

      <div
        className={`grid grid-cols-1 ${isAdmin ? "lg:grid-cols-3" : "lg:grid-cols-1"} gap-6`}
      >
        {isAdmin && (
          <BranchProgress
            lang={lang}
            onNavigate={onNavigate}
            branchStats={branchStats}
          />
        )}

        <CurrentCampaignsList
          lang={lang}
          onNavigate={onNavigate}
          requests={requests}
        />
      </div>

      {isAdmin && (
        <RecentAuditActivity
          lang={lang}
          onNavigate={onNavigate}
          auditLogs={auditLogs}
        />
      )}

      <StarterPacksWizardModal
        isOpen={showStarterPacks}
        onClose={() => setShowStarterPacks(false)}
        lang={lang === "en" ? "en" : "ar"}
        existingDepartmentCodes={(departments || []).map((d) => d.code)}
        onDeployPacks={deployDepartmentStarterPack}
      />
    </div>
  );
};

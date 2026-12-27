import React from "react";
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
    roles,
    procedures,
    workflowInstances,
    announcements,
    announcementAcks,
    biAlertRules,
    auditLogs,
  } = useDataStore();
  const { currentUser } = useApp();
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
    </div>
  );
};

import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useApp } from "../../context/AppContext";
import {
  Menu,
  Search,
  Settings,
  X,
  Sliders,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { lazyWithRetry } from "../../utils/lazyWithRetry";
import { UserProfileModal } from "../common/UserProfileModal";
import { resolveEffectivePermissions } from "../../utils/orgPermissions";
import { CommandPalette } from "./CommandPalette";
import { PortalAiDrawer } from "./PortalAiDrawer";
import {
  PORTAL_NAV_ITEMS,
  PORTAL_NAV_SECTIONS,
  PortalNavItem,
} from "./layout/portalNavConfig";

const AdminDashboard = lazyWithRetry(
  () => import("./AdminDashboard"),
  "AdminDashboard",
);
const AdminWorkflows = lazyWithRetry(
  () => import("./AdminWorkflows"),
  "AdminWorkflows",
);
const AdminChat = lazyWithRetry(() => import("./AdminChat"), "AdminChat");
const AdminAnnouncements = lazyWithRetry(
  () => import("./AdminAnnouncements"),
  "AdminAnnouncements",
);
const AdminMerchandising = lazyWithRetry(
  () => import("./AdminMerchandising"),
  "AdminMerchandising",
);
const AdminBiHub = lazyWithRetry(() => import("./AdminBiHub"), "AdminBiHub");
const AdminRequests = lazyWithRetry(
  () => import("./AdminRequests"),
  "AdminRequests",
);
const AdminFormBuilder = lazyWithRetry(
  () => import("./AdminFormBuilder"),
  "AdminFormBuilder",
);
const AdminImportWizard = lazyWithRetry(
  () => import("./AdminImportWizard"),
  "AdminImportWizard",
);
const AdminBranches = lazyWithRetry(
  () => import("./AdminBranches"),
  "AdminBranches",
);
const AdminOrganization = lazyWithRetry(
  () => import("./AdminOrganization"),
  "AdminOrganization",
);
const AdminSupervisorMatrix = lazyWithRetry(
  () => import("./AdminSupervisorMatrix"),
  "AdminSupervisorMatrix",
);
const AdminUsers = lazyWithRetry(() => import("./AdminUsers"), "AdminUsers");
const AdminDeviceManager = lazyWithRetry(
  () => import("./AdminDeviceManager"),
  "AdminDeviceManager",
);
const AdminAssignments = lazyWithRetry(
  () => import("./AdminAssignments"),
  "AdminAssignments",
);
const AdminReports = lazyWithRetry(
  () => import("./AdminReports"),
  "AdminReports",
);
const AdminArchive = lazyWithRetry(
  () => import("./AdminArchive"),
  "AdminArchive",
);
const AdminAuditLogs = lazyWithRetry(
  () => import("./AdminAuditLogs"),
  "AdminAuditLogs",
);
const AdminSettings = lazyWithRetry(
  () => import("./AdminSettings"),
  "AdminSettings",
);
const AdminIntegrations = lazyWithRetry(
  () => import("./AdminIntegrations"),
  "AdminIntegrations",
);

export const AdminLayout: React.FC = () => {
  const { t } = useTranslation();
  const {
    lang,
    currentUser,
    roles,
    procedures,
    workflowInstances,
    announcements,
    announcementAcks,
    savedReports,
    askPortalAssistant,
  } = useApp();

  const isAr = lang === "ar";
  const effectivePerms = resolveEffectivePermissions(currentUser, roles);

  const pendingApprovalCount = currentUser
    ? workflowInstances.filter(
        (inst) =>
          inst.status === "PendingApproval" &&
          inst.currentApproverIds.includes(currentUser.userId),
      ).length
    : 0;

  const pendingAnnouncementCount = currentUser
    ? (announcements || []).filter((ann) => {
        if (ann.status !== "Published" || !ann.requireAcknowledgement) {
          return false;
        }
        return !(announcementAcks || []).some(
          (a) =>
            a.announcementId === ann.announcementId &&
            a.userId === currentUser.userId,
        );
      }).length
    : 0;

  const [currentModule, setCurrentModule] = useState<string>(() =>
    currentUser?.role === "REP" ? "workflows" : "dashboard",
  );
  const [activeBuilderRequestId, setActiveBuilderRequestId] = useState<
    string | null
  >(null);
  const [activeImportRequestId, setActiveImportRequestId] = useState<
    string | null
  >(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    const onOpenPalette = () => setCommandOpen(true);
    const onOpenAi = () => setAiDrawerOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("portal:open-command-palette", onOpenPalette);
    window.addEventListener("portal:open-ai-copilot", onOpenAi);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("portal:open-command-palette", onOpenPalette);
      window.removeEventListener("portal:open-ai-copilot", onOpenAi);
    };
  }, []);

  const resolveLabel = (item: PortalNavItem): string => {
    if (item.labelKey) {
      return t(item.labelKey, { lng: lang });
    }
    return isAr ? item.fallbackAr || item.id : item.fallbackEn || item.id;
  };

  const visibleMenuItems = useMemo(() => {
    return PORTAL_NAV_ITEMS.filter((item) => {
      if (item.allowedRoles.includes(currentUser?.role || "")) return true;
      if (
        item.allowCustomPermissionKey === "canViewBi" &&
        effectivePerms.canViewBi
      ) {
        return true;
      }
      if (
        item.allowCustomPermissionKey === "canManageOrg" &&
        effectivePerms.canManageOrg
      ) {
        return true;
      }
      return false;
    });
  }, [
    currentUser?.role,
    effectivePerms.canManageOrg,
    effectivePerms.canViewBi,
  ]);

  const groupedSections = useMemo(() => {
    return PORTAL_NAV_SECTIONS.map((sec) => ({
      ...sec,
      items: visibleMenuItems.filter((item) => item.section === sec.id),
    })).filter((sec) => sec.items.length > 0);
  }, [visibleMenuItems]);

  const activeNavItem = visibleMenuItems.find((m) => m.id === currentModule);
  const activeSectionMeta = activeNavItem
    ? PORTAL_NAV_SECTIONS.find((s) => s.id === activeNavItem.section)
    : undefined;

  const handleOpenFormBuilder = (requestId: string) => {
    setActiveBuilderRequestId(requestId);
    setCurrentModule("form_builder");
  };

  const handleOpenImportWizard = (requestId: string) => {
    setActiveImportRequestId(requestId);
    setCurrentModule("import");
  };

  const renderBadge = (itemId: string, isActive: boolean, compact: boolean) => {
    const count =
      itemId === "workflows"
        ? pendingApprovalCount
        : itemId === "announcements"
          ? pendingAnnouncementCount
          : 0;
    if (count <= 0) return null;
    const toneClass =
      itemId === "workflows"
        ? isActive
          ? "bg-indigo-600 text-white"
          : "bg-amber-100 text-amber-800 border border-amber-200"
        : isActive
          ? "bg-indigo-600 text-white"
          : "bg-rose-100 text-rose-800 border border-rose-200";
    return (
      <span
        className={`${
          compact
            ? "absolute -top-1 -end-1 min-w-[16px] h-4 px-1 flex items-center justify-center"
            : "px-1.5 py-0.5"
        } rounded-full text-[10px] font-extrabold ${toneClass}`}
      >
        {count}
      </span>
    );
  };

  const renderModuleContent = () => {
    if (currentModule === "form_builder" && activeBuilderRequestId) {
      return (
        <AdminFormBuilder
          requestId={activeBuilderRequestId}
          onBack={() => {
            setActiveBuilderRequestId(null);
            setCurrentModule("requests");
          }}
          onOpenImportWizard={handleOpenImportWizard}
        />
      );
    }

    switch (currentModule) {
      case "dashboard":
        return <AdminDashboard onNavigate={(mod) => setCurrentModule(mod)} />;
      case "workflows":
        return <AdminWorkflows />;
      case "chat":
        return <AdminChat />;
      case "announcements":
        return <AdminAnnouncements />;
      case "merchandising":
        return (
          <AdminMerchandising onNavigate={(mod) => setCurrentModule(mod)} />
        );
      case "bi_hub":
        return <AdminBiHub />;
      case "requests":
        return (
          <AdminRequests
            onOpenFormBuilder={handleOpenFormBuilder}
            onOpenImportWizard={handleOpenImportWizard}
            onNavigate={(mod) => setCurrentModule(mod)}
          />
        );
      case "import":
        return (
          <AdminImportWizard
            initialRequestId={activeImportRequestId || undefined}
            onBack={() => {
              setActiveImportRequestId(null);
              setCurrentModule("requests");
            }}
          />
        );
      case "organization":
        return <AdminOrganization />;
      case "branches":
        return <AdminBranches />;
      case "supervisor_matrix":
        return <AdminSupervisorMatrix />;
      case "users":
        return <AdminUsers />;
      case "devices":
        return <AdminDeviceManager />;
      case "assignments":
        return <AdminAssignments />;
      case "reports":
        return <AdminReports />;
      case "archive":
        return <AdminArchive />;
      case "integrations":
        return <AdminIntegrations />;
      case "audit":
        return <AdminAuditLogs />;
      case "settings":
        return <AdminSettings />;
      default:
        return <AdminDashboard onNavigate={(mod) => setCurrentModule(mod)} />;
    }
  };

  const BreadcrumbChevron = isAr ? ChevronLeft : ChevronRight;

  return (
    <div className="flex min-h-[calc(100vh-4rem)] bg-[#f7f8fa] text-slate-900 relative">
      {/* Mobile Drawer */}
      {isSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label={isAr ? "إغلاق القائمة" : "Close sidebar"}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
          />

          <aside className="relative w-72 max-w-[82vw] bg-white h-full shadow-2xl flex flex-col justify-between z-10 border-e border-slate-200">
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100 bg-slate-50/70">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-purple-900 text-white flex items-center justify-center shadow-xs">
                    <Sliders className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-extrabold text-xs text-purple-950 uppercase tracking-wide">
                    {t("nav.managementPortal", { lng: lang })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-colors cursor-pointer"
                  aria-label={t("common.close", { lng: lang })}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 overflow-y-auto flex-1 space-y-4">
                {groupedSections.map((section) => (
                  <div key={section.id} className="space-y-1">
                    <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {isAr ? section.labelAr : section.labelEn}
                    </div>
                    <nav className="space-y-0.5">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentModule === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setCurrentModule(item.id);
                              setIsSidebarOpen(false);
                            }}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all text-start cursor-pointer ${
                              isActive
                                ? "bg-indigo-50 text-indigo-700 font-bold border-s-2 border-indigo-600"
                                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? "text-indigo-600" : "text-slate-400"
                              }`}
                            />
                            <span className="truncate flex-1">
                              {resolveLabel(item)}
                            </span>
                            {renderBadge(item.id, isActive, false)}
                          </button>
                        );
                      })}
                    </nav>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3.5 border-t border-slate-200/80 bg-slate-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-xl bg-purple-900 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                  {currentUser?.userNameAr?.charAt(0) ||
                    currentUser?.username?.charAt(0) ||
                    "م"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold text-xs text-slate-900 truncate">
                    {currentUser?.userNameAr ||
                      currentUser?.username ||
                      t("roles.user", { lng: lang })}
                  </div>
                  <div className="text-[10px] text-purple-700 font-bold truncate">
                    {currentUser?.role === "ADMIN"
                      ? t("roles.adminFull", { lng: lang })
                      : currentUser?.role === "SUPERVISOR"
                        ? t("roles.supervisor", { lng: lang })
                        : t("roles.rep", { lng: lang })}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowProfileModal(true);
                  setIsSidebarOpen(false);
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:text-purple-900 hover:bg-purple-100 transition-colors cursor-pointer"
                title={isAr ? "الملف الشخصي" : "Profile"}
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Collapsible Grouped Sidebar */}
      <aside
        className={`hidden lg:flex shrink-0 bg-white border-e border-slate-200 sticky top-16 h-[calc(100vh-4rem)] flex-col justify-between z-20 transition-all duration-200 ${
          isSidebarCollapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="p-3 overflow-y-auto flex-1 space-y-4">
          {/* Collapse & Quick Search Row */}
          <div
            className={`flex items-center gap-1.5 ${
              isSidebarCollapsed ? "flex-col" : "justify-between"
            }`}
          >
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              title={isAr ? "بحث سريع (Ctrl+K)" : "Quick search (Ctrl+K)"}
              className={`flex items-center gap-2 px-2.5 py-2 rounded-xl bg-slate-50 hover:bg-purple-50 border border-slate-200 hover:border-purple-200 text-xs font-bold text-slate-500 transition-colors cursor-pointer ${
                isSidebarCollapsed ? "justify-center w-full" : "flex-1 min-w-0"
              }`}
            >
              <Search className="w-3.5 h-3.5 text-purple-700 shrink-0" />
              {!isSidebarCollapsed && (
                <>
                  <span className="truncate flex-1 text-start">
                    {isAr ? "بحث سريع..." : "Quick search..."}
                  </span>
                  <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-slate-500">
                    Ctrl K
                  </kbd>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsSidebarCollapsed((prev) => !prev)}
              aria-label={
                isSidebarCollapsed
                  ? isAr
                    ? "توسيع القائمة الجانبية"
                    : "Expand sidebar"
                  : isAr
                    ? "طي القائمة الجانبية"
                    : "Collapse sidebar"
              }
              title={
                isSidebarCollapsed
                  ? isAr
                    ? "توسيع القائمة"
                    : "Expand sidebar"
                  : isAr
                    ? "طي القائمة لتوسيع مساحة العمل"
                    : "Collapse sidebar for widescreen"
              }
              className="p-2 rounded-xl text-slate-400 hover:text-purple-900 hover:bg-purple-50 border border-transparent hover:border-purple-100 transition-colors cursor-pointer shrink-0"
            >
              {isSidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Grouped Navigation Sections */}
          {groupedSections.map((section, secIdx) => (
            <div
              key={section.id}
              className={`space-y-1 ${
                secIdx > 0 && isSidebarCollapsed
                  ? "pt-2 border-t border-slate-100"
                  : ""
              }`}
            >
              {!isSidebarCollapsed && (
                <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {isAr ? section.labelAr : section.labelEn}
                </div>
              )}

              <nav className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentModule === item.id;
                  const label = resolveLabel(item);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={isSidebarCollapsed ? label : undefined}
                      onClick={() => setCurrentModule(item.id)}
                      className={`relative w-full flex items-center ${
                        isSidebarCollapsed
                          ? "justify-center px-2 py-2.5"
                          : "gap-3 px-3 py-2.5"
                      } rounded-xl text-[13px] font-semibold transition-all text-start cursor-pointer ${
                        isActive
                          ? "bg-indigo-50 text-indigo-700 font-bold border-s-2 border-indigo-600"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? "text-indigo-600" : "text-slate-400"
                        }`}
                      />
                      {!isSidebarCollapsed && (
                        <span className="truncate flex-1">{label}</span>
                      )}
                      {renderBadge(item.id, isActive, isSidebarCollapsed)}
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>

        {/* User Footer */}
        <div
          className={`p-3 border-t border-slate-200/80 bg-slate-50/60 flex items-center ${
            isSidebarCollapsed ? "justify-center" : "justify-between gap-2"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-purple-900 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
              {currentUser?.userNameAr?.charAt(0) ||
                currentUser?.username?.charAt(0) ||
                "م"}
            </div>
            {!isSidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <div className="font-extrabold text-xs text-slate-900 truncate">
                  {currentUser?.userNameAr ||
                    currentUser?.username ||
                    t("roles.user", { lng: lang })}
                </div>
                <div className="text-[10px] text-purple-700 font-bold truncate">
                  {currentUser?.role === "ADMIN"
                    ? t("roles.adminFull", { lng: lang })
                    : currentUser?.role === "SUPERVISOR"
                      ? t("roles.supervisor", { lng: lang })
                      : t("roles.rep", { lng: lang })}
                </div>
              </div>
            )}
          </div>
          {!isSidebarCollapsed && (
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-purple-900 hover:bg-purple-100 transition-colors cursor-pointer"
              title={
                isAr ? "تعديل الملف الشخصي والأمان" : "Edit Profile & Security"
              }
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto space-y-6">
          {/* Universal Workspace Context & Breadcrumb Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-2.5 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg border border-indigo-200 transition-colors cursor-pointer"
              >
                <Menu className="w-4 h-4 text-indigo-600" />
                <span>{t("nav.adminMenu", { lng: lang })}</span>
              </button>

              <div className="flex items-center gap-1.5 text-xs min-w-0">
                {activeSectionMeta && (
                  <>
                    <span className="hidden sm:inline font-semibold text-slate-400 truncate">
                      {isAr
                        ? activeSectionMeta.labelAr
                        : activeSectionMeta.labelEn}
                    </span>
                    <BreadcrumbChevron className="hidden sm:inline w-3.5 h-3.5 text-slate-300 shrink-0" />
                  </>
                )}
                <span className="font-bold text-slate-900 truncate">
                  {activeNavItem ? resolveLabel(activeNavItem) : currentModule}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {pendingApprovalCount > 0 && currentModule !== "workflows" && (
                <button
                  type="button"
                  onClick={() => setCurrentModule("workflows")}
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[11px] font-bold cursor-pointer"
                >
                  <span>
                    {isAr
                      ? `${pendingApprovalCount} اعتماد معلق`
                      : `${pendingApprovalCount} Pending`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="md:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-[11px] font-bold text-slate-600 transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-indigo-600" />
                <span>{isAr ? "بحث" : "Search"}</span>
              </button>
            </div>
          </div>

          <React.Suspense
            fallback={
              <div className="flex items-center justify-center p-12 text-sm text-slate-500 font-bold">
                {t("common.loading", { lng: lang })}
              </div>
            }
          >
            {renderModuleContent()}
          </React.Suspense>
        </div>
      </main>

      {/* User Profile Modal */}
      <UserProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
      />

      {/* Global Ctrl+K Command Palette */}
      <CommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        lang={lang}
        navItems={visibleMenuItems.map((m) => ({
          id: m.id,
          label: resolveLabel(m),
        }))}
        procedures={procedures || []}
        workflowInstances={workflowInstances || []}
        announcements={announcements || []}
        savedReports={savedReports || []}
        onNavigate={(modId) => setCurrentModule(modId)}
      />

      {/* Built-in Provider-Agnostic Smart AI Copilot Drawer */}
      <PortalAiDrawer
        isOpen={aiDrawerOpen}
        onClose={() => setAiDrawerOpen(false)}
        lang={lang}
        onAskAssistant={askPortalAssistant}
        onNavigate={(modId) => setCurrentModule(modId)}
      />
    </div>
  );
};

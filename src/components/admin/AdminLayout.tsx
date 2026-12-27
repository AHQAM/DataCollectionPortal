import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useApp } from "../../context/AppContext";
import {
  LayoutDashboard,
  BarChart3,
  ClipboardCheck,
  FileText,
  UploadCloud,
  Users,
  Smartphone,
  Layers,
  FileSpreadsheet,
  Archive,
  ShieldCheck,
  Settings,
  Building2,
  Network,
  Megaphone,
  Menu,
  Search,
  X,
  Sliders,
} from "lucide-react";
import { lazyWithRetry } from "../../utils/lazyWithRetry";

const AdminDashboard = lazyWithRetry(
  () => import("./AdminDashboard"),
  "AdminDashboard",
);
const AdminWorkflows = lazyWithRetry(
  () => import("./AdminWorkflows"),
  "AdminWorkflows",
);
const AdminAnnouncements = lazyWithRetry(
  () => import("./AdminAnnouncements"),
  "AdminAnnouncements",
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

import { UserProfileModal } from "../common/UserProfileModal";
import { resolveEffectivePermissions } from "../../utils/orgPermissions";
import { CommandPalette } from "./CommandPalette";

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
  } = useApp();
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
        const acked = (announcementAcks || []).some(
          (a) =>
            a.announcementId === ann.announcementId &&
            a.userId === currentUser.userId,
        );
        return !acked;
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
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const menuItems = [
    {
      id: "dashboard",
      label: t("nav.dashboard", { lng: lang }),
      icon: LayoutDashboard,
      allowedRoles: ["ADMIN", "SUPERVISOR"],
    },
    {
      id: "workflows",
      label: t("nav.workflows", { lng: lang }),
      icon: ClipboardCheck,
      allowedRoles: ["ADMIN", "SUPERVISOR", "REP"],
    },
    {
      id: "announcements",
      label: lang === "ar" ? "التعميمات والسياسات" : "Company Hub",
      icon: Megaphone,
      allowedRoles: ["ADMIN", "SUPERVISOR", "REP"],
    },
    {
      id: "bi_hub",
      label: t("nav.biHub", { lng: lang }),
      icon: BarChart3,
      allowedRoles: ["ADMIN", "SUPERVISOR"],
      allowCustomPermission: effectivePerms.canViewBi,
    },
    {
      id: "organization",
      label: t("nav.organization", { lng: lang }),
      icon: Network,
      allowedRoles: ["ADMIN"],
      allowCustomPermission: effectivePerms.canManageOrg,
    },
    {
      id: "branches",
      label: t("nav.branches", { lng: lang }),
      icon: Building2,
      allowedRoles: ["ADMIN"],
    },
    {
      id: "supervisor_matrix",
      label: t("nav.supervisorMatrix", { lng: lang }),
      icon: ShieldCheck,
      allowedRoles: ["ADMIN"],
    },
    {
      id: "users",
      label: t("nav.users", { lng: lang }),
      icon: Users,
      allowedRoles: ["ADMIN"],
    },
    {
      id: "requests",
      label: t("nav.requests", { lng: lang }),
      icon: FileText,
      allowedRoles: ["ADMIN", "SUPERVISOR"],
    },
    {
      id: "import",
      label: t("nav.import", { lng: lang }),
      icon: UploadCloud,
      allowedRoles: ["ADMIN"],
    },
    {
      id: "devices",
      label: t("nav.devices", { lng: lang }),
      icon: Smartphone,
      allowedRoles: ["ADMIN"],
    },
    {
      id: "assignments",
      label: t("nav.assignments", { lng: lang }),
      icon: Layers,
      allowedRoles: ["ADMIN"],
    },
    {
      id: "reports",
      label: t("nav.reports", { lng: lang }),
      icon: FileSpreadsheet,
      allowedRoles: ["ADMIN", "SUPERVISOR"],
    },
    {
      id: "archive",
      label: t("nav.archive", { lng: lang }),
      icon: Archive,
      allowedRoles: ["ADMIN", "SUPERVISOR"],
    },
    {
      id: "audit",
      label: t("nav.audit", { lng: lang }),
      icon: ShieldCheck,
      allowedRoles: ["ADMIN"],
    },
    {
      id: "settings",
      label: t("nav.settings", { lng: lang }),
      icon: Settings,
      allowedRoles: ["ADMIN"],
    },
  ];

  const visibleMenuItems = menuItems.filter(
    (item) =>
      item.allowedRoles.includes(currentUser?.role || "") ||
      Boolean(
        "allowCustomPermission" in item && item.allowCustomPermission === true,
      ),
  );

  const handleOpenFormBuilder = (requestId: string) => {
    setActiveBuilderRequestId(requestId);
    setCurrentModule("form_builder");
  };

  const handleOpenImportWizard = (requestId: string) => {
    setActiveImportRequestId(requestId);
    setCurrentModule("import");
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
      case "announcements":
        return <AdminAnnouncements />;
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
      case "audit":
        return <AdminAuditLogs />;
      case "settings":
        return <AdminSettings />;
      default:
        return <AdminDashboard onNavigate={(mod) => setCurrentModule(mod)} />;
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] bg-slate-100/90 text-slate-900 relative">
      {/* Mobile Drawer (Only shown on < lg when isSidebarOpen is true) */}
      {isSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop */}
          <div
            onClick={() => setIsSidebarOpen(false)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                setIsSidebarOpen(false);
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={t("common.close")}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
          />

          {/* Drawer Body */}
          <aside className="relative w-72 max-w-[85vw] h-full bg-white shadow-2xl flex flex-col justify-between z-10 border-e border-slate-200 animate-in slide-in-from-start duration-200">
            <div>
              {/* Drawer Top Bar */}
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <div className="text-xs font-extrabold uppercase tracking-wider text-purple-900 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-purple-700" />
                  <span>{t("nav.managementPortal", { lng: lang })}</span>
                </div>
                <button
                  onClick={() => setIsSidebarOpen(false)}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Navigation Links */}
              <div className="p-3 overflow-y-auto max-h-[calc(100vh-140px)]">
                <nav className="space-y-1">
                  {visibleMenuItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentModule === item.id;

                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setCurrentModule(item.id);
                          setIsSidebarOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-start cursor-pointer ${
                          isActive
                            ? "bg-purple-900 text-white shadow-xs font-extrabold"
                            : "text-slate-600 hover:bg-slate-100 hover:text-purple-950"
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-slate-400"}`}
                        />
                        <span className="truncate flex-1">{item.label}</span>
                        {item.id === "workflows" &&
                          pendingApprovalCount > 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                isActive
                                  ? "bg-white text-purple-900"
                                  : "bg-amber-500 text-white"
                              }`}
                            >
                              {pendingApprovalCount}
                            </span>
                          )}
                        {item.id === "announcements" &&
                          pendingAnnouncementCount > 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                isActive
                                  ? "bg-white text-purple-900"
                                  : "bg-rose-500 text-white"
                              }`}
                            >
                              {pendingAnnouncementCount}
                            </span>
                          )}
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>

            {/* Mobile Drawer Footer with Current User */}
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
                onClick={() => {
                  setShowProfileModal(true);
                  setIsSidebarOpen(false);
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:text-purple-900 hover:bg-purple-100 transition-colors cursor-pointer"
                title={lang === "ar" ? "الملف الشخصي" : "Profile"}
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Sidebar (Permanently docked in the grid on lg screens) */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-white border-e border-slate-200 sticky top-16 h-[calc(100vh-4rem)] flex-col justify-between z-20">
        <div className="p-4 overflow-y-auto">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="w-full mb-3 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 hover:bg-purple-50 border border-slate-200 hover:border-purple-200 text-xs font-bold text-slate-500 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-purple-700 shrink-0" />
              <span>{lang === "ar" ? "بحث سريع..." : "Quick search..."}</span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-slate-500">
              Ctrl K
            </kbd>
          </button>

          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 px-3 mb-2">
            {t("nav.managementPortal", { lng: lang })}
          </div>

          <nav className="space-y-1">
            {visibleMenuItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentModule === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setCurrentModule(item.id);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-start cursor-pointer ${
                    isActive
                      ? "bg-purple-900 text-white shadow-xs font-extrabold"
                      : "text-slate-600 hover:bg-slate-100 hover:text-purple-950"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-slate-400"}`}
                  />
                  <span className="truncate flex-1">{item.label}</span>
                  {item.id === "workflows" && pendingApprovalCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        isActive
                          ? "bg-white text-purple-900"
                          : "bg-amber-500 text-white"
                      }`}
                    >
                      {pendingApprovalCount}
                    </span>
                  )}
                  {item.id === "announcements" &&
                    pendingAnnouncementCount > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          isActive
                            ? "bg-white text-purple-900"
                            : "bg-rose-500 text-white"
                        }`}
                      >
                        {pendingAnnouncementCount}
                      </span>
                    )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Info Bar at bottom of desktop sidebar */}
        <div className="p-3.5 border-t border-slate-200/80 bg-slate-50/50 flex items-center justify-between">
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
            onClick={() => setShowProfileModal(true)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-purple-900 hover:bg-purple-100 transition-colors cursor-pointer"
            title={
              lang === "ar"
                ? "تعديل الملف الشخصي والأمان"
                : "Edit Profile & Security"
            }
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Admin Content View Area */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        {/* Mobile Toggle Button */}
        <div className="lg:hidden mb-4 flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="flex items-center gap-2 text-xs font-bold text-purple-900 bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-lg border border-purple-200 transition-colors"
          >
            <Menu className="w-4 h-4 text-purple-700" />
            <span>{t("nav.adminMenu", { lng: lang })}</span>
          </button>
          <span className="text-xs font-bold text-purple-900">
            {menuItems.find((m) => m.id === currentModule)?.label || ""}
          </span>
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
        navItems={visibleMenuItems.map((m) => ({ id: m.id, label: m.label }))}
        procedures={procedures || []}
        workflowInstances={workflowInstances || []}
        announcements={announcements || []}
        savedReports={savedReports || []}
        onNavigate={(modId) => setCurrentModule(modId)}
      />
    </div>
  );
};

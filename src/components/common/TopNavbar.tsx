import React, { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useApp } from "../../context/AppContext";
import { PWAInstallBanner } from "./PWAInstallBanner";
import { BroadcastNotificationModal } from "../admin/BroadcastNotificationModal";
import { UserProfileModal } from "./UserProfileModal";
import {
  Globe,
  UserCheck,
  Bell,
  LogOut,
  Shield,
  Smartphone,
  Radio,
  User,
  CheckCheck,
  Layers,
  Search,
  Sparkles,
} from "lucide-react";

export const TopNavbar: React.FC = () => {
  const { t } = useTranslation();
  const {
    lang,
    setLang,
    dir,
    notifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    currentUser,
    users,
    quickSwitchUser,
    logout,
  } = useApp();

  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const roleMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (roleMenuRef.current && !roleMenuRef.current.contains(target)) {
        setShowRoleMenu(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(target)) {
        setShowNotifMenu(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowRoleMenu(false);
        setShowNotifMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const closeAllMenus = () => {
    setShowRoleMenu(false);
    setShowNotifMenu(false);
  };

  const userNotifications = notifications.filter(
    (n) =>
      !currentUser ||
      n.userId === currentUser.userId ||
      currentUser.role === "ADMIN",
  );

  const unreadCount = userNotifications.filter(
    (n) => n.status !== "READ",
  ).length;

  const isAdminOrSupervisor =
    currentUser?.role === "ADMIN" || currentUser?.role === "SUPERVISOR";

  const triggerGlobalSearch = () => {
    window.dispatchEvent(new CustomEvent("portal:open-command-palette"));
  };

  const triggerAiCopilot = () => {
    window.dispatchEvent(new CustomEvent("portal:open-ai-copilot"));
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md text-slate-900 border-b border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="w-full px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand & Identity */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-700 flex items-center justify-center text-white shadow-sm shadow-indigo-500/20 shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-sm sm:text-[15px] leading-tight tracking-tight text-slate-900 truncate">
              <span>{t("common.appTitle", { lng: lang })}</span>
            </div>
            <div className="hidden sm:block text-[11px] font-medium text-slate-500 truncate">
              {lang === "ar"
                ? "الإجراءات الداخلية • سلاسل الاعتماد • ذكاء الأعمال"
                : "Internal Procedures • Approvals • Merchandising BI"}
            </div>
          </div>
        </div>

        {/* Center Global Search Bar (when authenticated) */}
        {currentUser && (
          <button
            type="button"
            onClick={triggerGlobalSearch}
            className="hidden md:flex items-center justify-between gap-3 w-full max-w-md h-9 px-3.5 rounded-xl bg-slate-100/80 hover:bg-slate-100 border border-slate-200/80 hover:border-indigo-300 text-xs text-slate-500 transition-all cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate font-medium">
                {lang === "ar"
                  ? "ابحث في الإجراءات، الطلبات، التعميمات، تقارير BI..."
                  : "Search procedures, requests, policies, BI reports..."}
              </span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-mono font-bold text-slate-500 shrink-0">
              Ctrl K
            </kbd>
          </button>
        )}

        {/* Utility Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Built-in Smart AI Copilot Button */}
          {currentUser && (
            <button
              type="button"
              onClick={triggerAiCopilot}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-extrabold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-xs transition-all cursor-pointer"
              title={
                lang === "ar"
                  ? "افتح المساعد الذكي للعمليات"
                  : "Open Smart Operations Copilot"
              }
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {lang === "ar" ? "المساعد الذكي" : "Ask AI"}
              </span>
            </button>
          )}

          {/* Language Switcher */}
          <button
            type="button"
            onClick={() => {
              setLang(lang === "ar" ? "en" : "ar");
              closeAllMenus();
            }}
            className="flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-bold bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-indigo-600" />
            <span>{t("common.langToggle", { lng: lang })}</span>
          </button>

          {/* PWA Install Button */}
          <div className="hidden xl:block">
            <PWAInstallBanner variant="button" />
          </div>

          {/* Quick Role Switcher Dropdown - ONLY FOR ADMIN (QA Tools) */}
          {currentUser?.role === "ADMIN" && (
            <div className="relative" ref={roleMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setShowRoleMenu((prev) => !prev);
                  setShowNotifMenu(false);
                }}
                className="flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 text-indigo-800 transition-colors cursor-pointer"
                title={t("topNavbar.qaSwitcher", { lng: lang })}
              >
                <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                <span className="hidden lg:inline">
                  {t("roles.admin", { lng: lang })}
                </span>
              </button>

              {showRoleMenu && (
                <div
                  className={`absolute ${
                    dir === "rtl" ? "left-0" : "right-0"
                  } mt-2 w-72 bg-white text-slate-800 rounded-2xl shadow-xl border border-slate-200 py-2 z-50 text-xs`}
                >
                  <div className="px-3.5 py-2 font-bold text-slate-500 border-b border-slate-100 flex items-center justify-between">
                    <span>{t("topNavbar.qaModalTitle", { lng: lang })}</span>
                    <span className="text-[10px] px-1.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-md font-bold">
                      QA Tools
                    </span>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {users.map((u) => {
                      const isSelected = currentUser?.userId === u.userId;
                      return (
                        <button
                          key={u.userId}
                          type="button"
                          onClick={() => {
                            quickSwitchUser(u.userId);
                            setShowRoleMenu(false);
                          }}
                          className={`w-full text-start px-3.5 py-2.5 hover:bg-slate-50 flex items-center justify-between transition-colors cursor-pointer ${
                            isSelected ? "bg-indigo-50/70 font-bold" : ""
                          }`}
                        >
                          <div className="min-w-0 flex-1 me-2">
                            <div className="font-bold text-slate-800 flex items-center gap-1.5 truncate">
                              {u.role === "ADMIN" ? (
                                <Shield className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                              ) : u.role === "SUPERVISOR" ? (
                                <UserCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                              ) : (
                                <Smartphone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              )}
                              <span className="truncate">
                                {lang === "ar"
                                  ? u.userNameAr
                                  : u.userNameEn || u.userNameAr}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {u.role === "ADMIN"
                                ? t("topNavbar.adminRoleDesc", { lng: lang })
                                : u.role === "SUPERVISOR"
                                  ? t("topNavbar.supervisorRoleDesc", {
                                      lng: lang,
                                      branch:
                                        lang === "ar"
                                          ? u.branchNameAr || u.branchId
                                          : u.branchNameEn ||
                                            u.branchNameAr ||
                                            u.branchId,
                                    })
                                  : t("topNavbar.userRoleDesc", {
                                      lng: lang,
                                      region: u.regionNo,
                                      branch:
                                        lang === "ar"
                                          ? u.branchNameAr || u.branchId
                                          : u.branchNameEn ||
                                            u.branchNameAr ||
                                            u.branchId,
                                    })}
                            </div>
                          </div>
                          {(() => {
                            const isLocked = Boolean(
                              u.lockedUntil &&
                              new Date(u.lockedUntil) > new Date(),
                            );
                            return (
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold shrink-0 ${
                                  u.role === "ADMIN"
                                    ? "bg-indigo-100 text-indigo-800"
                                    : u.role === "SUPERVISOR"
                                      ? "bg-sky-100 text-sky-800"
                                      : isLocked
                                        ? "bg-rose-100 text-rose-800"
                                        : u.mustChangePassword
                                          ? "bg-amber-100 text-amber-800"
                                          : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {isLocked
                                  ? t("topNavbar.statusLocked", { lng: lang })
                                  : u.mustChangePassword
                                    ? t("topNavbar.statusNewPw", { lng: lang })
                                    : u.role}
                              </span>
                            );
                          })()}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Broadcast Notification Button */}
          {isAdminOrSupervisor && (
            <button
              type="button"
              onClick={() => setShowBroadcastModal(true)}
              className="w-9 h-9 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200/80 text-amber-700 flex items-center justify-center transition-colors cursor-pointer"
              title={t("topNavbar.broadcast", { lng: lang })}
            >
              <Radio className="w-4 h-4" />
            </button>
          )}

          {/* Notifications Bell */}
          {currentUser && (
            <div className="relative" ref={notifMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setShowNotifMenu((prev) => !prev);
                  setShowRoleMenu(false);
                }}
                className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center relative transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -end-1 bg-rose-500 text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center ring-2 ring-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifMenu && (
                <div
                  className={`absolute ${
                    dir === "rtl" ? "left-0" : "right-0"
                  } mt-2 w-80 sm:w-96 bg-white text-slate-800 rounded-2xl shadow-xl border border-slate-200 p-3 z-50 text-xs`}
                >
                  <div className="font-bold text-sm text-slate-900 pb-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span>{t("topNavbar.notifications", { lng: lang })}</span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                          {unreadCount} {lang === "ar" ? "جديد" : "new"}
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          markAllNotificationsAsRead(currentUser?.userId)
                        }
                        className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                        title={
                          lang === "ar"
                            ? "تحديد الكل كمقروء"
                            : "Mark all as read"
                        }
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>
                          {lang === "ar" ? "قراءة الكل" : "Mark all read"}
                        </span>
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 mt-1">
                    {userNotifications.length === 0 ? (
                      <div className="py-8 text-center text-slate-400">
                        <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        <p>
                          {lang === "ar"
                            ? "لا توجد إشعارات حالياً"
                            : "No notifications currently"}
                        </p>
                      </div>
                    ) : (
                      userNotifications.slice(0, 10).map((notif) => {
                        const isUnread = notif.status !== "READ";
                        return (
                          <div
                            key={notif.notificationId}
                            onClick={() => {
                              if (isUnread) {
                                markNotificationAsRead(notif.notificationId);
                              }
                            }}
                            onKeyDown={(event) => {
                              if (
                                isUnread &&
                                (event.key === "Enter" || event.key === " ")
                              ) {
                                markNotificationAsRead(notif.notificationId);
                              }
                            }}
                            role={isUnread ? "button" : undefined}
                            tabIndex={isUnread ? 0 : undefined}
                            className={`p-2.5 rounded-xl transition-colors cursor-pointer ${
                              isUnread
                                ? "bg-indigo-50/60 hover:bg-indigo-50 border-s-2 border-indigo-600"
                                : "hover:bg-slate-50"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div
                                className={`text-xs ${
                                  isUnread
                                    ? "font-bold text-slate-900"
                                    : "font-medium text-slate-700"
                                }`}
                              >
                                {lang === "ar" ? notif.titleAr : notif.titleEn}
                              </div>
                              {isUnread && (
                                <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0 mt-1" />
                              )}
                            </div>
                            <div className="text-slate-600 text-[11px] mt-0.5 line-clamp-2">
                              {lang === "ar" ? notif.bodyAr : notif.bodyEn}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1.5 flex items-center justify-between">
                              <span>
                                {new Date(notif.sentAt).toLocaleDateString(
                                  lang === "ar" ? "ar-SA" : "en-US",
                                  {
                                    month: "short",
                                    day: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  },
                                )}
                              </span>
                              {isUnread && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    markNotificationAsRead(
                                      notif.notificationId,
                                    );
                                  }}
                                  className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold hover:underline"
                                >
                                  {lang === "ar" ? "تحديد كمقروء" : "Mark read"}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* User Profile Button */}
          {currentUser && (
            <button
              type="button"
              onClick={() => {
                setShowProfileModal(true);
                closeAllMenus();
              }}
              className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
              title={
                lang === "ar"
                  ? "الملف الشخصي والأمان"
                  : "User Profile & Security"
              }
            >
              <User className="w-4 h-4" />
            </button>
          )}

          {/* Logout */}
          {currentUser && (
            <button
              type="button"
              onClick={logout}
              className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-600 hover:text-rose-700 flex items-center justify-center transition-colors cursor-pointer"
              title={t("topNavbar.logout", { lng: lang })}
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <BroadcastNotificationModal
        isOpen={showBroadcastModal}
        onClose={() => setShowBroadcastModal(false)}
      />

      <UserProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
      />
    </header>
  );
};

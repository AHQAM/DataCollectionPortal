import React from "react";
import { useTranslation } from "react-i18next";
import { CustomRole, Department, User } from "../../../types";
import {
  Smartphone,
  Lock,
  CheckCircle2,
  KeyRound,
  Unlock,
  Trash2,
} from "lucide-react";

interface UserTableRowProps {
  user: User;
  lang?: "ar" | "en";
  departments?: Department[];
  roles?: CustomRole[];
  onResetPassword: (userId: string) => void;
  onUnlockUser: (userId: string) => void;
  onReleaseDevice: (userId: string) => void;
  onDeleteUser?: (userId: string) => void;
  onDeactivateUser?: (user: User) => void;
}

export const UserTableRow: React.FC<UserTableRowProps> = ({
  user,
  lang,
  departments = [],
  roles = [],
  onResetPassword,
  onUnlockUser,
  onReleaseDevice,
  onDeleteUser,
  onDeactivateUser,
}) => {
  const { t, i18n } = useTranslation();
  const currentLang =
    (lang as "ar" | "en") || (i18n.language as "ar" | "en") || "ar";

  const userDepartment = user.departmentId
    ? departments.find((d) => d.departmentId === user.departmentId)
    : undefined;
  const userCustomRoles = (user.customRoleIds || [])
    .map((rId) => roles.find((r) => r.roleId === rId))
    .filter((r): r is CustomRole => Boolean(r));

  const isLocked = user.lockedUntil && new Date(user.lockedUntil) > new Date();
  const isDeviceBound =
    user.deviceBindingStatus === "BOUND" ||
    !!user.boundDeviceId ||
    !!user.boundDeviceIdHash;

  return (
    <tr className="hover:bg-slate-50/80 transition-all">
      <td className="px-4 py-3.5">
        <div className="font-extrabold text-slate-900">{user.userNameAr}</div>
        <div className="text-[10px] text-slate-400 font-mono">
          {user.userNo || user.role} • {user.userNameEn || ""}
        </div>
      </td>

      <td className="px-4 py-3.5 font-mono font-bold text-purple-950">
        #{user.regionNo}
      </td>

      <td className="px-4 py-3.5">
        <div className="flex flex-wrap gap-1">
          {(user.allowedRegionNos || [user.regionNo]).map((reg) => (
            <span
              key={reg}
              className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 font-mono text-[10px] font-bold border border-purple-200"
            >
              #{reg}
            </span>
          ))}
        </div>
      </td>

      <td className="px-4 py-3.5 text-slate-700">
        <div>
          {currentLang === "ar" ? user.branchNameAr : user.branchNameEn}
        </div>
        {(userDepartment || userCustomRoles.length > 0) && (
          <div className="flex flex-wrap items-center gap-1 mt-1">
            {userDepartment && (
              <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 text-[10px] font-bold border border-indigo-200">
                {currentLang === "ar"
                  ? userDepartment.nameAr
                  : userDepartment.nameEn || userDepartment.nameAr}
              </span>
            )}
            {userCustomRoles.map((r) => (
              <span
                key={r.roleId}
                className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold border border-emerald-200"
              >
                {currentLang === "ar" ? r.nameAr : r.nameEn || r.nameAr}
              </span>
            ))}
          </div>
        )}
      </td>

      <td className="px-4 py-3.5">
        {isDeviceBound ? (
          <div>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              <Smartphone className="w-3 h-3" />
              <span>{user.boundDeviceLabel || "Google Pixel"}</span>
            </span>
            <span className="block text-[9px] text-slate-400 font-mono truncate max-w-[120px] mt-0.5">
              {user.boundDeviceIdHash?.slice(0, 16) || "Active"}
            </span>
          </div>
        ) : (
          <span className="text-[10px] text-slate-400 font-semibold">
            {t("users.unbound", { lng: currentLang })}
          </span>
        )}
      </td>

      <td className="px-4 py-3.5">
        <div className="space-y-1">
          {user.isActive === false ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
              <Lock className="w-3 h-3" />
              <span>{currentLang === "ar" ? "معطل" : "Deactivated"}</span>
            </span>
          ) : isLocked ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
              <Lock className="w-3 h-3" />
              <span>{t("users.lockedOut", { lng: currentLang })}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3 h-3" />
              <span>{t("users.active", { lng: currentLang })}</span>
            </span>
          )}

          {user.mustChangePassword && (
            <span className="block text-[9px] font-bold text-amber-700">
              {t("users.pendingPasswordChange", { lng: currentLang })}
            </span>
          )}
        </div>
      </td>

      <td className="px-4 py-3.5 text-center">
        <div className="flex items-center justify-center gap-1.5">
          {/* Generate a one-time temporary password */}
          <button
            onClick={() => onResetPassword(user.userId)}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
            title={t("users.generateTempPassword", { lng: currentLang })}
          >
            <KeyRound className="w-3.5 h-3.5" />
          </button>

          {/* Unlock Account if Locked */}
          {isLocked && (
            <button
              onClick={() => onUnlockUser(user.userId)}
              className="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold"
              title={t("users.unlockAccount", { lng: currentLang })}
            >
              <Unlock className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Release Bound Device */}
          {isDeviceBound && (
            <button
              onClick={() => onReleaseDevice(user.userId)}
              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold border border-rose-200"
              title={t("users.unlinkDevice", { lng: currentLang })}
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Delete User */}
          {(onDeleteUser || onDeactivateUser) && (
            <button
              onClick={() => {
                if (onDeleteUser) onDeleteUser(user.userId);
                else if (onDeactivateUser) onDeactivateUser(user);
              }}
              className="p-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold"
              title={
                t("users.deleteUser", { lng: currentLang }) || "Delete User"
              }
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
};

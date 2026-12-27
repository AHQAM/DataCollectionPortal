import React, { useMemo } from "react";
import { X, CheckCircle2, Clock, Download, Users } from "lucide-react";
import * as XLSX from "@e965/xlsx";
import {
  AnnouncementAcknowledgement,
  CompanyAnnouncement,
  Department,
  User,
} from "../../../types";

interface AnnouncementComplianceModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  announcement: CompanyAnnouncement | null;
  acks: AnnouncementAcknowledgement[];
  users: User[];
  departments: Department[];
}

function sanitizeCell(val: string): string {
  return /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
}

export const AnnouncementComplianceModal: React.FC<
  AnnouncementComplianceModalProps
> = ({ isOpen, onClose, lang, announcement, acks, users, departments }) => {
  const isAr = lang === "ar";

  const deptMap = useMemo(() => {
    const map = new Map<string, string>();
    departments.forEach((d) =>
      map.set(d.departmentId, isAr ? d.nameAr : d.nameEn || d.nameAr),
    );
    return map;
  }, [departments, isAr]);

  const { targetUsers, ackByUser } = useMemo(() => {
    if (!announcement) {
      return {
        targetUsers: [] as User[],
        ackByUser: new Map<string, AnnouncementAcknowledgement>(),
      };
    }
    const vis = announcement.visibility;
    const matched = users.filter((u) => {
      if (u.isActive === false) return false;
      if (
        vis?.departmentIds &&
        vis.departmentIds.length > 0 &&
        (!u.departmentId || !vis.departmentIds.includes(u.departmentId))
      ) {
        return false;
      }
      if (
        vis?.branchIds &&
        vis.branchIds.length > 0 &&
        (!u.branchId || !vis.branchIds.includes(u.branchId))
      ) {
        return false;
      }
      if (vis?.roleIds && vis.roleIds.length > 0) {
        const userRoles = u.customRoleIds || [];
        const hasMatch = vis.roleIds.some(
          (r) => userRoles.includes(r) || u.role === r,
        );
        if (!hasMatch) return false;
      }
      return true;
    });

    const map = new Map<string, AnnouncementAcknowledgement>();
    acks
      .filter((a) => a.announcementId === announcement.announcementId)
      .forEach((a) => map.set(a.userId, a));

    return { targetUsers: matched, ackByUser: map };
  }, [announcement, acks, users]);

  if (!isOpen || !announcement) return null;

  const acknowledgedCount = targetUsers.filter((u) =>
    ackByUser.has(u.userId),
  ).length;
  const totalTarget = targetUsers.length;
  const compliancePct =
    totalTarget > 0 ? Math.round((acknowledgedCount / totalTarget) * 100) : 0;

  const handleExportExcel = () => {
    const rows = targetUsers.map((u) => {
      const ack = ackByUser.get(u.userId);
      return {
        EmployeeId: sanitizeCell(u.userId),
        NameAr: sanitizeCell(u.userNameAr || u.username),
        NameEn: sanitizeCell(u.userNameEn || u.userNameAr || u.username),
        Department: sanitizeCell(
          u.departmentId ? deptMap.get(u.departmentId) || u.departmentId : "—",
        ),
        Status: ack ? "Acknowledged" : "Pending",
        AcknowledgedAt: ack ? ack.acknowledgedAt : "",
      };
    });
    const sheet = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Compliance");
    XLSX.writeFile(
      wb,
      `announcement-compliance-${announcement.announcementId}.xlsx`,
    );
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl rounded-2xl p-6 shadow-2xl border border-slate-200 max-h-[88vh] overflow-y-auto space-y-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-700" />
              <span>
                {isAr
                  ? "تقرير الالتزام وإقرارات القراءة"
                  : "Read Acknowledgement Compliance"}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? announcement.titleAr
                : announcement.titleEn || announcement.titleAr}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isAr ? "تصدير Excel" : "Export Excel"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? "إغلاق" : "Close"}
              className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary KPI Bar */}
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="text-lg font-extrabold text-emerald-800">
              {acknowledgedCount}
            </div>
            <div className="text-[11px] font-bold text-emerald-700">
              {isAr ? "أقروا بالقراءة" : "Acknowledged"}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
            <div className="text-lg font-extrabold text-amber-800">
              {Math.max(0, totalTarget - acknowledgedCount)}
            </div>
            <div className="text-[11px] font-bold text-amber-700">
              {isAr ? "بانتظار الإقرار" : "Pending"}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-purple-50 border border-purple-200">
            <div className="text-lg font-extrabold text-purple-900">
              {compliancePct}%
            </div>
            <div className="text-[11px] font-bold text-purple-700">
              {isAr ? "نسبة الالتزام" : "Compliance Rate"}
            </div>
          </div>
        </div>

        {/* Roster */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="p-2.5 text-start">
                  {isAr ? "الموظف" : "Employee"}
                </th>
                <th className="p-2.5 text-start">
                  {isAr ? "القسم" : "Department"}
                </th>
                <th className="p-2.5 text-start">
                  {isAr ? "الحالة" : "Status"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {targetUsers.map((u) => {
                const ack = ackByUser.get(u.userId);
                return (
                  <tr key={u.userId} className="hover:bg-slate-50/70">
                    <td className="p-2.5 font-bold text-slate-800">
                      {isAr
                        ? u.userNameAr || u.username
                        : u.userNameEn || u.userNameAr || u.username}
                    </td>
                    <td className="p-2.5 text-slate-500">
                      {u.departmentId
                        ? deptMap.get(u.departmentId) || u.departmentId
                        : "—"}
                    </td>
                    <td className="p-2.5">
                      {ack ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            {new Date(ack.acknowledgedAt).toLocaleDateString(
                              isAr ? "ar-SA" : "en-US",
                            )}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[10px]">
                          <Clock className="w-3 h-3" />
                          <span>{isAr ? "لم يقرأ بعد" : "Pending"}</span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

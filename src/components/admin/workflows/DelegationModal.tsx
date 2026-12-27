import React, { useMemo, useState } from "react";
import { X, UserCheck, CalendarClock, ShieldOff, Plus } from "lucide-react";
import { ApprovalDelegation, ProcedureDefinition, User } from "../../../types";

interface DelegationModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  currentUser: User | null;
  users: User[];
  procedures: ProcedureDefinition[];
  delegations: ApprovalDelegation[];
  onSaveDelegation: (payload: {
    delegatorUserId?: string;
    delegateUserId: string;
    startsAt: string;
    endsAt: string;
    procedureIds?: string[];
    reason?: string;
  }) => Promise<{ success: boolean; message?: string }>;
  onRevokeDelegation: (
    delegationId: string,
  ) => Promise<{ success: boolean; message?: string }>;
}

function toLocalDateInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const DelegationModal: React.FC<DelegationModalProps> = ({
  isOpen,
  onClose,
  lang,
  currentUser,
  users,
  procedures,
  delegations,
  onSaveDelegation,
  onRevokeDelegation,
}) => {
  const isAr = lang === "ar";
  const isAdmin = currentUser?.role === "ADMIN";
  const currentUserId = currentUser?.userId || "";

  const [delegatorUserId, setDelegatorUserId] = useState(currentUserId);
  const [delegateUserId, setDelegateUserId] = useState("");
  const [startDate, setStartDate] = useState(() =>
    toLocalDateInput(new Date()),
  );
  const [endDate, setEndDate] = useState(() =>
    toLocalDateInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
  );
  const [selectedProcedureIds, setSelectedProcedureIds] = useState<string[]>(
    [],
  );
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeUsers = useMemo(
    () => users.filter((u) => u.isActive !== false),
    [users],
  );

  const nowMs = Date.now();
  const activeDelegations = useMemo(
    () =>
      delegations
        .filter((d) => d.isActive && Date.parse(d.endsAt) > nowMs)
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)),
    [delegations, nowMs],
  );

  if (!isOpen) return null;

  const effectiveDelegator = isAdmin
    ? delegatorUserId || currentUserId
    : currentUserId;

  const toggleProc = (procId: string) => {
    setSelectedProcedureIds((prev) =>
      prev.includes(procId)
        ? prev.filter((id) => id !== procId)
        : [...prev, procId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!delegateUserId) {
      setError(
        isAr
          ? "يرجى اختيار الموظف المفوّض."
          : "Please select a delegate employee.",
      );
      return;
    }
    const startsIso = new Date(`${startDate}T00:00:00.000Z`).toISOString();
    const endsIso = new Date(`${endDate}T23:59:59.000Z`).toISOString();
    if (Date.parse(endsIso) <= Date.parse(startsIso)) {
      setError(
        isAr
          ? "تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية."
          : "End date must be after start date.",
      );
      return;
    }

    setSaving(true);
    try {
      const res = await onSaveDelegation({
        ...(isAdmin ? { delegatorUserId: effectiveDelegator } : {}),
        delegateUserId,
        startsAt: startsIso,
        endsAt: endsIso,
        procedureIds: selectedProcedureIds,
        reason: reason.trim() || undefined,
      });
      if (res.success) {
        setDelegateUserId("");
        setSelectedProcedureIds([]);
        setReason("");
      } else {
        setError(res.message || "Failed to save delegation.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl rounded-2xl p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-purple-700" />
            <span>
              {isAr
                ? "تفويض الاعتمادات (إجازة / خارج المكتب)"
                : "Out-of-Office Approval Delegation"}
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? "إغلاق" : "Close"}
            className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active Delegations */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              {isAr
                ? `التفويضات النشطة (${activeDelegations.length})`
                : `Active Delegations (${activeDelegations.length})`}
            </span>
          </div>

          {activeDelegations.length === 0 ? (
            <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
              {isAr
                ? "لا توجد تفويضات نشطة حالياً. سيتم توجيه طلبات الاعتماد للمعتمد الأصلي مباشرة."
                : "No active delegations right now. Approval requests route directly to the primary approver."}
            </div>
          ) : (
            <div className="space-y-2">
              {activeDelegations.map((del) => {
                const canRevoke =
                  isAdmin || del.delegatorUserId === currentUserId;
                const isIncoming = del.delegateUserId === currentUserId;
                return (
                  <div
                    key={del.delegationId}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-extrabold text-slate-900">
                        {isAr
                          ? del.delegatorNameAr || del.delegatorUserId
                          : del.delegatorNameEn ||
                            del.delegatorNameAr ||
                            del.delegatorUserId}{" "}
                        →{" "}
                        <span className="text-purple-800">
                          {isAr
                            ? del.delegateNameAr || del.delegateUserId
                            : del.delegateNameEn ||
                              del.delegateNameAr ||
                              del.delegateUserId}
                        </span>
                        {isIncoming && (
                          <span className="ms-2 px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px]">
                            {isAr ? "مفوّض إليك" : "Delegated to you"}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {new Date(del.startsAt).toLocaleDateString(
                          isAr ? "ar-SA" : "en-US",
                        )}{" "}
                        —{" "}
                        {new Date(del.endsAt).toLocaleDateString(
                          isAr ? "ar-SA" : "en-US",
                        )}
                        {del.reason ? ` • ${del.reason}` : ""}
                      </div>
                    </div>
                    {canRevoke && (
                      <button
                        type="button"
                        onClick={() => onRevokeDelegation(del.delegationId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[11px] cursor-pointer"
                      >
                        <ShieldOff className="w-3.5 h-3.5" />
                        <span>{isAr ? "إلغاء التفويض" : "Revoke"}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Create Delegation Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-3 pt-3 border-t border-slate-100 text-xs"
        >
          <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5 text-purple-700" />
            <span>
              {isAr ? "إضافة تفويض جديد" : "Configure New Delegation"}
            </span>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {isAdmin && (
              <div>
                <label
                  htmlFor="del-delegator"
                  className="block font-bold text-slate-700 mb-1"
                >
                  {isAr ? "المعتمد الأصلي (المفوِّض)" : "Original Approver"}
                </label>
                <select
                  id="del-delegator"
                  value={effectiveDelegator}
                  onChange={(e) => setDelegatorUserId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white"
                >
                  {activeUsers.map((u) => (
                    <option key={u.userId} value={u.userId}>
                      {isAr
                        ? u.userNameAr || u.username
                        : u.userNameEn || u.userNameAr || u.username}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={isAdmin ? "" : "sm:col-span-2"}>
              <label
                htmlFor="del-delegate"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "الموظف المفوَّض (البديل)" : "Delegate Approver"}
              </label>
              <select
                id="del-delegate"
                value={delegateUserId}
                onChange={(e) => setDelegateUserId(e.target.value)}
                required
                className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">
                  {isAr ? "— اختر البديل —" : "— Select Delegate —"}
                </option>
                {activeUsers
                  .filter((u) => u.userId !== effectiveDelegator)
                  .map((u) => (
                    <option key={u.userId} value={u.userId}>
                      {isAr
                        ? u.userNameAr || u.username
                        : u.userNameEn || u.userNameAr || u.username}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="del-start"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "تاريخ البداية" : "Start Date"}
              </label>
              <input
                id="del-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="w-full h-9 px-2.5 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label
                htmlFor="del-end"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "تاريخ الانتهاء" : "End Date"}
              </label>
              <input
                id="del-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="w-full h-9 px-2.5 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="del-reason"
              className="block font-bold text-slate-700 mb-1"
            >
              {isAr ? "السبب (اختياري)" : "Reason (optional)"}
            </label>
            <input
              id="del-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                isAr
                  ? "إجازة سنوية / سفر عمل..."
                  : "Annual leave / Business trip"
              }
              className="w-full h-9 px-3 rounded-xl border border-slate-300"
            />
          </div>

          {procedures.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-bold text-slate-600 text-[11px]">
                {isAr
                  ? "تخصيص إجراءات محددة (اتركه فارغاً لتفويض جميع الإجراءات):"
                  : "Limit to specific procedures (leave empty for all):"}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {procedures
                  .filter((p) => p.status === "Published")
                  .map((p) => {
                    const checked = selectedProcedureIds.includes(
                      p.procedureId,
                    );
                    return (
                      <button
                        key={p.procedureId}
                        type="button"
                        onClick={() => toggleProc(p.procedureId)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          checked
                            ? "bg-purple-900 text-white border-purple-900"
                            : "bg-white text-slate-600 border-slate-200 hover:border-purple-300"
                        }`}
                      >
                        {isAr ? p.titleAr : p.titleEn || p.titleAr}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              {isAr ? "إغلاق" : "Close"}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-purple-900 text-white font-bold hover:bg-purple-950 disabled:opacity-50 cursor-pointer"
            >
              {saving
                ? isAr
                  ? "جاري الحفظ..."
                  : "Saving..."
                : isAr
                  ? "تفعيل التفويض"
                  : "Activate Delegation"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

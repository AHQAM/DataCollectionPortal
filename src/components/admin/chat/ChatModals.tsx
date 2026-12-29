import React, { useState } from "react";
import { X, Search, Users, Hash, Loader2, Check, UserPlus } from "lucide-react";
import { ChatChannel, ChatDirectoryMember } from "../../../types";

interface DmPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  currentUserId: string;
  directory: ChatDirectoryMember[];
  onStartDm: (targetUserId: string) => Promise<void>;
}

export const DmPickerModal: React.FC<DmPickerModalProps> = ({
  isOpen,
  onClose,
  lang,
  currentUserId,
  directory,
  onStartDm,
}) => {
  const isAr = lang === "ar";
  const [queryText, setQueryText] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!isOpen) return null;

  const q = queryText.trim().toLowerCase();
  const colleagues = directory.filter((m) => {
    if (m.userId === currentUserId) return false;
    if (!q) return true;
    return (
      m.userNameAr.toLowerCase().includes(q) ||
      m.userNameEn.toLowerCase().includes(q) ||
      (m.jobTitleAr || "").toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q)
    );
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "بدء محادثة مباشرة مع موظف" : "Start Direct Message"}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label={isAr ? "إغلاق" : "Close"}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs cursor-pointer"
      />
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[80vh]">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" />
            <span>
              {isAr ? "محادثة مباشرة مع موظف" : "Start Direct Message"}
            </span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-slate-100">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              aria-label={isAr ? "ابحث عن موظف" : "Search colleague"}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={
                isAr ? "ابحث بالاسم أو المسمى..." : "Search by name or role..."
              }
              className="w-full ps-9 pe-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {colleagues.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {isAr
                ? "لا يوجد موظفون مطابقون."
                : "No matching colleagues found."}
            </div>
          ) : (
            colleagues.map((col) => (
              <button
                key={col.userId}
                type="button"
                disabled={busyId !== null}
                onClick={async () => {
                  setBusyId(col.userId);
                  await onStartDm(col.userId);
                  setBusyId(null);
                  onClose();
                }}
                className="w-full px-4 py-3 text-start hover:bg-indigo-50/60 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 truncate">
                    {isAr ? col.userNameAr : col.userNameEn || col.userNameAr}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {(isAr ? col.jobTitleAr : col.jobTitleEn) || col.role}
                  </div>
                </div>
                {busyId === col.userId ? (
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold shrink-0">
                    {isAr ? "مراسلة" : "Chat"}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface CreateChannelModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  currentUserId: string;
  directory: ChatDirectoryMember[];
  onCreateChannel: (payload: {
    nameAr: string;
    nameEn?: string;
    description?: string;
    memberIds: string[];
  }) => Promise<void>;
}

export const CreateChannelModal: React.FC<CreateChannelModalProps> = ({
  isOpen,
  onClose,
  lang,
  currentUserId,
  directory,
  onCreateChannel,
}) => {
  const isAr = lang === "ar";
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [description, setDescription] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const toggleMember = (uid: string) => {
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim()) return;
    setSaving(true);
    try {
      await onCreateChannel({
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim() || nameAr.trim(),
        description: description.trim(),
        memberIds: selectedIds,
      });
      setNameAr("");
      setNameEn("");
      setDescription("");
      setSelectedIds([]);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "إنشاء قناة عمل جديدة" : "Create New Channel"}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label={isAr ? "إغلاق" : "Close"}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs cursor-pointer"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Hash className="w-4 h-4 text-indigo-600" />
            <span>
              {isAr ? "إنشاء قناة عمل جماعية" : "Create Group Channel"}
            </span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ch-name-ar"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                {isAr ? "اسم القناة (عربي)" : "Channel Name (Arabic)"}
              </label>
              <input
                id="ch-name-ar"
                type="text"
                required
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder={
                  isAr ? "مثال: فريق الميرشندايزنج" : "e.g. Merchandising Team"
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label
                htmlFor="ch-name-en"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                {isAr ? "اسم القناة (إنجليزي)" : "Channel Name (English)"}
              </label>
              <input
                id="ch-name-en"
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Merchandising Team"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ch-desc"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              {isAr ? "وصف القناة (اختياري)" : "Description (Optional)"}
            </label>
            <input
              id="ch-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isAr
                  ? "غرض القناة أو القسم المعني..."
                  : "Purpose or department..."
              }
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <span className="block text-xs font-bold text-slate-700 mb-2">
              {isAr
                ? `إضافة الأعضاء (${selectedIds.length} محدد)`
                : `Add Members (${selectedIds.length} selected)`}
            </span>
            <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
              {directory
                .filter((m) => m.userId !== currentUserId)
                .map((m) => {
                  const checked = selectedIds.includes(m.userId);
                  return (
                    <button
                      key={m.userId}
                      type="button"
                      onClick={() => toggleMember(m.userId)}
                      className={`w-full px-3.5 py-2 text-start flex items-center justify-between text-xs cursor-pointer ${
                        checked ? "bg-indigo-50/70" : "hover:bg-slate-50"
                      }`}
                    >
                      <span className="font-bold text-slate-800">
                        {isAr ? m.userNameAr : m.userNameEn || m.userNameAr}
                      </span>
                      <span
                        className={`w-4 h-4 rounded-md border flex items-center justify-center ${
                          checked
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "border-slate-300"
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer"
          >
            {isAr ? "إلغاء" : "Cancel"}
          </button>
          <button
            type="submit"
            disabled={saving || !nameAr.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isAr ? "إنشاء القناة" : "Create Channel"}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

interface ManageMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  channel: ChatChannel | null;
  directory: ChatDirectoryMember[];
  onUpdateMembers: (payload: {
    channelId: string;
    addUserIds?: string[];
    removeUserIds?: string[];
  }) => Promise<void>;
}

export const ManageMembersModal: React.FC<ManageMembersModalProps> = ({
  isOpen,
  onClose,
  lang,
  channel,
  directory,
  onUpdateMembers,
}) => {
  const isAr = lang === "ar";
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!isOpen || !channel) return null;

  const memberSet = new Set(channel.memberIds || []);

  const toggle = async (uid: string) => {
    setBusyId(uid);
    try {
      if (memberSet.has(uid)) {
        await onUpdateMembers({
          channelId: channel.channelId,
          removeUserIds: [uid],
        });
      } else {
        await onUpdateMembers({
          channelId: channel.channelId,
          addUserIds: [uid],
        });
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "إدارة أعضاء القناة" : "Manage Channel Members"}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label={isAr ? "إغلاق" : "Close"}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs cursor-pointer"
      />
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[80vh]">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-indigo-600" />
            <span>
              {isAr ? "أعضاء القناة:" : "Members:"}{" "}
              {isAr ? channel.nameAr : channel.nameEn}
            </span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {directory.map((m) => {
            const isMember = memberSet.has(m.userId);
            const isCreator = m.userId === channel.createdBy;
            return (
              <div
                key={m.userId}
                className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-extrabold text-slate-800">
                    {isAr ? m.userNameAr : m.userNameEn || m.userNameAr}
                  </div>
                  <div className="text-[11px] text-slate-400">{m.role}</div>
                </div>
                {isCreator ? (
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                    {isAr ? "المنشئ" : "Owner"}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === m.userId}
                    onClick={() => void toggle(m.userId)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      isMember
                        ? "bg-rose-50 hover:bg-rose-100 text-rose-700"
                        : "bg-indigo-50 hover:bg-indigo-100 text-indigo-700"
                    }`}
                  >
                    {busyId === m.userId
                      ? "..."
                      : isMember
                        ? isAr
                          ? "إزالة"
                          : "Remove"
                        : isAr
                          ? "إضافة"
                          : "Add"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

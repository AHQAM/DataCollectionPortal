import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
  limit,
} from "firebase/firestore";
import {
  MessageSquare,
  Hash,
  Users,
  Plus,
  Send,
  Paperclip,
  Search,
  Reply,
  X,
  UserPlus,
  Loader2,
  Globe,
  FileText,
  Clock,
  CheckCheck,
  RotateCcw,
} from "lucide-react";
import { auth, db } from "../../firebase";
import { useApp } from "../../context/AppContext";
import { chatApi } from "../../services";
import {
  ChatChannel,
  ChatDirectoryMember,
  ChatMessage,
  ChatMessageReply,
} from "../../types";
import { resolveEffectivePermissions } from "../../utils/orgPermissions";
import {
  DmPickerModal,
  CreateChannelModal,
  ManageMembersModal,
} from "./chat/ChatModals";

interface OptimisticChatMessage extends ChatMessage {
  _localStatus: "sending" | "failed";
}

function generateClientMessageId(): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `msg_${Date.now()}_${rand}`;
}

export const AdminChat: React.FC = () => {
  const { lang, currentUser, roles, users } = useApp();
  const isAr = lang === "ar";
  const uid = currentUser?.userId || auth?.currentUser?.uid || "";
  const isAdmin = currentUser?.role === "ADMIN";
  const effectivePerms = resolveEffectivePermissions(currentUser, roles || []);

  const [channels, setChannels] = useState<ChatChannel[]>([]);
  const [serverDirectory, setServerDirectory] = useState<ChatDirectoryMember[]>(
    [],
  );
  const [canCreateChannels, setCanCreateChannels] = useState(
    isAdmin || effectivePerms.canCreateChannels,
  );
  const [selectedChannelId, setSelectedChannelId] = useState<string>("general");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [optimisticMessages, setOptimisticMessages] = useState<
    OptimisticChatMessage[]
  >([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [draftText, setDraftText] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessageReply | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showDmModal, setShowDmModal] = useState(false);
  const [showCreateChannelModal, setShowCreateChannelModal] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Instant colleague directory: merge already-synced store users + server directory
  const directory = useMemo<ChatDirectoryMember[]>(() => {
    const byId = new Map<string, ChatDirectoryMember>();
    for (const u of users || []) {
      if (u.isActive === false) continue;
      const id = u.userId || u.username;
      if (!id) continue;
      byId.set(id, {
        userId: id,
        userNameAr: u.userNameAr || u.username || id,
        userNameEn: u.userNameEn || u.userNameAr || u.username || id,
        role: u.role || "REP",
        departmentId: u.departmentId ?? null,
        branchId: u.branchId ?? null,
        jobTitleAr: u.jobTitleAr ?? null,
        jobTitleEn: u.jobTitleEn ?? null,
      });
    }
    for (const m of serverDirectory) {
      if (m.userId) byId.set(m.userId, m);
    }
    return Array.from(byId.values()).sort((a, b) =>
      a.userNameAr.localeCompare(b.userNameAr),
    );
  }, [users, serverDirectory]);

  // Bootstrap #general and load full colleague directory (works for REPs too)
  useEffect(() => {
    if (!uid) return;
    let active = true;
    chatApi
      .listChatDirectory()
      .then((res) => {
        if (!active) return;
        setServerDirectory(res.directory || []);
        setCanCreateChannels(
          Boolean(
            res.canCreateChannels ||
            isAdmin ||
            effectivePerms.canCreateChannels,
          ),
        );
      })
      .catch((err) => {
        console.warn("[AdminChat] listChatDirectory error:", err);
      });
    return () => {
      active = false;
    };
  }, [uid, isAdmin, effectivePerms.canCreateChannels]);

  // Real-time Firestore channel listeners (General + My Channels/DMs, or all for Admin)
  useEffect(() => {
    if (!uid) return;
    const col = collection(db, "chatChannels");
    const queries = isAdmin
      ? [col]
      : [
          query(col, where("type", "==", "GENERAL")),
          query(col, where("memberIds", "array-contains", uid)),
        ];

    const buckets = new Map<number, ChatChannel[]>();
    const unsubs = queries.map((qRef, idx) =>
      onSnapshot(
        qRef,
        (snap) => {
          const list: ChatChannel[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data() as ChatChannel;
            list.push({ ...d, channelId: d.channelId || docSnap.id });
          });
          buckets.set(idx, list);
          const merged = new Map<string, ChatChannel>();
          buckets.forEach((items) =>
            items.forEach((item) => {
              if (!item.isArchived) merged.set(item.channelId, item);
            }),
          );
          const sorted = Array.from(merged.values()).sort((a, b) => {
            if (a.type === "GENERAL" && b.type !== "GENERAL") return -1;
            if (b.type === "GENERAL" && a.type !== "GENERAL") return 1;
            return String(b.lastMessageAt || b.createdAt || "").localeCompare(
              String(a.lastMessageAt || a.createdAt || ""),
            );
          });
          setChannels(sorted);
        },
        (err) => {
          console.error("[AdminChat] channel listener error:", err);
        },
      ),
    );

    return () => unsubs.forEach((u) => u());
  }, [uid, isAdmin]);

  // Real-time Firestore messages listener for selected channel
  useEffect(() => {
    if (!uid || !selectedChannelId) return;
    const msgsQuery = query(
      collection(db, "chatChannels", selectedChannelId, "messages"),
      orderBy("createdAt", "asc"),
      limit(150),
    );

    const unsub = onSnapshot(
      msgsQuery,
      (snap) => {
        const list: ChatMessage[] = [];
        const persistedIds = new Set<string>();
        snap.forEach((docSnap) => {
          const d = docSnap.data() as ChatMessage;
          const id = d.messageId || docSnap.id;
          persistedIds.add(id);
          list.push({ ...d, messageId: id });
        });
        setMessages(list);
        // Remove optimistic bubbles once confirmed in Firestore stream
        if (persistedIds.size > 0) {
          setOptimisticMessages((prev) =>
            prev.filter((m) => !persistedIds.has(m.messageId)),
          );
        }
      },
      (err) => {
        console.error("[AdminChat] messages listener error:", err);
        setErrorBanner(
          isAr
            ? "تعذر مزامنة رسائل القناة حالياً."
            : "Could not sync channel messages right now.",
        );
      },
    );

    return () => unsub();
  }, [uid, selectedChannelId, isAr]);

  // Combined live + optimistic messages for the currently open channel
  const displayedMessages = useMemo(() => {
    const persistedIds = new Set(messages.map((m) => m.messageId));
    const pendingForChannel = optimisticMessages.filter(
      (m) =>
        m.channelId === selectedChannelId && !persistedIds.has(m.messageId),
    );
    return [...messages, ...pendingForChannel];
  }, [messages, optimisticMessages, selectedChannelId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [displayedMessages.length, selectedChannelId]);

  const getChannelDisplayName = (ch: ChatChannel): string => {
    if (ch.type === "GENERAL") {
      return isAr ? ch.nameAr || "القناة العامة" : ch.nameEn || "General";
    }
    if (ch.type === "DM") {
      const otherId = (ch.memberIds || []).find((id) => id !== uid);
      if (otherId && ch.memberNames?.[otherId]) {
        return isAr ? ch.memberNames[otherId].ar : ch.memberNames[otherId].en;
      }
      const dirMatch = directory.find((d) => d.userId === otherId);
      if (dirMatch) {
        return isAr ? dirMatch.userNameAr : dirMatch.userNameEn;
      }
    }
    return isAr ? ch.nameAr : ch.nameEn || ch.nameAr;
  };

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return channels;
    return channels.filter((ch) =>
      getChannelDisplayName(ch).toLowerCase().includes(q),
    );
  }, [channels, searchQuery, isAr, uid, directory]);

  const activeChannel =
    channels.find((c) => c.channelId === selectedChannelId) ||
    channels[0] ||
    null;

  const canManageActiveChannel = Boolean(
    activeChannel &&
    activeChannel.type === "CHANNEL" &&
    (isAdmin ||
      activeChannel.createdBy === uid ||
      (activeChannel.adminIds || []).includes(uid)),
  );

  const dispatchMessage = async (
    targetId: string,
    clientMessageId: string,
    text: string,
    reply: ChatMessageReply | null,
  ) => {
    try {
      await chatApi.sendChatMessage({
        channelId: targetId,
        clientMessageId,
        text,
        replyTo: reply,
      });
    } catch (err) {
      setOptimisticMessages((prev) =>
        prev.map((m) =>
          m.messageId === clientMessageId
            ? { ...m, _localStatus: "failed" }
            : m,
        ),
      );
      setErrorBanner(
        err instanceof Error
          ? err.message
          : isAr
            ? "تعذر إرسال الرسالة."
            : "Failed to send message.",
      );
    }
  };

  // Instant 0ms WhatsApp-style send: clears input & appends bubble immediately, delivers in background
  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    const targetId = activeChannel?.channelId || selectedChannelId || "general";
    const cleanText = draftText.trim();
    if (!targetId || !cleanText) return;

    const clientMessageId = generateClientMessageId();
    const currentReply = replyTo;
    const optimistic: OptimisticChatMessage = {
      messageId: clientMessageId,
      channelId: targetId,
      senderId: uid,
      senderNameAr:
        currentUser?.userNameAr ||
        currentUser?.username ||
        (isAr ? "أنت" : "You"),
      senderNameEn: currentUser?.userNameEn || currentUser?.userNameAr || "You",
      senderRole: currentUser?.role || "ADMIN",
      text: cleanText,
      replyTo: currentReply,
      createdAt: new Date().toISOString(),
      _localStatus: "sending",
    };

    setOptimisticMessages((prev) => [...prev, optimistic]);
    setDraftText("");
    setReplyTo(null);
    setErrorBanner(null);

    void dispatchMessage(targetId, clientMessageId, cleanText, currentReply);
  };

  const handleRetry = (failedMsg: OptimisticChatMessage) => {
    setErrorBanner(null);
    setOptimisticMessages((prev) =>
      prev.map((m) =>
        m.messageId === failedMsg.messageId
          ? { ...m, _localStatus: "sending" }
          : m,
      ),
    );
    void dispatchMessage(
      failedMsg.channelId,
      failedMsg.messageId,
      failedMsg.text,
      failedMsg.replyTo ?? null,
    );
  };

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = activeChannel?.channelId || selectedChannelId || "general";
    if (!file || !targetId || !uid) return;
    setUploading(true);
    setErrorBanner(null);
    try {
      const uploaded = await chatApi.uploadChatAttachment(targetId, uid, file);
      await chatApi.sendChatMessage({
        channelId: targetId,
        clientMessageId: generateClientMessageId(),
        text: draftText.trim(),
        attachmentUrl: uploaded.url,
        attachmentName: uploaded.name,
        attachmentType: uploaded.contentType,
        replyTo,
      });
      setDraftText("");
      setReplyTo(null);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : isAr
            ? "تعذر رفع المرفق."
            : "Failed to upload attachment.",
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const generalChannels = filteredChannels.filter((c) => c.type === "GENERAL");
  const groupChannels = filteredChannels.filter((c) => c.type === "CHANNEL");
  const dmChannels = filteredChannels.filter((c) => c.type === "DM");

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col lg:flex-row h-[calc(100vh-11rem)] min-h-[540px]">
      {/* Left Channels & DMs Sidebar */}
      <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-e border-slate-200 flex flex-col bg-slate-50/60 shrink-0 max-h-64 lg:max-h-none">
        <div className="p-4 border-b border-slate-200/80 bg-white space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-600" />
              <span>{isAr ? "المراسلات الداخلية" : "Internal Chat"}</span>
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowDmModal(true)}
                title={isAr ? "محادثة مباشرة مع موظف" : "New Direct Message"}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{isAr ? "موظف" : "DM"}</span>
              </button>
              {canCreateChannels && (
                <button
                  type="button"
                  onClick={() => setShowCreateChannelModal(true)}
                  title={isAr ? "إنشاء قناة جديدة" : "New Group Channel"}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? "قناة" : "Channel"}</span>
                </button>
              )}
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              aria-label={isAr ? "بحث في المحادثات" : "Search chats"}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isAr
                  ? "ابحث في القنوات والمحادثات..."
                  : "Search channels & DMs..."
              }
              className="w-full ps-9 pe-3 py-1.5 text-xs rounded-xl bg-slate-100/80 border border-slate-200 focus:bg-white focus:outline-none focus:border-indigo-400"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
          {/* General */}
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              {isAr ? "القناة العامة" : "Company-Wide"}
            </div>
            {(generalChannels.length > 0
              ? generalChannels
              : [
                  {
                    channelId: "general",
                    type: "GENERAL" as const,
                    nameAr: "القناة العامة للشركة",
                    nameEn: "General Company Channel",
                    memberIds: [],
                    adminIds: [],
                    createdBy: "SYSTEM",
                    createdAt: "",
                  },
                ]
            ).map((ch) => (
              <button
                key={ch.channelId}
                type="button"
                onClick={() => setSelectedChannelId(ch.channelId)}
                className={`w-full text-start px-3 py-2.5 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer ${
                  activeChannel?.channelId === ch.channelId ||
                  selectedChannelId === ch.channelId
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "hover:bg-white text-slate-800"
                }`}
              >
                <Globe className="w-4 h-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold truncate">
                    {getChannelDisplayName(ch)}
                  </div>
                  {ch.lastMessageText && (
                    <div className="text-[11px] opacity-75 truncate">
                      {ch.lastMessageText}
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>

          {/* Group Channels */}
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              {isAr ? "قنوات الفرق والأقسام" : "Team Channels"} (
              {groupChannels.length})
            </div>
            {groupChannels.length === 0 ? (
              <div className="px-2 text-[11px] text-slate-400">
                {isAr ? "لا توجد قنوات مخصصة بعد" : "No custom channels yet"}
              </div>
            ) : (
              groupChannels.map((ch) => (
                <button
                  key={ch.channelId}
                  type="button"
                  onClick={() => setSelectedChannelId(ch.channelId)}
                  className={`w-full text-start px-3 py-2 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer ${
                    selectedChannelId === ch.channelId
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "hover:bg-white text-slate-800"
                  }`}
                >
                  <Hash className="w-4 h-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">
                      {getChannelDisplayName(ch)}
                    </div>
                    {ch.lastMessageText && (
                      <div className="text-[11px] opacity-75 truncate">
                        {ch.lastMessageText}
                      </div>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Direct Messages */}
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              {isAr ? "الرسائل المباشرة" : "Direct Messages"} (
              {dmChannels.length})
            </div>
            {dmChannels.length === 0 ? (
              <div className="px-2 text-[11px] text-slate-400">
                {isAr
                  ? "اضغط «موظف» لبدء محادثة مباشرة"
                  : "Click DM to message any colleague"}
              </div>
            ) : (
              dmChannels.map((ch) => (
                <button
                  key={ch.channelId}
                  type="button"
                  onClick={() => setSelectedChannelId(ch.channelId)}
                  className={`w-full text-start px-3 py-2 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer ${
                    selectedChannelId === ch.channelId
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "hover:bg-white text-slate-800"
                  }`}
                >
                  <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-extrabold text-[11px] flex items-center justify-center shrink-0">
                    {getChannelDisplayName(ch).slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">
                      {getChannelDisplayName(ch)}
                    </div>
                    {ch.lastMessageText && (
                      <div className="text-[11px] opacity-75 truncate">
                        {ch.lastMessageText}
                      </div>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </aside>

      {/* Main Conversation Pane */}
      <section className="flex-1 flex flex-col min-w-0 bg-white">
        {/* Channel Header */}
        <div className="px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between gap-3 bg-white">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-slate-900 truncate">
              {activeChannel
                ? getChannelDisplayName(activeChannel)
                : isAr
                  ? "القناة العامة للشركة"
                  : "General Company Channel"}
            </h3>
            <p className="text-[11px] text-slate-500 truncate">
              {activeChannel?.type === "GENERAL" || !activeChannel
                ? isAr
                  ? "قناة مفتوحة لجميع الموظفين • بديل آمن لواتساب العمل"
                  : "Open to all company employees • Secure work messaging"
                : activeChannel.type === "CHANNEL"
                  ? `${activeChannel.memberIds?.length || 0} ${isAr ? "أعضاء" : "members"}${activeChannel.description ? ` • ${activeChannel.description}` : ""}`
                  : isAr
                    ? "محادثة مباشرة خاصة"
                    : "Private direct message"}
            </p>
          </div>
          {canManageActiveChannel && (
            <button
              type="button"
              onClick={() => setShowMembersModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-bold cursor-pointer shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{isAr ? "إدارة الأعضاء" : "Members"}</span>
            </button>
          )}
        </div>

        {errorBanner && (
          <div className="mx-4 mt-3 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between gap-2">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="p-0.5 text-rose-600 hover:text-rose-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40">
          {displayedMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-2">
              <MessageSquare className="w-8 h-8 text-slate-300" />
              <p>
                {isAr
                  ? "لا توجد رسائل بعد. ابدأ المحادثة الآن!"
                  : "No messages yet. Start the conversation!"}
              </p>
            </div>
          ) : (
            displayedMessages.map((msg) => {
              const isMine = msg.senderId === uid;
              const localStatus =
                "_localStatus" in msg
                  ? (msg as OptimisticChatMessage)._localStatus
                  : "sent";
              const senderLabel = isAr
                ? msg.senderNameAr
                : msg.senderNameEn || msg.senderNameAr;
              const isImg = Boolean(
                msg.attachmentUrl && msg.attachmentType?.startsWith("image/"),
              );
              return (
                <div
                  key={msg.messageId}
                  className={`flex flex-col ${
                    isMine ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[80%] sm:max-w-[68%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs space-y-1.5 ${
                      isMine
                        ? localStatus === "failed"
                          ? "bg-rose-600 text-white"
                          : "bg-indigo-600 text-white"
                        : "bg-white border border-slate-200 text-slate-800"
                    } ${localStatus === "sending" ? "opacity-90" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`text-[11px] font-extrabold ${
                          isMine ? "text-indigo-100" : "text-indigo-700"
                        }`}
                      >
                        {senderLabel}
                      </span>
                      <button
                        type="button"
                        aria-label={isAr ? "رد" : "Reply"}
                        onClick={() =>
                          setReplyTo({
                            messageId: msg.messageId,
                            senderName: senderLabel,
                            textPreview:
                              msg.text.slice(0, 80) ||
                              msg.attachmentName ||
                              "Attachment",
                          })
                        }
                        className={`opacity-70 hover:opacity-100 cursor-pointer ${
                          isMine ? "text-white" : "text-slate-500"
                        }`}
                      >
                        <Reply className="w-3 h-3" />
                      </button>
                    </div>

                    {msg.replyTo && (
                      <div
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] border-s-2 ${
                          isMine
                            ? "bg-indigo-700/70 border-indigo-200 text-indigo-100"
                            : "bg-slate-50 border-indigo-400 text-slate-600"
                        }`}
                      >
                        <div className="font-bold">
                          {msg.replyTo.senderName}
                        </div>
                        <div className="truncate">
                          {msg.replyTo.textPreview}
                        </div>
                      </div>
                    )}

                    {msg.attachmentUrl && (
                      <div>
                        {isImg ? (
                          <a
                            href={msg.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={msg.attachmentUrl}
                              alt={msg.attachmentName || "attachment"}
                              className="max-h-56 rounded-xl border border-white/20 object-cover"
                            />
                          </a>
                        ) : (
                          <a
                            href={msg.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold underline ${
                              isMine
                                ? "bg-indigo-700 text-white"
                                : "bg-slate-100 text-indigo-700"
                            }`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{msg.attachmentName || "Attachment"}</span>
                          </a>
                        )}
                      </div>
                    )}

                    {msg.text && (
                      <div className="whitespace-pre-wrap leading-relaxed">
                        {msg.text}
                      </div>
                    )}

                    <div
                      className={`text-[10px] flex items-center justify-end gap-1.5 ${
                        isMine ? "text-indigo-200" : "text-slate-400"
                      }`}
                    >
                      <span>
                        {msg.createdAt
                          ? new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : ""}
                      </span>
                      {isMine && localStatus === "sending" && (
                        <Clock className="w-3 h-3" />
                      )}
                      {isMine && localStatus === "sent" && (
                        <CheckCheck className="w-3.5 h-3.5" />
                      )}
                      {isMine && localStatus === "failed" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleRetry(msg as OptimisticChatMessage)
                          }
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30 text-white font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{isAr ? "إعادة" : "Retry"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Reply Preview */}
        {replyTo && (
          <div className="px-4 py-2 bg-indigo-50 border-t border-indigo-100 flex items-center justify-between text-xs">
            <div className="min-w-0">
              <span className="font-extrabold text-indigo-700">
                {isAr ? "رد على" : "Replying to"} {replyTo.senderName}:
              </span>{" "}
              <span className="text-slate-600 truncate">
                {replyTo.textPreview}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Composer — Instant 0ms WhatsApp-style send (never blocks/loops) */}
        <form
          onSubmit={handleSend}
          className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,.xlsx,.xls,.csv,.docx"
            onChange={(e) => void handleFileAttach(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            aria-label={isAr ? "إرفاق صورة أو ملف" : "Attach image or file"}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Paperclip className="w-4 h-4" />
            )}
          </button>

          <input
            type="text"
            aria-label={isAr ? "اكتب رسالتك" : "Type your message"}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder={
              isAr ? "اكتب رسالة داخلية..." : "Type a message to your team..."
            }
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />

          <button
            type="submit"
            disabled={!draftText.trim()}
            aria-label={isAr ? "إرسال الرسالة" : "Send message"}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{isAr ? "إرسال" : "Send"}</span>
          </button>
        </form>
      </section>

      {/* Modals */}
      <DmPickerModal
        isOpen={showDmModal}
        onClose={() => setShowDmModal(false)}
        lang={isAr ? "ar" : "en"}
        currentUserId={uid}
        directory={directory}
        onStartDm={async (targetUserId) => {
          const res = await chatApi.startDirectChat(targetUserId);
          setSelectedChannelId(res.channelId);
        }}
      />

      <CreateChannelModal
        isOpen={showCreateChannelModal}
        onClose={() => setShowCreateChannelModal(false)}
        lang={isAr ? "ar" : "en"}
        currentUserId={uid}
        directory={directory}
        onCreateChannel={async (payload) => {
          const res = await chatApi.createChatChannel(payload);
          setSelectedChannelId(res.channelId);
        }}
      />

      <ManageMembersModal
        isOpen={showMembersModal}
        onClose={() => setShowMembersModal(false)}
        lang={isAr ? "ar" : "en"}
        channel={activeChannel}
        directory={directory}
        onUpdateMembers={async (payload) => {
          await chatApi.updateChatChannelMembers(payload);
        }}
      />
    </div>
  );
};

export default AdminChat;

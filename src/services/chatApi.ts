import { httpsCallable } from "firebase/functions";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { functions, storage } from "../firebase";
import { ChatDirectoryMember, ChatMessageReply } from "../types";

export const chatApi = {
  listChatDirectory: async () => {
    const fn = httpsCallable(functions, "listChatDirectory");
    const res = await fn({});
    return res.data as {
      ok: boolean;
      generalChannelId: string;
      canCreateChannels: boolean;
      directory: ChatDirectoryMember[];
    };
  },

  startDirectChat: async (targetUserId: string) => {
    const fn = httpsCallable(functions, "startDirectChat");
    const res = await fn({ targetUserId });
    return res.data as { ok: boolean; channelId: string };
  },

  createChatChannel: async (payload: {
    nameAr: string;
    nameEn?: string;
    description?: string;
    memberIds: string[];
  }) => {
    const fn = httpsCallable(functions, "createChatChannel");
    const res = await fn(payload);
    return res.data as { ok: boolean; channelId: string };
  },

  updateChatChannelMembers: async (payload: {
    channelId: string;
    addUserIds?: string[];
    removeUserIds?: string[];
    archive?: boolean;
  }) => {
    const fn = httpsCallable(functions, "updateChatChannelMembers");
    const res = await fn(payload);
    return res.data as { ok: boolean; channelId: string; memberIds: string[] };
  },

  sendChatMessage: async (payload: {
    channelId: string;
    text: string;
    clientMessageId?: string;
    attachmentUrl?: string | null;
    attachmentName?: string | null;
    attachmentType?: string | null;
    replyTo?: ChatMessageReply | null;
  }) => {
    const fn = httpsCallable(functions, "sendChatMessage");
    const res = await fn(payload);
    return res.data as {
      ok: boolean;
      messageId: string;
      channelId: string;
      createdAt: string;
    };
  },

  uploadChatAttachment: async (
    channelId: string,
    userId: string,
    file: File,
  ): Promise<{ url: string; name: string; contentType: string }> => {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
    const storagePath = `chatAttachments/${channelId}/${userId}/${Date.now()}_${safeName}`;
    const fileRef = ref(storage, storagePath);
    await uploadBytes(fileRef, file, {
      contentType: file.type || "application/octet-stream",
    });
    const url = await getDownloadURL(fileRef);
    return {
      url,
      name: file.name,
      contentType: file.type || "application/octet-stream",
    };
  },
};

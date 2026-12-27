import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase";
import {
  AnnouncementCategory,
  AnnouncementPriority,
  ProcedureVisibility,
} from "../types";

export const announcementApi = {
  saveAnnouncement: async (payload: {
    announcementId?: string;
    titleAr: string;
    titleEn?: string;
    bodyAr: string;
    bodyEn?: string;
    category: AnnouncementCategory;
    priority: AnnouncementPriority;
    isPinned?: boolean;
    requireAcknowledgement?: boolean;
    attachmentUrl?: string | null;
    attachmentName?: string | null;
    visibility?: ProcedureVisibility;
    expiresAt?: string | null;
  }) => {
    const fn = httpsCallable(functions, "saveAnnouncement");
    const res = await fn(payload);
    return res.data as { success: boolean; announcementId: string };
  },

  publishAnnouncement: async (
    announcementId: string,
    notifyUsers?: boolean,
  ) => {
    const fn = httpsCallable(functions, "publishAnnouncement");
    const res = await fn({ announcementId, notifyUsers });
    return res.data as { success: boolean; notifiedCount: number };
  },

  archiveAnnouncement: async (announcementId: string) => {
    const fn = httpsCallable(functions, "archiveAnnouncement");
    const res = await fn({ announcementId });
    return res.data as { success: boolean };
  },

  acknowledgeAnnouncement: async (announcementId: string) => {
    const fn = httpsCallable(functions, "acknowledgeAnnouncement");
    const res = await fn({ announcementId });
    return res.data as {
      success: boolean;
      alreadyAcknowledged: boolean;
      acknowledgedAt: string;
    };
  },
};

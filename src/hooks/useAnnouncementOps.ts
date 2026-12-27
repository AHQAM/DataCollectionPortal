import { announcementApi } from "../services";
import {
  AnnouncementCategory,
  AnnouncementPriority,
  ProcedureVisibility,
} from "../types";
import { logAudit } from "../utils/audit";

function extractError(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const e = err as { message?: string; details?: { message?: string } };
    if (e.details?.message) return e.details.message;
    if (e.message) return e.message;
  }
  return fallback;
}

export const useAnnouncementOps = () => {
  return {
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
    }): Promise<{
      success: boolean;
      announcementId?: string;
      message?: string;
    }> => {
      try {
        const res = await announcementApi.saveAnnouncement(payload);
        logAudit(
          payload.announcementId
            ? "ANNOUNCEMENT_UPDATED"
            : "ANNOUNCEMENT_CREATED",
          "SYSTEM",
          res.announcementId,
          { category: payload.category, priority: payload.priority },
        );
        return { success: true, announcementId: res.announcementId };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to save announcement."),
        };
      }
    },

    publishAnnouncement: async (
      announcementId: string,
      notifyUsers?: boolean,
    ): Promise<{
      success: boolean;
      notifiedCount?: number;
      message?: string;
    }> => {
      try {
        const res = await announcementApi.publishAnnouncement(
          announcementId,
          notifyUsers,
        );
        logAudit("ANNOUNCEMENT_PUBLISHED", "SYSTEM", announcementId, {
          notifiedCount: res.notifiedCount,
        });
        return { success: true, notifiedCount: res.notifiedCount };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to publish announcement."),
        };
      }
    },

    archiveAnnouncement: async (
      announcementId: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await announcementApi.archiveAnnouncement(announcementId);
        logAudit("ANNOUNCEMENT_ARCHIVED", "SYSTEM", announcementId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to archive announcement."),
        };
      }
    },

    acknowledgeAnnouncement: async (
      announcementId: string,
    ): Promise<{
      success: boolean;
      acknowledgedAt?: string;
      message?: string;
    }> => {
      try {
        const res =
          await announcementApi.acknowledgeAnnouncement(announcementId);
        return { success: true, acknowledgedAt: res.acknowledgedAt };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to acknowledge announcement."),
        };
      }
    },
  };
};

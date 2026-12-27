import fft from "firebase-functions-test";
import {
  saveAnnouncement,
  publishAnnouncement,
  archiveAnnouncement,
  acknowledgeAnnouncement,
} from "../announcementManagement";

const testEnv = fft();
const mockSendNotification = jest.fn().mockResolvedValue(undefined);

const store: Record<string, Record<string, Record<string, unknown>>> = {
  users: {},
  announcements: {},
  announcementAcks: {},
};

jest.mock("../auditLogger", () => ({
  logAuditSafe: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../notificationService", () => ({
  sendNotificationInternal: (...args: unknown[]) =>
    mockSendNotification(...args),
}));

jest.mock("../config/db", () => ({
  db: {
    collection: jest.fn((colName: string) => ({
      doc: jest.fn((id: string) => ({
        id,
        _col: colName,
        get: jest.fn(async () => {
          const row = store[colName]?.[id];
          return { id, exists: Boolean(row), data: () => row };
        }),
        set: jest.fn(async (data: Record<string, unknown>) => {
          if (!store[colName]) store[colName] = {};
          store[colName][id] = { ...data };
        }),
        update: jest.fn(async (data: Record<string, unknown>) => {
          if (!store[colName]?.[id]) throw new Error("not found");
          store[colName][id] = { ...store[colName][id], ...data };
        }),
      })),
      where: jest.fn((field: string, _op: string, val: unknown) => ({
        limit: jest.fn(() => ({
          get: jest.fn(async () => {
            const docs = Object.entries(store[colName] || {})
              .filter(([, row]) => row[field] === val)
              .map(([id, row]) => ({ id, data: () => row }));
            return { docs };
          }),
        })),
      })),
    })),
    runTransaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        get: jest.fn(async (ref: { id: string; _col: string }) => {
          const row = store[ref._col]?.[ref.id];
          return { id: ref.id, exists: Boolean(row), data: () => row };
        }),
        set: jest.fn(
          (
            ref: { id: string; _col: string },
            data: Record<string, unknown>,
          ) => {
            if (!store[ref._col]) store[ref._col] = {};
            store[ref._col][ref.id] = { ...data };
          },
        ),
        update: jest.fn(
          (
            ref: { id: string; _col: string },
            data: Record<string, unknown>,
          ) => {
            const prev = store[ref._col]?.[ref.id] || {};
            const nextAckCount =
              typeof prev.ackCount === "number" ? prev.ackCount + 1 : 1;
            store[ref._col][ref.id] = {
              ...prev,
              ...data,
              ackCount: nextAckCount,
            };
          },
        ),
      };
      return fn(tx);
    }),
  },
}));

describe("Phase 4B: Company Announcements & Read Acknowledgements", () => {
  beforeEach(() => {
    store.users = {
      admin1: {
        userId: "admin1",
        userNameAr: "المسؤول",
        isActive: true,
        departmentId: "HR",
      },
      rep1: {
        userId: "rep1",
        userNameAr: "مندوب 1",
        isActive: true,
        departmentId: "MERCH",
      },
      rep2: {
        userId: "rep2",
        userNameAr: "مندوب 2",
        isActive: true,
        departmentId: "SALES",
      },
    };
    store.announcements = {};
    store.announcementAcks = {};
    mockSendNotification.mockClear();
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("creates, publishes with department targeting, acknowledges idempotently, and archives", async () => {
    const wrappedSave = testEnv.wrap(saveAnnouncement);
    const wrappedPublish = testEnv.wrap(publishAnnouncement);
    const wrappedAck = testEnv.wrap(acknowledgeAnnouncement);
    const wrappedArchive = testEnv.wrap(archiveAnnouncement);

    const saveRes = (await wrappedSave({
      data: {
        titleAr: "سياسة عرض الرفوف Q1",
        titleEn: "Q1 Planogram Policy",
        bodyAr: "يرجى الالتزام بالمعايير الجديدة.",
        category: "MERCHANDISING",
        priority: "URGENT",
        isPinned: true,
        requireAcknowledgement: true,
        visibility: { departmentIds: ["MERCH"], branchIds: [], roleIds: [] },
      },
      auth: { uid: "admin1", token: { role: "ADMIN" } },
    })) as { success: boolean; announcementId: string };

    expect(saveRes.success).toBe(true);
    const annId = saveRes.announcementId;
    expect(store.announcements[annId].status).toBe("Draft");

    const pubRes = (await wrappedPublish({
      data: { announcementId: annId },
      auth: { uid: "admin1", token: { role: "ADMIN" } },
    })) as { success: boolean; notifiedCount: number };

    expect(pubRes.success).toBe(true);
    expect(pubRes.notifiedCount).toBe(1); // Only rep1 in MERCH department
    expect(mockSendNotification).toHaveBeenCalledTimes(1);

    // First acknowledgement records receipt & increments ackCount
    const ack1 = (await wrappedAck({
      data: { announcementId: annId },
      auth: { uid: "rep1", token: { role: "REP" } },
    })) as { success: boolean; alreadyAcknowledged: boolean };
    expect(ack1.success).toBe(true);
    expect(ack1.alreadyAcknowledged).toBe(false);
    expect(store.announcements[annId].ackCount).toBe(1);

    // Second acknowledgement is idempotent
    const ack2 = (await wrappedAck({
      data: { announcementId: annId },
      auth: { uid: "rep1", token: { role: "REP" } },
    })) as { success: boolean; alreadyAcknowledged: boolean };
    expect(ack2.alreadyAcknowledged).toBe(true);
    expect(store.announcements[annId].ackCount).toBe(1);

    // Archive
    const archRes = (await wrappedArchive({
      data: { announcementId: annId },
      auth: { uid: "admin1", token: { role: "ADMIN" } },
    })) as { success: boolean };
    expect(archRes.success).toBe(true);
    expect(store.announcements[annId].status).toBe("Archived");
  });
});

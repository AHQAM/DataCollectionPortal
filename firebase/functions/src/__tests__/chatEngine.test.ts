import fft from "firebase-functions-test";
import {
  buildDmChannelId,
  listChatDirectory,
  startDirectChat,
  createChatChannel,
  updateChatChannelMembers,
  sendChatMessage,
  GENERAL_CHANNEL_ID,
} from "../chatEngine";

const testEnv = fft();

const stores: Record<string, Map<string, Record<string, unknown>>> = {
  users: new Map(),
  roles: new Map(),
  chatChannels: new Map(),
  chatMessages: new Map(),
};

function makeCollection(name: string) {
  const store = stores[name] || (stores[name] = new Map());
  return {
    doc: (id: string) => ({
      id,
      get: jest.fn(async () => ({
        exists: store.has(id),
        id,
        data: () => store.get(id),
      })),
      set: jest.fn(async (data: Record<string, unknown>) => {
        store.set(id, { ...data });
      }),
      update: jest.fn(async (patch: Record<string, unknown>) => {
        store.set(id, { ...(store.get(id) || {}), ...patch });
      }),
      collection: (subName: string) => ({
        doc: (subId: string) => ({
          id: subId,
          set: jest.fn(async (data: Record<string, unknown>) => {
            stores.chatMessages.set(`${id}/${subName}/${subId}`, { ...data });
          }),
        }),
      }),
    }),
    limit: () => ({
      get: jest.fn(async () => {
        const docs = Array.from(store.entries()).map(([id, data]) => ({
          id,
          data: () => data,
        }));
        return { size: docs.length, empty: docs.length === 0, docs };
      }),
    }),
  };
}

jest.mock("../config/db", () => ({
  db: { collection: jest.fn((name: string) => makeCollection(name)) },
}));
jest.mock("../config/appCheck", () => ({ verifyAppCheck: jest.fn() }));
jest.mock("../config/session", () => ({ verifyActiveSession: jest.fn() }));
jest.mock("../auditLogger", () => ({ logAuditSafe: jest.fn() }));
jest.mock("../notificationService", () => ({
  sendNotificationInternal: jest.fn(async () => {}),
}));

describe("Phase 7A — Unified Internal Company Messaging Engine (chatEngine)", () => {
  beforeEach(() => {
    for (const s of Object.values(stores)) s.clear();
    jest.clearAllMocks();

    stores.users.set("admin1", {
      userId: "admin1",
      userNameAr: "المدير العام",
      userNameEn: "Admin",
      role: "ADMIN",
      isActive: true,
    });
    stores.users.set("rep1", {
      userId: "rep1",
      userNameAr: "أحمد",
      userNameEn: "Ahmed",
      role: "REP",
      isActive: true,
      customRoleIds: [],
    });
    stores.users.set("lead1", {
      userId: "lead1",
      userNameAr: "سارة",
      userNameEn: "Sara",
      role: "SUPERVISOR",
      isActive: true,
      customRoleIds: ["MERCH_LEAD"],
    });
    stores.roles.set("MERCH_LEAD", {
      roleId: "MERCH_LEAD",
      isActive: true,
      permissions: { canCreateChannels: true },
    });
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("bootstraps #general channel and returns safe colleague directory", async () => {
    const wrapped = testEnv.wrap(listChatDirectory);
    const res = await wrapped(
      {},
      { auth: { uid: "rep1", token: { role: "REP" } } },
    );
    expect(res.ok).toBe(true);
    expect(res.generalChannelId).toBe(GENERAL_CHANNEL_ID);
    expect(res.canCreateChannels).toBe(false);
    expect(res.directory).toHaveLength(3);
    expect(stores.chatChannels.has(GENERAL_CHANNEL_ID)).toBe(true);
  });

  it("creates deterministic 1-on-1 DM channels and delivers messages", async () => {
    expect(buildDmChannelId("rep1", "lead1")).toBe(
      buildDmChannelId("lead1", "rep1"),
    );

    const startDm = testEnv.wrap(startDirectChat);
    const dmRes = await startDm(
      { targetUserId: "lead1" },
      { auth: { uid: "rep1", token: { role: "REP" } } },
    );
    expect(dmRes.ok).toBe(true);
    expect(dmRes.channelId).toBe("dm_lead1__rep1");

    const sendMsg = testEnv.wrap(sendChatMessage);
    const msgRes = await sendMsg(
      { channelId: dmRes.channelId, text: "مرحباً سارة!" },
      { auth: { uid: "rep1", token: { role: "REP" } } },
    );
    expect(msgRes.ok).toBe(true);
    expect(stores.chatMessages.size).toBe(1);
    expect(stores.chatChannels.get(dmRes.channelId)?.lastMessageText).toBe(
      "مرحباً سارة!",
    );
  });

  it("enforces canCreateChannels permission and allows adding members", async () => {
    const createCh = testEnv.wrap(createChatChannel);

    // Regular rep without permission is rejected
    await expect(
      createCh(
        { nameAr: "فريق المبيعات" },
        { auth: { uid: "rep1", token: { role: "REP" } } },
      ),
    ).rejects.toThrow(/Channel creation permission required/i);

    // Lead with customRole canCreateChannels=true succeeds
    const created = await createCh(
      {
        nameAr: "فريق الميرشندايزنج",
        nameEn: "Merchandising Team",
        memberIds: ["rep1"],
      },
      { auth: { uid: "lead1", token: { role: "SUPERVISOR" } } },
    );
    expect(created.ok).toBe(true);

    // Creator can add admin1 to channel
    const updateMembers = testEnv.wrap(updateChatChannelMembers);
    const updated = await updateMembers(
      { channelId: created.channelId, addUserIds: ["admin1"] },
      { auth: { uid: "lead1", token: { role: "SUPERVISOR" } } },
    );
    expect(updated.memberIds).toContain("admin1");
    expect(updated.memberIds).toContain("rep1");
  });
});

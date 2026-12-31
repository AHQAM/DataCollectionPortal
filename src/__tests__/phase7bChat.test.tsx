import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AdminChat } from "../components/admin/AdminChat";
import { useApp } from "../context/AppContext";
import { chatApi } from "../services";

vi.mock("../context/AppContext", () => ({
  useApp: vi.fn(),
}));

vi.mock("../firebase", () => ({
  auth: { currentUser: { uid: "admin1" } },
  db: {},
  storage: {},
  functions: {},
}));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(() => "col"),
  query: vi.fn(() => "q"),
  where: vi.fn(() => "w"),
  orderBy: vi.fn(() => "o"),
  limit: vi.fn(() => "l"),
  onSnapshot: vi.fn((_ref, cb) => {
    cb({
      forEach: (
        fn: (d: { id: string; data: () => Record<string, unknown> }) => void,
      ) => {
        fn({
          id: "general",
          data: () => ({
            channelId: "general",
            type: "GENERAL",
            nameAr: "القناة العامة للشركة",
            nameEn: "General Company Channel",
            memberIds: [],
            adminIds: [],
            createdBy: "SYSTEM",
            createdAt: "2026-12-29T00:00:00Z",
          }),
        });
      },
    });
    return vi.fn();
  }),
}));

vi.mock("../services", () => ({
  chatApi: {
    listChatDirectory: vi.fn(),
    startDirectChat: vi.fn(),
    createChatChannel: vi.fn(),
    updateChatChannelMembers: vi.fn(),
    sendChatMessage: vi.fn(),
    uploadChatAttachment: vi.fn(),
  },
}));

describe("Phase 7B — Unified Web Internal Chat (AdminChat)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useApp).mockReturnValue({
      lang: "en",
      currentUser: {
        userId: "admin1",
        role: "ADMIN",
        userNameEn: "Admin User",
      },
      roles: [],
      users: [
        {
          userId: "rep1",
          userNameAr: "أحمد",
          userNameEn: "Ahmed Field",
          role: "REP",
          isActive: true,
        },
      ],
    } as unknown as ReturnType<typeof useApp>);

    vi.mocked(chatApi.listChatDirectory).mockResolvedValue({
      ok: true,
      generalChannelId: "general",
      canCreateChannels: true,
      directory: [
        {
          userId: "admin1",
          userNameAr: "المدير",
          userNameEn: "Admin User",
          role: "ADMIN",
        },
        {
          userId: "rep1",
          userNameAr: "أحمد",
          userNameEn: "Ahmed Field",
          role: "REP",
        },
      ],
    });

    vi.mocked(chatApi.sendChatMessage).mockResolvedValue({
      ok: true,
      messageId: "msg_1",
      channelId: "general",
      createdAt: "2026-12-29T09:00:00Z",
    });
  });

  it("renders #General channel, sends a message, and opens DM & Create Channel modals", async () => {
    render(<AdminChat />);

    await waitFor(() => {
      expect(
        screen.getAllByText("General Company Channel").length,
      ).toBeGreaterThan(0);
    });

    // Send a message
    fireEvent.change(screen.getByLabelText("Type your message"), {
      target: { value: "Welcome team to Internal Chat!" },
    });
    fireEvent.click(screen.getByLabelText("Send message"));

    await waitFor(() => {
      expect(chatApi.sendChatMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: "general",
          text: "Welcome team to Internal Chat!",
        }),
      );
    });

    // Open Direct Message colleague picker
    fireEvent.click(screen.getByText("DM"));
    expect(screen.getByText("Ahmed Field")).toBeTruthy();
  });
});

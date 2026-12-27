import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AdminAnnouncements } from "../components/admin/AdminAnnouncements";

const mockAcknowledge = vi.fn(async () => ({
  success: true,
  acknowledgedAt: "2026-12-27T12:00:00.000Z",
}));
const mockSave = vi.fn(async () => ({
  success: true,
  announcementId: "ANN-NEW",
}));
const mockPublish = vi.fn(async () => ({ success: true, notifiedCount: 5 }));
const mockArchive = vi.fn(async () => ({ success: true }));

vi.mock("../context/AppContext", () => ({
  useApp: () => ({
    lang: "en" as const,
    currentUser: {
      userId: "u_emp",
      username: "emp",
      userNameAr: "موظف",
      userNameEn: "Employee One",
      role: "ADMIN",
      branchId: "BR1",
      departmentId: "MERCH",
    },
    departments: [
      {
        departmentId: "MERCH",
        code: "MERCH",
        nameAr: "الترويج",
        nameEn: "Merchandising",
        isActive: true,
      },
    ],
    roles: [],
    users: [
      {
        userId: "u_emp",
        username: "emp",
        userNameAr: "موظف",
        userNameEn: "Employee One",
        role: "ADMIN",
        branchId: "BR1",
        departmentId: "MERCH",
        isActive: true,
      },
    ],
    announcements: [
      {
        announcementId: "ANN-1",
        titleAr: "سياسة العرض",
        titleEn: "Q1 Planogram Policy",
        bodyAr: "نص السياسة",
        bodyEn: "Follow the new shelf display standards.",
        category: "MERCHANDISING",
        priority: "URGENT",
        status: "Published",
        isPinned: true,
        requireAcknowledgement: true,
        ackCount: 0,
        createdBy: "admin",
        createdByNameEn: "Ops Director",
        createdAt: "2026-12-26T08:00:00.000Z",
        publishedAt: "2026-12-26T09:00:00.000Z",
      },
    ],
    announcementAcks: [],
    saveAnnouncement: mockSave,
    publishAnnouncement: mockPublish,
    archiveAnnouncement: mockArchive,
    acknowledgeAnnouncement: mockAcknowledge,
  }),
}));

describe("Phase 4B UI: AdminAnnouncements", () => {
  it("renders published announcements and triggers read acknowledgement", () => {
    render(<AdminAnnouncements />);

    expect(
      screen.getByText(/Company Announcements & Policy Hub/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Q1 Planogram Policy/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /I have read and understood/i }),
    );
    expect(mockAcknowledge).toHaveBeenCalledWith("ANN-1");
  });

  it("opens compliance modal when clicking Compliance button", () => {
    render(<AdminAnnouncements />);

    fireEvent.click(screen.getByRole("button", { name: /Compliance \(0\)/i }));
    expect(
      screen.getByText(/Read Acknowledgement Compliance/i),
    ).toBeInTheDocument();
  });
});

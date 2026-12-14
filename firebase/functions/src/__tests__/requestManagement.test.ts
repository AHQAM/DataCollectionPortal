import fft from "firebase-functions-test";

const testEnv = fft();

jest.mock("../config/db", () => ({
  DATABASE_ID: "datacollectionportal",
  db: {
    collection: jest.fn(),
  },
}));

jest.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: jest.fn().mockReturnValue("TIMESTAMP"),
  },
  Timestamp: {
    fromDate: jest.fn((d: Date) => ({ toDate: () => d })),
  },
}));

import { db } from "../config/db";
import { publishRequest, updateDraftRequest } from "../requestManagement";

describe("Request Management - publishRequest", () => {
  let dbMock: any;
  let wrappedPublishRequest: any;

  beforeEach(() => {
    jest.clearAllMocks();
    dbMock = db;
    wrappedPublishRequest = testEnv.wrap(publishRequest);
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("should snapshot schema if it does not exist", async () => {
    const requestId = "REQ-123";

    // Setup mocks
    const requestDocMock = {
      exists: true,
      data: () => ({ formSchemaVersion: 1 }),
    };

    const requestRefMock = {
      get: jest.fn().mockResolvedValue(requestDocMock),
      update: jest.fn().mockResolvedValue(true),
    };

    const fieldDocMock1 = { data: () => ({ id: "field1", orderIndex: 1 }) };
    const fieldDocMock2 = { data: () => ({ id: "field2", orderIndex: 2 }) };

    const fieldsSnapshotMock = {
      docs: [fieldDocMock1, fieldDocMock2],
    };

    const requestFieldsQueryMock = {
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      get: jest.fn().mockResolvedValue(fieldsSnapshotMock),
    };

    dbMock.collection.mockImplementation((path: string) => {
      if (path === "requests") {
        return {
          doc: jest.fn().mockReturnValue(requestRefMock),
        };
      }
      if (path === "request_fields") {
        return requestFieldsQueryMock;
      }
      return {
        where: jest.fn().mockReturnThis(),
        get: jest.fn().mockResolvedValue({ docs: [] }),
        doc: jest
          .fn()
          .mockReturnValue({ set: jest.fn().mockResolvedValue(true) }),
      };
    });

    // Mock callable context
    const context: any = {
      auth: {
        uid: "admin-uid",
        token: { role: "ADMIN" },
      },
    };

    // Execute
    const data = { requestId };
    await wrappedPublishRequest(data, context);

    // Assertions
    expect(requestRefMock.update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "Published",
        publishedBy: "admin-uid",
        formSchemaVersion: 2,
        schemaSnapshot: [
          { id: "field1", orderIndex: 1 },
          { id: "field2", orderIndex: 2 },
        ],
      }),
    );
  });

  it("rejects unauthenticated publish requests", async () => {
    await expect(
      wrappedPublishRequest({ requestId: "REQ-123" }, { auth: null }),
    ).rejects.toThrow(/User must be authenticated/i);
  });

  it("rejects representative publish requests", async () => {
    await expect(
      wrappedPublishRequest(
        { requestId: "REQ-123" },
        { auth: { uid: "rep-1", token: { role: "REP" } } },
      ),
    ).rejects.toThrow(/Only admins or supervisors/i);
  });

  it("rejects publish requests without a request id", async () => {
    await expect(
      wrappedPublishRequest(
        {},
        { auth: { uid: "admin-uid", token: { role: "ADMIN" } } },
      ),
    ).rejects.toThrow(/requestId is required/i);
  });

  it("rejects incomplete draft updates", async () => {
    const wrappedUpdateDraftRequest = testEnv.wrap(updateDraftRequest);
    await expect(
      wrappedUpdateDraftRequest(
        { requestId: "REQ-123" },
        { auth: { uid: "admin-uid", token: { role: "ADMIN" } } },
      ),
    ).rejects.toThrow(/requestId and updates are required/i);
  });

  it("should NOT snapshot schema if it already exists", async () => {
    const requestId = "REQ-456";

    // Setup mocks: this time schemaSnapshot exists
    const requestDocMock = {
      exists: true,
      data: () => ({
        formSchemaVersion: 1,
        schemaSnapshot: [{ id: "existing_field" }],
      }),
    };

    const requestRefMock = {
      get: jest.fn().mockResolvedValue(requestDocMock),
      update: jest.fn().mockResolvedValue(true),
    };

    const requestFieldsQueryMock = {
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      get: jest.fn(),
    };

    dbMock.collection.mockImplementation((path: string) => {
      if (path === "requests") {
        return {
          doc: jest.fn().mockReturnValue(requestRefMock),
        };
      }
      if (path === "request_fields") {
        return requestFieldsQueryMock;
      }
      return {
        where: jest.fn().mockReturnThis(),
        get: jest.fn().mockResolvedValue({ docs: [] }),
        doc: jest
          .fn()
          .mockReturnValue({ set: jest.fn().mockResolvedValue(true) }),
      };
    });

    const context: any = {
      auth: { uid: "admin-uid", token: { role: "ADMIN" } },
    };

    const data = { requestId };
    await wrappedPublishRequest(data, context);

    // Assertions
    // query should not be called
    expect(requestFieldsQueryMock.get).not.toHaveBeenCalled();

    // schemaSnapshot should not be in updates
    expect(requestRefMock.update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "Published",
      }),
    );

    // Verify it doesn't overwrite schemaSnapshot
    const updateCallArg = requestRefMock.update.mock.calls[0][0];
    expect(updateCallArg.schemaSnapshot).toBeUndefined();
    expect(updateCallArg.formSchemaVersion).toBeUndefined();
  });

  it("blocks supervisors from publishing requests outside their branch scope", async () => {
    const requestRefMock = {
      get: jest.fn().mockResolvedValue({
        exists: true,
        data: () => ({
          branchId: "branch-1",
          targetBranches: ["branch-1"],
          status: "Draft",
        }),
      }),
      update: jest.fn().mockResolvedValue(true),
    };
    dbMock.collection.mockReturnValue({
      doc: jest.fn().mockReturnValue(requestRefMock),
    });

    await expect(
      wrappedPublishRequest(
        { requestId: "REQ-B1" },
        {
          auth: {
            uid: "sup-2",
            token: { role: "SUPERVISOR", branchId: "branch-2" },
          },
        },
      ),
    ).rejects.toThrow(/outside your branch scope/i);
    expect(requestRefMock.update).not.toHaveBeenCalled();
  });

  it("strips disallowed fields in updateDraftRequest to prevent mass assignment", async () => {
    const wrappedUpdateDraftRequest = testEnv.wrap(updateDraftRequest);
    const requestRefMock = {
      get: jest.fn().mockResolvedValue({
        exists: true,
        data: () => ({
          branchId: "branch-1",
          targetBranches: ["branch-1"],
          status: "Draft",
        }),
      }),
      update: jest.fn().mockResolvedValue(true),
    };
    dbMock.collection.mockReturnValue({
      doc: jest.fn().mockReturnValue(requestRefMock),
    });

    await wrappedUpdateDraftRequest(
      {
        requestId: "REQ-B1",
        updates: {
          titleAr: "عنوان محدث",
          status: "Published",
          branchId: "branch-hacked",
          createdBy: "attacker",
        },
      },
      {
        auth: {
          uid: "sup-1",
          token: { role: "SUPERVISOR", branchId: "branch-1" },
        },
      },
    );

    const updateArg = requestRefMock.update.mock.calls[0][0];
    expect(updateArg.titleAr).toBe("عنوان محدث");
    expect(updateArg.status).toBeUndefined();
    expect(updateArg.branchId).toBeUndefined();
    expect(updateArg.createdBy).toBeUndefined();
  });
});

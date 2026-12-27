import fs from "node:fs";
import path from "node:path";
import {
  RulesTestEnvironment,
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

describe("Firestore access rules", () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: "data-collection-portal-rules-test",
      firestore: {
        rules: fs.readFileSync(
          path.resolve(__dirname, "../../../firestore.rules"),
          "utf8",
        ),
      },
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  afterEach(async () => {
    await testEnv.clearFirestore();
  });

  it("allows a representative to read only requests targeted to an authorized region", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const firestore = context.firestore();
      await setDoc(doc(firestore, "requests/REQ-1"), {
        requestId: "REQ-1",
        status: "Published",
        branchId: "branch-1",
        targetRegions: ["101"],
      });
      await setDoc(doc(firestore, "requests/REQ-2"), {
        requestId: "REQ-2",
        status: "Published",
        branchId: "branch-1",
        targetRegions: ["202"],
      });
      await setDoc(doc(firestore, "requests/REQ-ALL"), {
        requestId: "REQ-ALL",
        status: "Published",
        branchId: "branch-1",
        targetRegions: [],
      });
    });

    const rep = testEnv.authenticatedContext("rep-1", {
      role: "REP",
      branchId: "branch-1",
      allowedRegionNos: ["101"],
    });
    const otherRep = testEnv.authenticatedContext("rep-2", {
      role: "REP",
      branchId: "branch-2",
      allowedRegionNos: ["202"],
    });
    const repFirestore = rep.firestore();
    const otherRepFirestore = otherRep.firestore();

    const repTargetedRequests = query(
      collection(repFirestore, "requests"),
      where("targetRegions", "array-contains-any", ["101"]),
      where("status", "in", ["Published", "Closed", "Archived"]),
    );
    const targetedSnapshot = await assertSucceeds(getDocs(repTargetedRequests));
    expect(targetedSnapshot.docs.map((request) => request.id)).toEqual([
      "REQ-1",
    ]);
    const repGlobalRequests = query(
      collection(repFirestore, "requests"),
      where("targetRegions", "==", []),
      where("status", "in", ["Published", "Closed", "Archived"]),
    );
    const globalSnapshot = await assertSucceeds(getDocs(repGlobalRequests));
    expect(globalSnapshot.docs.map((request) => request.id)).toEqual([
      "REQ-ALL",
    ]);
    await assertSucceeds(getDoc(doc(repFirestore, "requests/REQ-1")));
    await assertFails(getDoc(doc(otherRepFirestore, "requests/REQ-1")));
  });

  it("allows supervisors to query requests in their branch scope only", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const firestore = context.firestore();
      await setDoc(doc(firestore, "requests/REQ-BRANCH-1"), {
        requestId: "REQ-BRANCH-1",
        status: "Draft",
        branchId: "branch-1",
        targetBranches: ["branch-1"],
      });
      await setDoc(doc(firestore, "requests/REQ-TARGET-BRANCH-1"), {
        requestId: "REQ-TARGET-BRANCH-1",
        status: "Published",
        branchId: "branch-2",
        targetBranches: ["branch-1"],
      });
      await setDoc(doc(firestore, "requests/REQ-BRANCH-2"), {
        requestId: "REQ-BRANCH-2",
        status: "Published",
        branchId: "branch-2",
        targetBranches: ["branch-2"],
      });
    });

    const sameBranchSupervisor = testEnv.authenticatedContext("supervisor-1", {
      role: "SUPERVISOR",
      branchId: "branch-1",
    });
    const otherBranchSupervisor = testEnv.authenticatedContext("supervisor-2", {
      role: "SUPERVISOR",
      branchId: "branch-2",
    });
    const supervisorFirestore = sameBranchSupervisor.firestore();
    const otherSupervisorFirestore = otherBranchSupervisor.firestore();

    const branchRequests = query(
      collection(supervisorFirestore, "requests"),
      where("branchId", "==", "branch-1"),
    );
    const branchSnapshot = await assertSucceeds(getDocs(branchRequests));
    expect(branchSnapshot.docs.map((request) => request.id)).toEqual([
      "REQ-BRANCH-1",
    ]);
    const targetBranchRequests = query(
      collection(supervisorFirestore, "requests"),
      where("targetBranches", "array-contains", "branch-1"),
    );
    const targetBranchSnapshot = await assertSucceeds(
      getDocs(targetBranchRequests),
    );
    expect(targetBranchSnapshot.docs.map((request) => request.id)).toEqual([
      "REQ-BRANCH-1",
      "REQ-TARGET-BRANCH-1",
    ]);
    await assertFails(
      getDoc(doc(otherSupervisorFirestore, "requests/REQ-BRANCH-1")),
    );
  });

  it("allows administrators to read requests in every status", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "requests/REQ-DRAFT"), {
        requestId: "REQ-DRAFT",
        status: "Draft",
      });
    });

    const admin = testEnv.authenticatedContext("admin-1", { role: "ADMIN" });
    await assertSucceeds(getDoc(doc(admin.firestore(), "requests/REQ-DRAFT")));
  });

  it("allows supervisors to query responses from their branch only", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const firestore = context.firestore();
      await setDoc(doc(firestore, "responses/REC-BRANCH-1"), {
        responseId: "REC-BRANCH-1",
        branchId: "branch-1",
        submittedBy: "rep-1",
      });
      await setDoc(doc(firestore, "responses/REC-BRANCH-2"), {
        responseId: "REC-BRANCH-2",
        branchId: "branch-2",
        submittedBy: "rep-2",
      });
    });

    const supervisorFirestore = testEnv
      .authenticatedContext("supervisor-1", {
        role: "SUPERVISOR",
        branchId: "branch-1",
      })
      .firestore();
    const branchResponses = query(
      collection(supervisorFirestore, "responses"),
      where("branchId", "==", "branch-1"),
    );
    const snapshot = await assertSucceeds(getDocs(branchResponses));
    expect(snapshot.docs.map((response) => response.id)).toEqual([
      "REC-BRANCH-1",
    ]);
  });

  it("rejects direct workflow writes by administrators", async () => {
    const admin = testEnv.authenticatedContext("admin-1", { role: "ADMIN" });
    await assertFails(
      setDoc(doc(admin.firestore(), "requests/REQ-2"), {
        requestId: "REQ-2",
        status: "Draft",
      }),
    );
  });

  describe("departments and roles collections", () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const firestore = context.firestore();
        await setDoc(doc(firestore, "departments/SALES"), {
          departmentId: "SALES",
          code: "SALES",
          nameAr: "المبيعات",
          nameEn: "Sales",
          descriptionAr: "",
          descriptionEn: "",
          parentDepartmentId: null,
          headUserId: null,
          sortOrder: 1,
          isActive: true,
        });
        await setDoc(doc(firestore, "roles/BRANCH_ANALYST"), {
          roleId: "BRANCH_ANALYST",
          code: "BRANCH_ANALYST",
          nameAr: "محلل فرع",
          nameEn: "Branch Analyst",
          descriptionAr: "",
          descriptionEn: "",
          scope: "BRANCH",
          permissions: { canViewReports: true },
          isSystem: false,
          isActive: true,
        });
      });
    });

    it("allows authenticated users (REP, SUPERVISOR, ADMIN) to read departments and roles", async () => {
      const contexts = [
        testEnv.authenticatedContext("rep-1", {
          role: "REP",
          branchId: "branch-1",
          allowedRegionNos: ["101"],
        }),
        testEnv.authenticatedContext("supervisor-1", {
          role: "SUPERVISOR",
          branchId: "branch-1",
        }),
        testEnv.authenticatedContext("admin-1", { role: "ADMIN" }),
      ];

      for (const ctx of contexts) {
        const db = ctx.firestore();
        await assertSucceeds(getDoc(doc(db, "departments/SALES")));
        const deptSnap = await assertSucceeds(
          getDocs(collection(db, "departments")),
        );
        expect(deptSnap.docs.map((d) => d.id)).toEqual(["SALES"]);

        await assertSucceeds(getDoc(doc(db, "roles/BRANCH_ANALYST")));
        const roleSnap = await assertSucceeds(getDocs(collection(db, "roles")));
        expect(roleSnap.docs.map((d) => d.id)).toEqual(["BRANCH_ANALYST"]);
      }
    });

    it("denies unauthenticated users from reading departments or roles", async () => {
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      await assertFails(getDoc(doc(unauthDb, "departments/SALES")));
      await assertFails(getDocs(collection(unauthDb, "departments")));
      await assertFails(getDoc(doc(unauthDb, "roles/BRANCH_ANALYST")));
      await assertFails(getDocs(collection(unauthDb, "roles")));
    });

    it("denies direct client writes (create, update, delete) to departments and roles even by ADMIN", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const supervisorDb = testEnv
        .authenticatedContext("supervisor-1", {
          role: "SUPERVISOR",
          branchId: "branch-1",
        })
        .firestore();
      const repDb = testEnv
        .authenticatedContext("rep-1", {
          role: "REP",
          branchId: "branch-1",
          allowedRegionNos: ["101"],
        })
        .firestore();

      for (const db of [adminDb, supervisorDb, repDb]) {
        // Departments: create, update, delete must all fail
        await assertFails(
          setDoc(doc(db, "departments/FINANCE"), {
            departmentId: "FINANCE",
            code: "FINANCE",
            nameAr: "المالية",
            nameEn: "Finance",
            isActive: true,
          }),
        );
        await assertFails(
          updateDoc(doc(db, "departments/SALES"), { nameEn: "Tampered" }),
        );
        await assertFails(deleteDoc(doc(db, "departments/SALES")));

        // Roles: create, update, delete must all fail
        await assertFails(
          setDoc(doc(db, "roles/SUPER_ADMIN"), {
            roleId: "SUPER_ADMIN",
            code: "SUPER_ADMIN",
            nameAr: "مدير خارق",
            nameEn: "Super Admin",
            scope: "ALL",
            isActive: true,
          }),
        );
        await assertFails(
          updateDoc(doc(db, "roles/BRANCH_ANALYST"), { scope: "ALL" }),
        );
        await assertFails(deleteDoc(doc(db, "roles/BRANCH_ANALYST")));
      }
    });
  });

  describe("procedures collection", () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const firestore = context.firestore();
        await setDoc(doc(firestore, "procedures/PROC_PUBLISHED"), {
          procedureId: "PROC_PUBLISHED",
          code: "PROC_PUBLISHED",
          departmentId: "HR",
          category: "HR",
          titleAr: "طلب إجازة",
          titleEn: "Leave Request",
          status: "Published",
          schemaVersion: 1,
          fields: [],
          approvalSteps: [],
        });
        await setDoc(doc(firestore, "procedures/PROC_DRAFT"), {
          procedureId: "PROC_DRAFT",
          code: "PROC_DRAFT",
          departmentId: "HR",
          category: "HR",
          titleAr: "مسودة إجراء",
          titleEn: "Draft Procedure",
          status: "Draft",
          schemaVersion: 1,
          fields: [],
          approvalSteps: [],
        });
        await setDoc(doc(firestore, "procedures/PROC_ARCHIVED"), {
          procedureId: "PROC_ARCHIVED",
          code: "PROC_ARCHIVED",
          departmentId: "HR",
          category: "HR",
          titleAr: "إجراء مؤرشف",
          titleEn: "Archived Procedure",
          status: "Archived",
          schemaVersion: 1,
          fields: [],
          approvalSteps: [],
        });
      });
    });

    it("allows regular authenticated users to read Published procedures only and denies Draft/Archived", async () => {
      const repDb = testEnv
        .authenticatedContext("rep-1", {
          role: "REP",
          branchId: "branch-1",
          allowedRegionNos: ["101"],
        })
        .firestore();

      await assertSucceeds(getDoc(doc(repDb, "procedures/PROC_PUBLISHED")));
      const publishedSnap = await assertSucceeds(
        getDocs(
          query(
            collection(repDb, "procedures"),
            where("status", "==", "Published"),
          ),
        ),
      );
      expect(publishedSnap.docs.map((d) => d.id)).toEqual(["PROC_PUBLISHED"]);

      await assertFails(getDoc(doc(repDb, "procedures/PROC_DRAFT")));
      await assertFails(getDoc(doc(repDb, "procedures/PROC_ARCHIVED")));
      await assertFails(getDocs(collection(repDb, "procedures")));
    });

    it("allows ADMIN and users with canManageProcedures claim to read Draft, Published, and Archived procedures", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const procManagerDb = testEnv
        .authenticatedContext("pm-1", {
          role: "SUPERVISOR",
          branchId: "branch-1",
          canManageProcedures: true,
        })
        .firestore();

      for (const db of [adminDb, procManagerDb]) {
        await assertSucceeds(getDoc(doc(db, "procedures/PROC_DRAFT")));
        await assertSucceeds(getDoc(doc(db, "procedures/PROC_PUBLISHED")));
        await assertSucceeds(getDoc(doc(db, "procedures/PROC_ARCHIVED")));
        const allSnap = await assertSucceeds(
          getDocs(collection(db, "procedures")),
        );
        expect(allSnap.docs.map((d) => d.id).sort()).toEqual([
          "PROC_ARCHIVED",
          "PROC_DRAFT",
          "PROC_PUBLISHED",
        ]);
      }
    });

    it("denies unauthenticated users from reading procedures", async () => {
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(getDoc(doc(unauthDb, "procedures/PROC_PUBLISHED")));
      await assertFails(
        getDocs(
          query(
            collection(unauthDb, "procedures"),
            where("status", "==", "Published"),
          ),
        ),
      );
    });

    it("denies direct client writes (create, update, delete) to procedures even by ADMIN or procedure managers", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const procManagerDb = testEnv
        .authenticatedContext("pm-1", {
          role: "SUPERVISOR",
          canManageProcedures: true,
        })
        .firestore();
      const repDb = testEnv
        .authenticatedContext("rep-1", { role: "REP" })
        .firestore();

      for (const db of [adminDb, procManagerDb, repDb]) {
        await assertFails(
          setDoc(doc(db, "procedures/PROC_NEW"), {
            procedureId: "PROC_NEW",
            code: "PROC_NEW",
            titleAr: "جديد",
            titleEn: "New",
            status: "Draft",
          }),
        );
        await assertFails(
          updateDoc(doc(db, "procedures/PROC_PUBLISHED"), {
            status: "Archived",
          }),
        );
        await assertFails(deleteDoc(doc(db, "procedures/PROC_DRAFT")));
      }
    });
  });

  describe("workflowInstances collection", () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const firestore = context.firestore();
        await setDoc(doc(firestore, "workflowInstances/WF-SALES-1"), {
          instanceId: "WF-SALES-1",
          referenceNo: "LEAVE-2026-000001",
          procedureId: "PROC_PUBLISHED",
          departmentId: "SALES",
          branchId: "branch-1",
          requesterId: "rep-1",
          status: "PendingApproval",
          currentApproverIds: ["approver-1"],
          participantIds: ["rep-1", "past-approver-1", "approver-1"],
        });
        await setDoc(doc(firestore, "workflowInstances/WF-HR-1"), {
          instanceId: "WF-HR-1",
          referenceNo: "HR-2026-000002",
          procedureId: "PROC_PUBLISHED",
          departmentId: "HR",
          branchId: "branch-2",
          requesterId: "rep-2",
          status: "PendingApproval",
          currentApproverIds: ["hr-approver-1"],
          participantIds: ["rep-2", "hr-approver-1"],
        });
        await setDoc(doc(firestore, "workflowInstances/WF-NODEPT-1"), {
          instanceId: "WF-NODEPT-1",
          referenceNo: "GEN-2026-000003",
          procedureId: "PROC_PUBLISHED",
          departmentId: null,
          branchId: "branch-1",
          requesterId: "rep-2",
          status: "PendingApproval",
          currentApproverIds: ["approver-2"],
          participantIds: ["rep-2", "approver-2"],
        });
      });
    });

    it("allows requester, current approver, and participant to read their workflow instances and denies unrelated users", async () => {
      const requesterDb = testEnv
        .authenticatedContext("rep-1", { role: "REP", departmentId: "SALES" })
        .firestore();
      const approverDb = testEnv
        .authenticatedContext("approver-1", {
          role: "REP",
          departmentId: "FINANCE",
        })
        .firestore();
      const participantDb = testEnv
        .authenticatedContext("past-approver-1", {
          role: "REP",
          departmentId: "FINANCE",
        })
        .firestore();
      const unrelatedDb = testEnv
        .authenticatedContext("rep-unrelated", {
          role: "REP",
          departmentId: "SALES",
          canApprove: false,
        })
        .firestore();

      // Direct getDoc succeeds for requester, current approver, and historical participant
      await assertSucceeds(
        getDoc(doc(requesterDb, "workflowInstances/WF-SALES-1")),
      );
      await assertSucceeds(
        getDoc(doc(approverDb, "workflowInstances/WF-SALES-1")),
      );
      await assertSucceeds(
        getDoc(doc(participantDb, "workflowInstances/WF-SALES-1")),
      );

      // Scoped queries align with rules
      const requesterQuery = await assertSucceeds(
        getDocs(
          query(
            collection(requesterDb, "workflowInstances"),
            where("requesterId", "==", "rep-1"),
          ),
        ),
      );
      expect(requesterQuery.docs.map((d) => d.id)).toEqual(["WF-SALES-1"]);

      const approverQuery = await assertSucceeds(
        getDocs(
          query(
            collection(approverDb, "workflowInstances"),
            where("currentApproverIds", "array-contains", "approver-1"),
            where("status", "==", "PendingApproval"),
          ),
        ),
      );
      expect(approverQuery.docs.map((d) => d.id)).toEqual(["WF-SALES-1"]);

      const participantQuery = await assertSucceeds(
        getDocs(
          query(
            collection(participantDb, "workflowInstances"),
            where("participantIds", "array-contains", "past-approver-1"),
          ),
        ),
      );
      expect(participantQuery.docs.map((d) => d.id)).toEqual(["WF-SALES-1"]);

      // Unrelated users (even in the same department without supervisor/canApprove) are denied
      await assertFails(
        getDoc(doc(unrelatedDb, "workflowInstances/WF-SALES-1")),
      );
      await assertFails(getDocs(collection(unrelatedDb, "workflowInstances")));
      await assertFails(getDoc(doc(requesterDb, "workflowInstances/WF-HR-1")));
    });

    it("allows ADMIN and users with canViewAllDepartments to read all workflow instances", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const execDb = testEnv
        .authenticatedContext("exec-1", {
          role: "REP",
          canViewAllDepartments: true,
        })
        .firestore();

      for (const db of [adminDb, execDb]) {
        await assertSucceeds(getDoc(doc(db, "workflowInstances/WF-SALES-1")));
        await assertSucceeds(getDoc(doc(db, "workflowInstances/WF-HR-1")));
        const allSnap = await assertSucceeds(
          getDocs(collection(db, "workflowInstances")),
        );
        expect(allSnap.docs.map((d) => d.id).sort()).toEqual([
          "WF-HR-1",
          "WF-NODEPT-1",
          "WF-SALES-1",
        ]);
      }
    });

    it("allows same-department supervisors and approvers to read department workflow instances only", async () => {
      const salesSupervisorDb = testEnv
        .authenticatedContext("sup-sales", {
          role: "SUPERVISOR",
          departmentId: "SALES",
        })
        .firestore();
      const salesApproverDb = testEnv
        .authenticatedContext("dept-approver-sales", {
          role: "REP",
          departmentId: "SALES",
          canApprove: true,
        })
        .firestore();
      const nullDeptSupervisorDb = testEnv
        .authenticatedContext("sup-nodept", {
          role: "SUPERVISOR",
          departmentId: null,
        })
        .firestore();

      for (const db of [salesSupervisorDb, salesApproverDb]) {
        await assertSucceeds(getDoc(doc(db, "workflowInstances/WF-SALES-1")));
        const deptSnap = await assertSucceeds(
          getDocs(
            query(
              collection(db, "workflowInstances"),
              where("departmentId", "==", "SALES"),
              where("status", "==", "PendingApproval"),
            ),
          ),
        );
        expect(deptSnap.docs.map((d) => d.id)).toEqual(["WF-SALES-1"]);

        // Other departments and null-department instances are denied
        await assertFails(getDoc(doc(db, "workflowInstances/WF-HR-1")));
        await assertFails(getDoc(doc(db, "workflowInstances/WF-NODEPT-1")));
      }

      // Supervisor with departmentId: null must NOT match instance with departmentId: null
      await assertFails(
        getDoc(doc(nullDeptSupervisorDb, "workflowInstances/WF-NODEPT-1")),
      );
    });

    it("denies unauthenticated users from reading workflowInstances", async () => {
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(getDoc(doc(unauthDb, "workflowInstances/WF-SALES-1")));
      await assertFails(getDocs(collection(unauthDb, "workflowInstances")));
    });

    it("denies direct client writes (create, update, delete) to workflowInstances even by ADMIN", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const requesterDb = testEnv
        .authenticatedContext("rep-1", { role: "REP", departmentId: "SALES" })
        .firestore();
      const approverDb = testEnv
        .authenticatedContext("approver-1", {
          role: "SUPERVISOR",
          departmentId: "SALES",
          canApprove: true,
        })
        .firestore();

      for (const db of [adminDb, requesterDb, approverDb]) {
        await assertFails(
          setDoc(doc(db, "workflowInstances/WF-FORGED"), {
            instanceId: "WF-FORGED",
            requesterId: "rep-1",
            status: "Approved",
          }),
        );
        await assertFails(
          updateDoc(doc(db, "workflowInstances/WF-SALES-1"), {
            status: "Approved",
          }),
        );
        await assertFails(deleteDoc(doc(db, "workflowInstances/WF-SALES-1")));
      }
    });
  });
});

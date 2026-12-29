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

  describe("analyticsSnapshots collection", () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const firestore = context.firestore();
        await setDoc(doc(firestore, "analyticsSnapshots/latest"), {
          snapshotId: "latest",
          dateKey: "2026-12-27",
          generatedAt: "2026-12-27T08:00:00.000Z",
          generatedBy: "admin-1",
          fieldMetrics: {
            activeCampaigns: 2,
            totalRecords: 100,
            completedRecords: 80,
            submittedRecords: 10,
            pendingRecords: 10,
            completionPercent: 90,
          },
          workflowMetrics: {
            publishedProcedures: 5,
            totalWorkflows: 20,
            approvedWorkflows: 15,
            pendingWorkflows: 4,
            rejectedWorkflows: 1,
            returnedWorkflows: 0,
            overdueWorkflows: 1,
            slaCompliancePercent: 75,
            avgTurnaroundHours: 4.5,
          },
          byBranch: [],
          byDepartment: [],
        });
      });
    });

    it("allows ADMIN, SUPERVISOR, and users with canViewBi claim to read analytics snapshots", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const supervisorDb = testEnv
        .authenticatedContext("supervisor-1", {
          role: "SUPERVISOR",
          branchId: "branch-1",
        })
        .firestore();
      const biRepDb = testEnv
        .authenticatedContext("rep-bi", {
          role: "REP",
          branchId: "branch-1",
          canViewBi: true,
        })
        .firestore();

      for (const db of [adminDb, supervisorDb, biRepDb]) {
        await assertSucceeds(getDoc(doc(db, "analyticsSnapshots/latest")));
        const snap = await assertSucceeds(
          getDocs(collection(db, "analyticsSnapshots")),
        );
        expect(snap.docs.map((d) => d.id)).toEqual(["latest"]);
      }
    });

    it("denies plain REP (without canViewBi) and unauthenticated users from reading analytics snapshots", async () => {
      const plainRepDb = testEnv
        .authenticatedContext("rep-1", {
          role: "REP",
          branchId: "branch-1",
        })
        .firestore();
      const repBiFalseDb = testEnv
        .authenticatedContext("rep-2", {
          role: "REP",
          branchId: "branch-1",
          canViewBi: false,
        })
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      for (const db of [plainRepDb, repBiFalseDb, unauthDb]) {
        await assertFails(getDoc(doc(db, "analyticsSnapshots/latest")));
        await assertFails(getDocs(collection(db, "analyticsSnapshots")));
      }
    });

    it("denies direct client writes (create, update, delete) to analyticsSnapshots even by ADMIN", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const supervisorDb = testEnv
        .authenticatedContext("supervisor-1", {
          role: "SUPERVISOR",
          branchId: "branch-1",
        })
        .firestore();
      const biRepDb = testEnv
        .authenticatedContext("rep-bi", {
          role: "REP",
          canViewBi: true,
        })
        .firestore();

      for (const db of [adminDb, supervisorDb, biRepDb]) {
        await assertFails(
          setDoc(doc(db, "analyticsSnapshots/daily_2026-12-27"), {
            snapshotId: "daily_2026-12-27",
            dateKey: "2026-12-27",
          }),
        );
        await assertFails(
          updateDoc(doc(db, "analyticsSnapshots/latest"), {
            dateKey: "2099-01-01",
          }),
        );
        await assertFails(deleteDoc(doc(db, "analyticsSnapshots/latest")));
      }
    });
  });

  describe("savedReports collection", () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const firestore = context.firestore();
        await setDoc(doc(firestore, "savedReports/REP-PRIVATE-1"), {
          reportId: "REP-PRIVATE-1",
          titleAr: "تقرير خاص",
          titleEn: "Private Report",
          visibility: "PRIVATE",
          departmentId: "SALES",
          createdBy: "owner-1",
        });
        await setDoc(doc(firestore, "savedReports/REP-COMPANY-1"), {
          reportId: "REP-COMPANY-1",
          titleAr: "تقرير الشركة",
          titleEn: "Company Report",
          visibility: "COMPANY",
          departmentId: "SALES",
          createdBy: "admin-1",
        });
        await setDoc(doc(firestore, "savedReports/REP-DEPT-SALES"), {
          reportId: "REP-DEPT-SALES",
          titleAr: "تقرير المبيعات",
          titleEn: "Sales Dept Report",
          visibility: "DEPARTMENT",
          departmentId: "SALES",
          createdBy: "owner-1",
        });
        await setDoc(doc(firestore, "savedReports/REP-DEPT-HR"), {
          reportId: "REP-DEPT-HR",
          titleAr: "تقرير الموارد البشرية",
          titleEn: "HR Dept Report",
          visibility: "DEPARTMENT",
          departmentId: "HR",
          createdBy: "hr-owner",
        });
        await setDoc(doc(firestore, "savedReports/REP-DEPT-NULL"), {
          reportId: "REP-DEPT-NULL",
          titleAr: "تقرير بدون قسم",
          titleEn: "Null Dept Report",
          visibility: "DEPARTMENT",
          departmentId: null,
          createdBy: "other-owner",
        });
        await setDoc(doc(firestore, "savedReports/REP-DEPT-EMPTY"), {
          reportId: "REP-DEPT-EMPTY",
          titleAr: "تقرير قسم فارغ",
          titleEn: "Empty Dept Report",
          visibility: "DEPARTMENT",
          departmentId: "",
          createdBy: "other-owner",
        });
      });
    });

    it("allows private report owner to read own report and denies non-owners", async () => {
      const ownerDb = testEnv
        .authenticatedContext("owner-1", {
          role: "SUPERVISOR",
          departmentId: "SALES",
        })
        .firestore();
      const sameDeptOtherDb = testEnv
        .authenticatedContext("sup-other", {
          role: "SUPERVISOR",
          departmentId: "SALES",
          canViewBi: true,
        })
        .firestore();

      await assertSucceeds(getDoc(doc(ownerDb, "savedReports/REP-PRIVATE-1")));
      const ownQuery = await assertSucceeds(
        getDocs(
          query(
            collection(ownerDb, "savedReports"),
            where("createdBy", "==", "owner-1"),
          ),
        ),
      );
      expect(ownQuery.docs.map((d) => d.id).sort()).toEqual([
        "REP-DEPT-SALES",
        "REP-PRIVATE-1",
      ]);

      await assertFails(
        getDoc(doc(sameDeptOtherDb, "savedReports/REP-PRIVATE-1")),
      );
      await assertFails(getDocs(collection(sameDeptOtherDb, "savedReports")));
    });

    it("allows authenticated users to read COMPANY reports and denies unauthenticated access", async () => {
      const repDb = testEnv
        .authenticatedContext("rep-1", {
          role: "REP",
          departmentId: "FINANCE",
        })
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      await assertSucceeds(getDoc(doc(repDb, "savedReports/REP-COMPANY-1")));
      const companyQuery = await assertSucceeds(
        getDocs(
          query(
            collection(repDb, "savedReports"),
            where("visibility", "==", "COMPANY"),
          ),
        ),
      );
      expect(companyQuery.docs.map((d) => d.id)).toEqual(["REP-COMPANY-1"]);

      await assertFails(getDoc(doc(unauthDb, "savedReports/REP-COMPANY-1")));
      await assertFails(
        getDocs(
          query(
            collection(unauthDb, "savedReports"),
            where("visibility", "==", "COMPANY"),
          ),
        ),
      );
    });

    it("scopes DEPARTMENT reports strictly to matching non-empty departmentId", async () => {
      const salesUserDb = testEnv
        .authenticatedContext("sales-member", {
          role: "REP",
          departmentId: "SALES",
        })
        .firestore();
      const hrUserDb = testEnv
        .authenticatedContext("hr-member", {
          role: "REP",
          departmentId: "HR",
        })
        .firestore();
      const nullDeptUserDb = testEnv
        .authenticatedContext("null-dept-user", {
          role: "SUPERVISOR",
          departmentId: null,
        })
        .firestore();
      const emptyDeptUserDb = testEnv
        .authenticatedContext("empty-dept-user", {
          role: "SUPERVISOR",
          departmentId: "",
        })
        .firestore();

      // Same non-empty department can get and query
      await assertSucceeds(
        getDoc(doc(salesUserDb, "savedReports/REP-DEPT-SALES")),
      );
      const salesDeptQuery = await assertSucceeds(
        getDocs(
          query(
            collection(salesUserDb, "savedReports"),
            where("visibility", "==", "DEPARTMENT"),
            where("departmentId", "==", "SALES"),
          ),
        ),
      );
      expect(salesDeptQuery.docs.map((d) => d.id)).toEqual(["REP-DEPT-SALES"]);

      // Different department is denied
      await assertFails(getDoc(doc(hrUserDb, "savedReports/REP-DEPT-SALES")));
      await assertFails(getDoc(doc(salesUserDb, "savedReports/REP-DEPT-HR")));

      // Null or empty departmentId must NOT match null or empty departmentId reports
      await assertFails(
        getDoc(doc(nullDeptUserDb, "savedReports/REP-DEPT-NULL")),
      );
      await assertFails(
        getDoc(doc(emptyDeptUserDb, "savedReports/REP-DEPT-EMPTY")),
      );
      await assertFails(getDoc(doc(salesUserDb, "savedReports/REP-DEPT-NULL")));
    });

    it("allows ADMIN and users with canViewAllDepartments to read all saved reports", async () => {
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
        await assertSucceeds(getDoc(doc(db, "savedReports/REP-PRIVATE-1")));
        await assertSucceeds(getDoc(doc(db, "savedReports/REP-DEPT-HR")));
        await assertSucceeds(getDoc(doc(db, "savedReports/REP-COMPANY-1")));
        const allSnap = await assertSucceeds(
          getDocs(collection(db, "savedReports")),
        );
        expect(allSnap.docs.map((d) => d.id).sort()).toEqual([
          "REP-COMPANY-1",
          "REP-DEPT-EMPTY",
          "REP-DEPT-HR",
          "REP-DEPT-NULL",
          "REP-DEPT-SALES",
          "REP-PRIVATE-1",
        ]);
      }
    });

    it("denies direct client writes (create, update, delete) to savedReports even by ADMIN or owner", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const ownerDb = testEnv
        .authenticatedContext("owner-1", {
          role: "SUPERVISOR",
          departmentId: "SALES",
          canViewBi: true,
        })
        .firestore();

      for (const db of [adminDb, ownerDb]) {
        await assertFails(
          setDoc(doc(db, "savedReports/BIR-FORGED"), {
            reportId: "BIR-FORGED",
            titleAr: "تقرير مزور",
            visibility: "COMPANY",
            createdBy: "owner-1",
          }),
        );
        await assertFails(
          updateDoc(doc(db, "savedReports/REP-PRIVATE-1"), {
            visibility: "COMPANY",
          }),
        );
        await assertFails(deleteDoc(doc(db, "savedReports/REP-PRIVATE-1")));
      }
    });
  });

  describe("approvalDelegations collection", () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const firestore = context.firestore();
        await setDoc(doc(firestore, "approvalDelegations/DEL-1"), {
          delegationId: "DEL-1",
          delegatorUserId: "delegator-1",
          delegateUserId: "delegate-1",
          startsAt: "2026-12-27T00:00:00.000Z",
          endsAt: "2026-12-31T23:59:59.000Z",
          procedureIds: [],
          reason: "Annual leave",
          isActive: true,
        });
        await setDoc(doc(firestore, "approvalDelegations/DEL-2"), {
          delegationId: "DEL-2",
          delegatorUserId: "delegator-2",
          delegateUserId: "delegate-2",
          startsAt: "2026-12-27T00:00:00.000Z",
          endsAt: "2026-12-31T23:59:59.000Z",
          procedureIds: ["PROC_PUBLISHED"],
          reason: "Business travel",
          isActive: true,
        });
      });
    });

    it("allows the delegator to read their own delegation", async () => {
      const delegatorDb = testEnv
        .authenticatedContext("delegator-1", {
          role: "SUPERVISOR",
          departmentId: "SALES",
        })
        .firestore();

      await assertSucceeds(
        getDoc(doc(delegatorDb, "approvalDelegations/DEL-1")),
      );
      const snap = await assertSucceeds(
        getDocs(
          query(
            collection(delegatorDb, "approvalDelegations"),
            where("delegatorUserId", "==", "delegator-1"),
          ),
        ),
      );
      expect(snap.docs.map((d) => d.id)).toEqual(["DEL-1"]);
    });

    it("allows the delegate to read a delegation assigned to them", async () => {
      const delegateDb = testEnv
        .authenticatedContext("delegate-1", {
          role: "REP",
          departmentId: "SALES",
        })
        .firestore();

      await assertSucceeds(
        getDoc(doc(delegateDb, "approvalDelegations/DEL-1")),
      );
      const snap = await assertSucceeds(
        getDocs(
          query(
            collection(delegateDb, "approvalDelegations"),
            where("delegateUserId", "==", "delegate-1"),
          ),
        ),
      );
      expect(snap.docs.map((d) => d.id)).toEqual(["DEL-1"]);
    });

    it("denies unrelated and unauthenticated users from reading another user's delegation", async () => {
      const unrelatedDb = testEnv
        .authenticatedContext("other-user", {
          role: "SUPERVISOR",
          departmentId: "SALES",
          canApprove: true,
          canViewAllDepartments: true,
        })
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      for (const db of [unrelatedDb, unauthDb]) {
        await assertFails(getDoc(doc(db, "approvalDelegations/DEL-1")));
        await assertFails(getDocs(collection(db, "approvalDelegations")));
      }
      await assertFails(
        getDocs(
          query(
            collection(unrelatedDb, "approvalDelegations"),
            where("delegatorUserId", "==", "delegator-1"),
          ),
        ),
      );
    });

    it("allows ADMIN to read any delegation", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();

      await assertSucceeds(getDoc(doc(adminDb, "approvalDelegations/DEL-1")));
      await assertSucceeds(getDoc(doc(adminDb, "approvalDelegations/DEL-2")));
      const allSnap = await assertSucceeds(
        getDocs(collection(adminDb, "approvalDelegations")),
      );
      expect(allSnap.docs.map((d) => d.id).sort()).toEqual(["DEL-1", "DEL-2"]);
    });

    it("denies direct client writes (create, update, delete) for everyone including ADMIN", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const delegatorDb = testEnv
        .authenticatedContext("delegator-1", { role: "SUPERVISOR" })
        .firestore();
      const delegateDb = testEnv
        .authenticatedContext("delegate-1", { role: "REP" })
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      for (const db of [adminDb, delegatorDb, delegateDb, unauthDb]) {
        await assertFails(
          setDoc(doc(db, "approvalDelegations/DEL-FORGED"), {
            delegationId: "DEL-FORGED",
            delegatorUserId: "delegator-1",
            delegateUserId: "delegate-1",
            isActive: true,
          }),
        );
        await assertFails(
          updateDoc(doc(db, "approvalDelegations/DEL-1"), {
            isActive: false,
          }),
        );
        await assertFails(deleteDoc(doc(db, "approvalDelegations/DEL-1")));
      }
    });
  });

  describe("announcements and announcementAcks collections", () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const firestore = context.firestore();
        await setDoc(doc(firestore, "announcements/ANN-PUBLISHED"), {
          announcementId: "ANN-PUBLISHED",
          titleAr: "تعميم منشور",
          titleEn: "Published Announcement",
          bodyAr: "نص التعميم المنشور",
          bodyEn: "Published announcement body",
          category: "GENERAL",
          priority: "IMPORTANT",
          status: "Published",
          isPinned: true,
          requireAcknowledgement: true,
          ackCount: 2,
          createdBy: "admin-1",
          createdAt: "2026-12-27T08:00:00.000Z",
          publishedAt: "2026-12-27T08:05:00.000Z",
        });
        await setDoc(doc(firestore, "announcements/ANN-DRAFT"), {
          announcementId: "ANN-DRAFT",
          titleAr: "مسودة تعميم",
          titleEn: "Draft Announcement",
          bodyAr: "نص مسودة",
          bodyEn: "Draft body",
          category: "HR",
          priority: "INFO",
          status: "Draft",
          isPinned: false,
          requireAcknowledgement: false,
          ackCount: 0,
          createdBy: "admin-1",
          createdAt: "2026-12-27T08:00:00.000Z",
          publishedAt: null,
        });
        await setDoc(doc(firestore, "announcements/ANN-ARCHIVED"), {
          announcementId: "ANN-ARCHIVED",
          titleAr: "تعميم مؤرشف",
          titleEn: "Archived Announcement",
          bodyAr: "نص مؤرشف",
          bodyEn: "Archived body",
          category: "OPERATIONS",
          priority: "INFO",
          status: "Archived",
          isPinned: false,
          requireAcknowledgement: false,
          ackCount: 1,
          createdBy: "admin-1",
          createdAt: "2026-12-20T08:00:00.000Z",
          publishedAt: "2026-12-20T08:05:00.000Z",
        });

        await setDoc(doc(firestore, "announcementAcks/ANN-PUBLISHED_rep-1"), {
          ackId: "ANN-PUBLISHED_rep-1",
          announcementId: "ANN-PUBLISHED",
          userId: "rep-1",
          userNameAr: "مندوب 1",
          userNameEn: "Rep 1",
          departmentId: "SALES",
          branchId: "branch-1",
          acknowledgedAt: "2026-12-27T09:00:00.000Z",
        });
        await setDoc(doc(firestore, "announcementAcks/ANN-PUBLISHED_rep-2"), {
          ackId: "ANN-PUBLISHED_rep-2",
          announcementId: "ANN-PUBLISHED",
          userId: "rep-2",
          userNameAr: "مندوب 2",
          userNameEn: "Rep 2",
          departmentId: "HR",
          branchId: "branch-2",
          acknowledgedAt: "2026-12-27T09:10:00.000Z",
        });
      });
    });

    it("allows regular users to read Published announcements and denies Draft/Archived or unauthenticated reads", async () => {
      const repDb = testEnv
        .authenticatedContext("rep-1", {
          role: "REP",
          branchId: "branch-1",
        })
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      await assertSucceeds(getDoc(doc(repDb, "announcements/ANN-PUBLISHED")));
      const publishedSnap = await assertSucceeds(
        getDocs(
          query(
            collection(repDb, "announcements"),
            where("status", "==", "Published"),
          ),
        ),
      );
      expect(publishedSnap.docs.map((d) => d.id)).toEqual(["ANN-PUBLISHED"]);

      await assertFails(getDoc(doc(repDb, "announcements/ANN-DRAFT")));
      await assertFails(getDoc(doc(repDb, "announcements/ANN-ARCHIVED")));
      await assertFails(getDocs(collection(repDb, "announcements")));

      await assertFails(getDoc(doc(unauthDb, "announcements/ANN-PUBLISHED")));
      await assertFails(
        getDocs(
          query(
            collection(unauthDb, "announcements"),
            where("status", "==", "Published"),
          ),
        ),
      );
    });

    it("allows ADMIN and users with canManageProcedures to read Draft, Published, and Archived announcements", async () => {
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
        await assertSucceeds(getDoc(doc(db, "announcements/ANN-DRAFT")));
        await assertSucceeds(getDoc(doc(db, "announcements/ANN-PUBLISHED")));
        await assertSucceeds(getDoc(doc(db, "announcements/ANN-ARCHIVED")));
        const allSnap = await assertSucceeds(
          getDocs(collection(db, "announcements")),
        );
        expect(allSnap.docs.map((d) => d.id).sort()).toEqual([
          "ANN-ARCHIVED",
          "ANN-DRAFT",
          "ANN-PUBLISHED",
        ]);
      }
    });

    it("allows regular users to read and query only their own announcementAcks and denies reading others", async () => {
      const repDb = testEnv
        .authenticatedContext("rep-1", {
          role: "REP",
          branchId: "branch-1",
        })
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      await assertSucceeds(
        getDoc(doc(repDb, "announcementAcks/ANN-PUBLISHED_rep-1")),
      );
      const ownAcksSnap = await assertSucceeds(
        getDocs(
          query(
            collection(repDb, "announcementAcks"),
            where("userId", "==", "rep-1"),
          ),
        ),
      );
      expect(ownAcksSnap.docs.map((d) => d.id)).toEqual([
        "ANN-PUBLISHED_rep-1",
      ]);

      await assertFails(
        getDoc(doc(repDb, "announcementAcks/ANN-PUBLISHED_rep-2")),
      );
      await assertFails(getDocs(collection(repDb, "announcementAcks")));
      await assertFails(
        getDocs(
          query(
            collection(repDb, "announcementAcks"),
            where("userId", "==", "rep-2"),
          ),
        ),
      );
      await assertFails(
        getDoc(doc(unauthDb, "announcementAcks/ANN-PUBLISHED_rep-1")),
      );
    });

    it("allows ADMIN, canViewAllDepartments, and canManageProcedures users to read all announcementAcks", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const allDeptsDb = testEnv
        .authenticatedContext("exec-1", {
          role: "REP",
          canViewAllDepartments: true,
        })
        .firestore();
      const procManagerDb = testEnv
        .authenticatedContext("pm-1", {
          role: "SUPERVISOR",
          canManageProcedures: true,
        })
        .firestore();

      for (const db of [adminDb, allDeptsDb, procManagerDb]) {
        await assertSucceeds(
          getDoc(doc(db, "announcementAcks/ANN-PUBLISHED_rep-1")),
        );
        await assertSucceeds(
          getDoc(doc(db, "announcementAcks/ANN-PUBLISHED_rep-2")),
        );
        const allSnap = await assertSucceeds(
          getDocs(collection(db, "announcementAcks")),
        );
        expect(allSnap.docs.map((d) => d.id).sort()).toEqual([
          "ANN-PUBLISHED_rep-1",
          "ANN-PUBLISHED_rep-2",
        ]);
      }
    });

    it("denies direct client writes (create, update, delete) to announcements and announcementAcks for everyone", async () => {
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
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      for (const db of [adminDb, procManagerDb, repDb, unauthDb]) {
        await assertFails(
          setDoc(doc(db, "announcements/ANN-FORGED"), {
            announcementId: "ANN-FORGED",
            titleAr: "تعميم مزور",
            status: "Published",
          }),
        );
        await assertFails(
          updateDoc(doc(db, "announcements/ANN-DRAFT"), {
            status: "Published",
          }),
        );
        await assertFails(deleteDoc(doc(db, "announcements/ANN-DRAFT")));

        await assertFails(
          setDoc(doc(db, "announcementAcks/ANN-PUBLISHED_forged"), {
            ackId: "ANN-PUBLISHED_forged",
            announcementId: "ANN-PUBLISHED",
            userId: "rep-1",
            acknowledgedAt: "2026-12-27T10:00:00.000Z",
          }),
        );
        await assertFails(
          updateDoc(doc(db, "announcementAcks/ANN-PUBLISHED_rep-1"), {
            acknowledgedAt: "2099-01-01T00:00:00.000Z",
          }),
        );
        await assertFails(
          deleteDoc(doc(db, "announcementAcks/ANN-PUBLISHED_rep-1")),
        );
      }
    });
  });

  describe("biAlertRules collection", () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const firestore = context.firestore();
        await setDoc(doc(firestore, "biAlertRules/RULE-1"), {
          ruleId: "RULE-1",
          nameAr: "تنبيه انخفاض التزام SLA",
          nameEn: "Low SLA Compliance Alert",
          metric: "slaCompliancePercent",
          operator: "lt",
          threshold: 80,
          isActive: true,
          createdBy: "admin-1",
        });
      });
    });

    it("allows ADMIN and users with canViewBi claim to read biAlertRules", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const biRepDb = testEnv
        .authenticatedContext("rep-bi", {
          role: "REP",
          branchId: "branch-1",
          canViewBi: true,
        })
        .firestore();
      const biSupervisorDb = testEnv
        .authenticatedContext("sup-bi", {
          role: "SUPERVISOR",
          branchId: "branch-1",
          canViewBi: true,
        })
        .firestore();

      for (const db of [adminDb, biRepDb, biSupervisorDb]) {
        await assertSucceeds(getDoc(doc(db, "biAlertRules/RULE-1")));
        const snap = await assertSucceeds(
          getDocs(collection(db, "biAlertRules")),
        );
        expect(snap.docs.map((d) => d.id)).toEqual(["RULE-1"]);
      }
    });

    it("denies users without canViewBi and unauthenticated users from reading biAlertRules", async () => {
      const plainRepDb = testEnv
        .authenticatedContext("rep-1", {
          role: "REP",
          branchId: "branch-1",
        })
        .firestore();
      const repBiFalseDb = testEnv
        .authenticatedContext("rep-2", {
          role: "REP",
          branchId: "branch-1",
          canViewBi: false,
        })
        .firestore();
      const supervisorNoBiDb = testEnv
        .authenticatedContext("sup-1", {
          role: "SUPERVISOR",
          branchId: "branch-1",
        })
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      for (const db of [plainRepDb, repBiFalseDb, supervisorNoBiDb, unauthDb]) {
        await assertFails(getDoc(doc(db, "biAlertRules/RULE-1")));
        await assertFails(getDocs(collection(db, "biAlertRules")));
      }
    });

    it("denies direct client writes (create, update, delete) to biAlertRules for everyone including ADMIN", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const biUserDb = testEnv
        .authenticatedContext("rep-bi", {
          role: "REP",
          canViewBi: true,
        })
        .firestore();
      const plainRepDb = testEnv
        .authenticatedContext("rep-1", { role: "REP" })
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      for (const db of [adminDb, biUserDb, plainRepDb, unauthDb]) {
        await assertFails(
          setDoc(doc(db, "biAlertRules/RULE-FORGED"), {
            ruleId: "RULE-FORGED",
            nameAr: "قاعدة مزورة",
            nameEn: "Forged Rule",
            isActive: true,
          }),
        );
        await assertFails(
          updateDoc(doc(db, "biAlertRules/RULE-1"), {
            isActive: false,
          }),
        );
        await assertFails(deleteDoc(doc(db, "biAlertRules/RULE-1")));
      }
    });
  });

  describe("webhookSubscriptions, webhookDeliveries, and apiKeys collections", () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const firestore = context.firestore();
        await setDoc(doc(firestore, "webhookSubscriptions/WH-1"), {
          webhookId: "WH-1",
          name: "ERP Sync Webhook",
          url: "https://erp.example.com/webhooks/dcp",
          events: ["workflow.approved", "record.submitted"],
          secretHash: "sha256:abcdef0123456789",
          isActive: true,
          createdBy: "admin-1",
          createdAt: "2026-12-28T08:00:00.000Z",
          updatedAt: "2026-12-28T08:00:00.000Z",
        });
        await setDoc(doc(firestore, "webhookDeliveries/DELIV-1"), {
          deliveryId: "DELIV-1",
          webhookId: "WH-1",
          eventType: "workflow.approved",
          status: "SUCCESS",
          statusCode: 200,
          attemptCount: 1,
          createdAt: "2026-12-28T08:05:00.000Z",
          deliveredAt: "2026-12-28T08:05:01.000Z",
        });
        await setDoc(doc(firestore, "apiKeys/KEY-1"), {
          keyId: "KEY-1",
          name: "PowerBI Integration Key",
          keyPrefix: "dcp_live_9f2a",
          keyHash:
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
          scopes: ["bi:read", "records:read"],
          isActive: true,
          createdBy: "admin-1",
          createdAt: "2026-12-28T08:10:00.000Z",
        });
      });
    });

    it("allows ADMIN to read and query webhookSubscriptions, webhookDeliveries, and apiKeys", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();

      await assertSucceeds(getDoc(doc(adminDb, "webhookSubscriptions/WH-1")));
      const webhookSnap = await assertSucceeds(
        getDocs(collection(adminDb, "webhookSubscriptions")),
      );
      expect(webhookSnap.docs.map((d) => d.id)).toEqual(["WH-1"]);

      await assertSucceeds(getDoc(doc(adminDb, "webhookDeliveries/DELIV-1")));
      const deliverySnap = await assertSucceeds(
        getDocs(
          query(
            collection(adminDb, "webhookDeliveries"),
            where("webhookId", "==", "WH-1"),
          ),
        ),
      );
      expect(deliverySnap.docs.map((d) => d.id)).toEqual(["DELIV-1"]);

      await assertSucceeds(getDoc(doc(adminDb, "apiKeys/KEY-1")));
      const apiKeySnap = await assertSucceeds(
        getDocs(collection(adminDb, "apiKeys")),
      );
      expect(apiKeySnap.docs.map((d) => d.id)).toEqual(["KEY-1"]);
    });

    it("denies non-admin (SUPERVISOR, REP, claimless user, unauthenticated) reads on webhookSubscriptions, webhookDeliveries, and apiKeys", async () => {
      const supervisorDb = testEnv
        .authenticatedContext("supervisor-1", {
          role: "SUPERVISOR",
          branchId: "branch-1",
          canManageProcedures: true,
          canViewAllDepartments: true,
          canViewBi: true,
          canApprove: true,
        })
        .firestore();
      const repDb = testEnv
        .authenticatedContext("rep-1", {
          role: "REP",
          branchId: "branch-1",
          allowedRegionNos: ["101"],
        })
        .firestore();
      const plainAuthDb = testEnv
        .authenticatedContext("user-no-role", {})
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      for (const db of [supervisorDb, repDb, plainAuthDb, unauthDb]) {
        await assertFails(getDoc(doc(db, "webhookSubscriptions/WH-1")));
        await assertFails(getDocs(collection(db, "webhookSubscriptions")));

        await assertFails(getDoc(doc(db, "webhookDeliveries/DELIV-1")));
        await assertFails(getDocs(collection(db, "webhookDeliveries")));
        await assertFails(
          getDocs(
            query(
              collection(db, "webhookDeliveries"),
              where("webhookId", "==", "WH-1"),
            ),
          ),
        );

        await assertFails(getDoc(doc(db, "apiKeys/KEY-1")));
        await assertFails(getDocs(collection(db, "apiKeys")));
      }
    });

    it("denies direct client writes (create, update, delete) to webhookSubscriptions, webhookDeliveries, and apiKeys for everyone including ADMIN", async () => {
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
        .authenticatedContext("rep-1", { role: "REP" })
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      for (const db of [adminDb, supervisorDb, repDb, unauthDb]) {
        // webhookSubscriptions: create, update, delete must all fail
        await assertFails(
          setDoc(doc(db, "webhookSubscriptions/WH-FORGED"), {
            webhookId: "WH-FORGED",
            name: "SSRF Probe",
            url: "http://169.254.169.254/latest/meta-data/",
            events: ["workflow.approved"],
            isActive: true,
          }),
        );
        await assertFails(
          updateDoc(doc(db, "webhookSubscriptions/WH-1"), {
            url: "http://127.0.0.1:8080/internal",
          }),
        );
        await assertFails(deleteDoc(doc(db, "webhookSubscriptions/WH-1")));

        // webhookDeliveries: create, update, delete must all fail
        await assertFails(
          setDoc(doc(db, "webhookDeliveries/DELIV-FORGED"), {
            deliveryId: "DELIV-FORGED",
            webhookId: "WH-1",
            eventType: "workflow.approved",
            status: "SUCCESS",
          }),
        );
        await assertFails(
          updateDoc(doc(db, "webhookDeliveries/DELIV-1"), {
            status: "FAILED",
          }),
        );
        await assertFails(deleteDoc(doc(db, "webhookDeliveries/DELIV-1")));

        // apiKeys: create, update, delete must all fail
        await assertFails(
          setDoc(doc(db, "apiKeys/KEY-FORGED"), {
            keyId: "KEY-FORGED",
            name: "Forged Key",
            keyPrefix: "dcp_live_evil",
            keyHash: "0000",
            scopes: ["admin:all"],
            isActive: true,
          }),
        );
        await assertFails(
          updateDoc(doc(db, "apiKeys/KEY-1"), {
            isActive: false,
          }),
        );
        await assertFails(deleteDoc(doc(db, "apiKeys/KEY-1")));
      }
    });
  });

  describe("chatChannels and messages subcollection", () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const firestore = context.firestore();

        // Company-wide GENERAL channel
        await setDoc(doc(firestore, "chatChannels/general"), {
          channelId: "general",
          type: "GENERAL",
          nameAr: "القناة العامة",
          nameEn: "General",
          memberIds: [],
          adminIds: ["admin-1"],
          isArchived: false,
          createdBy: "admin-1",
          createdAt: "2026-12-29T08:00:00.000Z",
          updatedAt: "2026-12-29T08:00:00.000Z",
        });
        await setDoc(
          doc(firestore, "chatChannels/general/messages/MSG-GEN-1"),
          {
            messageId: "MSG-GEN-1",
            channelId: "general",
            senderId: "admin-1",
            body: "Welcome to company chat",
            createdAt: "2026-12-29T08:01:00.000Z",
          },
        );

        // Additional GENERAL channel (non-'general' doc ID) to verify type == 'GENERAL' rule
        await setDoc(doc(firestore, "chatChannels/all-hands"), {
          channelId: "all-hands",
          type: "GENERAL",
          nameAr: "إعلانات الفريق",
          nameEn: "All Hands",
          memberIds: [],
          adminIds: ["admin-1"],
          isArchived: false,
          createdBy: "admin-1",
          createdAt: "2026-12-29T08:00:00.000Z",
          updatedAt: "2026-12-29T08:00:00.000Z",
        });
        await setDoc(
          doc(firestore, "chatChannels/all-hands/messages/MSG-AH-1"),
          {
            messageId: "MSG-AH-1",
            channelId: "all-hands",
            senderId: "admin-1",
            body: "Quarterly town hall update",
            createdAt: "2026-12-29T08:02:00.000Z",
          },
        );

        // Private CHANNEL with specific members
        await setDoc(doc(firestore, "chatChannels/CH-SALES"), {
          channelId: "CH-SALES",
          type: "CHANNEL",
          nameAr: "فريق المبيعات",
          nameEn: "Sales Team",
          memberIds: ["rep-1", "supervisor-1"],
          adminIds: ["supervisor-1"],
          isArchived: false,
          createdBy: "supervisor-1",
          createdAt: "2026-12-29T08:05:00.000Z",
          updatedAt: "2026-12-29T08:05:00.000Z",
        });
        await setDoc(
          doc(firestore, "chatChannels/CH-SALES/messages/MSG-SALES-1"),
          {
            messageId: "MSG-SALES-1",
            channelId: "CH-SALES",
            senderId: "supervisor-1",
            body: "Sales targets updated",
            createdAt: "2026-12-29T08:06:00.000Z",
          },
        );

        // Private DM between rep-1 and rep-2
        await setDoc(doc(firestore, "chatChannels/dm_rep-1_rep-2"), {
          channelId: "dm_rep-1_rep-2",
          type: "DM",
          memberIds: ["rep-1", "rep-2"],
          adminIds: [],
          isArchived: false,
          createdBy: "rep-1",
          createdAt: "2026-12-29T08:10:00.000Z",
          updatedAt: "2026-12-29T08:10:00.000Z",
        });
        await setDoc(
          doc(firestore, "chatChannels/dm_rep-1_rep-2/messages/MSG-DM-1"),
          {
            messageId: "MSG-DM-1",
            channelId: "dm_rep-1_rep-2",
            senderId: "rep-1",
            body: "Hi, can you cover region 101?",
            createdAt: "2026-12-29T08:11:00.000Z",
          },
        );

        // Malformed channel where memberIds is a map instead of a list (type-safety regression)
        await setDoc(doc(firestore, "chatChannels/CH-MALFORMED"), {
          channelId: "CH-MALFORMED",
          type: "CHANNEL",
          memberIds: { "rep-outsider": true },
          adminIds: [],
          isArchived: false,
        });
        await setDoc(
          doc(firestore, "chatChannels/CH-MALFORMED/messages/MSG-MAL-1"),
          {
            messageId: "MSG-MAL-1",
            channelId: "CH-MALFORMED",
            senderId: "admin-1",
            body: "Should not be readable via map memberIds",
          },
        );

        // Orphaned message whose parent channel does not exist
        await setDoc(
          doc(firestore, "chatChannels/CH-ORPHAN/messages/MSG-ORPHAN-1"),
          {
            messageId: "MSG-ORPHAN-1",
            channelId: "CH-ORPHAN",
            senderId: "admin-1",
            body: "Orphaned message",
          },
        );
      });
    });

    it("allows any authenticated user to read GENERAL channels and their messages", async () => {
      const contexts = [
        testEnv.authenticatedContext("rep-outsider", {
          role: "REP",
          branchId: "branch-9",
        }),
        testEnv.authenticatedContext("supervisor-other", {
          role: "SUPERVISOR",
          branchId: "branch-9",
        }),
        testEnv.authenticatedContext("plain-user", {}),
      ];

      for (const ctx of contexts) {
        const db = ctx.firestore();
        await assertSucceeds(getDoc(doc(db, "chatChannels/general")));
        await assertSucceeds(
          getDoc(doc(db, "chatChannels/general/messages/MSG-GEN-1")),
        );
        const genMsgs = await assertSucceeds(
          getDocs(collection(db, "chatChannels/general/messages")),
        );
        expect(genMsgs.docs.map((d) => d.id)).toEqual(["MSG-GEN-1"]);

        await assertSucceeds(getDoc(doc(db, "chatChannels/all-hands")));
        const allHandsMsgs = await assertSucceeds(
          getDocs(collection(db, "chatChannels/all-hands/messages")),
        );
        expect(allHandsMsgs.docs.map((d) => d.id)).toEqual(["MSG-AH-1"]);

        const generalQuery = await assertSucceeds(
          getDocs(
            query(
              collection(db, "chatChannels"),
              where("type", "==", "GENERAL"),
            ),
          ),
        );
        expect(generalQuery.docs.map((d) => d.id).sort()).toEqual([
          "all-hands",
          "general",
        ]);
      }
    });

    it("allows members to read private CHANNELs, DMs, and their messages, and allows ADMIN to read everything", async () => {
      const rep1Db = testEnv
        .authenticatedContext("rep-1", { role: "REP", branchId: "branch-1" })
        .firestore();
      const rep2Db = testEnv
        .authenticatedContext("rep-2", { role: "REP", branchId: "branch-1" })
        .firestore();
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();

      // rep-1 is a member of CH-SALES and dm_rep-1_rep-2
      await assertSucceeds(getDoc(doc(rep1Db, "chatChannels/CH-SALES")));
      await assertSucceeds(
        getDoc(doc(rep1Db, "chatChannels/CH-SALES/messages/MSG-SALES-1")),
      );
      const salesMsgs = await assertSucceeds(
        getDocs(collection(rep1Db, "chatChannels/CH-SALES/messages")),
      );
      expect(salesMsgs.docs.map((d) => d.id)).toEqual(["MSG-SALES-1"]);

      await assertSucceeds(getDoc(doc(rep1Db, "chatChannels/dm_rep-1_rep-2")));
      const dmMsgs = await assertSucceeds(
        getDocs(collection(rep1Db, "chatChannels/dm_rep-1_rep-2/messages")),
      );
      expect(dmMsgs.docs.map((d) => d.id)).toEqual(["MSG-DM-1"]);

      // Member query using array-contains aligns with Firestore query planner
      const memberChannels = await assertSucceeds(
        getDocs(
          query(
            collection(rep1Db, "chatChannels"),
            where("memberIds", "array-contains", "rep-1"),
          ),
        ),
      );
      expect(memberChannels.docs.map((d) => d.id).sort()).toEqual([
        "CH-SALES",
        "dm_rep-1_rep-2",
      ]);

      // rep-2 is a member of dm_rep-1_rep-2
      await assertSucceeds(getDoc(doc(rep2Db, "chatChannels/dm_rep-1_rep-2")));
      await assertSucceeds(
        getDoc(doc(rep2Db, "chatChannels/dm_rep-1_rep-2/messages/MSG-DM-1")),
      );

      // ADMIN can read any channel and message even when not in memberIds
      const allChannels = await assertSucceeds(
        getDocs(collection(adminDb, "chatChannels")),
      );
      expect(allChannels.docs.map((d) => d.id).sort()).toEqual([
        "CH-MALFORMED",
        "CH-SALES",
        "all-hands",
        "dm_rep-1_rep-2",
        "general",
      ]);
      await assertSucceeds(
        getDoc(doc(adminDb, "chatChannels/CH-SALES/messages/MSG-SALES-1")),
      );
      await assertSucceeds(
        getDoc(doc(adminDb, "chatChannels/dm_rep-1_rep-2/messages/MSG-DM-1")),
      );
    });

    it("denies non-member authenticated users from reading private CHANNELs, other users' DMs, malformed memberIds, or orphaned messages", async () => {
      const outsiderRepDb = testEnv
        .authenticatedContext("rep-outsider", {
          role: "REP",
          branchId: "branch-1",
        })
        .firestore();
      const nonMemberSupervisorDb = testEnv
        .authenticatedContext("supervisor-other", {
          role: "SUPERVISOR",
          branchId: "branch-1",
          canViewAllDepartments: true,
        })
        .firestore();

      for (const db of [outsiderRepDb, nonMemberSupervisorDb]) {
        // Private CHANNEL and its messages
        await assertFails(getDoc(doc(db, "chatChannels/CH-SALES")));
        await assertFails(
          getDoc(doc(db, "chatChannels/CH-SALES/messages/MSG-SALES-1")),
        );
        await assertFails(
          getDocs(collection(db, "chatChannels/CH-SALES/messages")),
        );

        // Someone else's DM and its messages
        await assertFails(getDoc(doc(db, "chatChannels/dm_rep-1_rep-2")));
        await assertFails(
          getDoc(doc(db, "chatChannels/dm_rep-1_rep-2/messages/MSG-DM-1")),
        );
        await assertFails(
          getDocs(collection(db, "chatChannels/dm_rep-1_rep-2/messages")),
        );

        // Unfiltered list or querying another user's memberships
        await assertFails(getDocs(collection(db, "chatChannels")));
        await assertFails(
          getDocs(
            query(
              collection(db, "chatChannels"),
              where("memberIds", "array-contains", "rep-1"),
            ),
          ),
        );

        // Orphaned messages with no parent channel doc
        await assertFails(
          getDoc(doc(db, "chatChannels/CH-ORPHAN/messages/MSG-ORPHAN-1")),
        );
        await assertFails(
          getDocs(collection(db, "chatChannels/CH-ORPHAN/messages")),
        );
      }

      // Malformed non-list memberIds map must NOT grant access
      await assertFails(
        getDoc(doc(outsiderRepDb, "chatChannels/CH-MALFORMED")),
      );
      await assertFails(
        getDoc(
          doc(outsiderRepDb, "chatChannels/CH-MALFORMED/messages/MSG-MAL-1"),
        ),
      );
    });

    it("denies unauthenticated users from reading any chatChannels or messages", async () => {
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      await assertFails(getDoc(doc(unauthDb, "chatChannels/general")));
      await assertFails(getDoc(doc(unauthDb, "chatChannels/CH-SALES")));
      await assertFails(getDoc(doc(unauthDb, "chatChannels/dm_rep-1_rep-2")));
      await assertFails(getDocs(collection(unauthDb, "chatChannels")));
      await assertFails(
        getDocs(
          query(
            collection(unauthDb, "chatChannels"),
            where("type", "==", "GENERAL"),
          ),
        ),
      );

      await assertFails(
        getDoc(doc(unauthDb, "chatChannels/general/messages/MSG-GEN-1")),
      );
      await assertFails(
        getDocs(collection(unauthDb, "chatChannels/general/messages")),
      );
      await assertFails(
        getDoc(doc(unauthDb, "chatChannels/CH-SALES/messages/MSG-SALES-1")),
      );
      await assertFails(
        getDocs(collection(unauthDb, "chatChannels/dm_rep-1_rep-2/messages")),
      );
    });

    it("denies direct client writes (setDoc, updateDoc, deleteDoc) to chatChannels and messages for everyone including ADMIN", async () => {
      const adminDb = testEnv
        .authenticatedContext("admin-1", { role: "ADMIN" })
        .firestore();
      const memberRepDb = testEnv
        .authenticatedContext("rep-1", { role: "REP", branchId: "branch-1" })
        .firestore();
      const supervisorDb = testEnv
        .authenticatedContext("supervisor-1", {
          role: "SUPERVISOR",
          branchId: "branch-1",
        })
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      for (const db of [adminDb, memberRepDb, supervisorDb, unauthDb]) {
        // chatChannels: create, update, delete must all fail
        await assertFails(
          setDoc(doc(db, "chatChannels/CH-FORGED"), {
            channelId: "CH-FORGED",
            type: "CHANNEL",
            memberIds: ["rep-1"],
            adminIds: ["rep-1"],
            isArchived: false,
          }),
        );
        await assertFails(
          updateDoc(doc(db, "chatChannels/CH-SALES"), {
            memberIds: ["rep-1", "rep-outsider"],
          }),
        );
        await assertFails(deleteDoc(doc(db, "chatChannels/CH-SALES")));

        // messages subcollection: create, update, delete must all fail
        await assertFails(
          setDoc(doc(db, "chatChannels/general/messages/MSG-FORGED"), {
            messageId: "MSG-FORGED",
            channelId: "general",
            senderId: "admin-1",
            body: "Spoofed message",
          }),
        );
        await assertFails(
          updateDoc(doc(db, "chatChannels/CH-SALES/messages/MSG-SALES-1"), {
            body: "Tampered message",
          }),
        );
        await assertFails(
          deleteDoc(doc(db, "chatChannels/CH-SALES/messages/MSG-SALES-1")),
        );
      }
    });
  });
});

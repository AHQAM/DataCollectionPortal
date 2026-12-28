import { useEffect } from "react";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { useAuthStore } from "../stores/authStore";
import { useDataStore } from "../stores/dataStore";
import {
  User,
  Branch,
  Region,
  Department,
  CustomRole,
  ProcedureDefinition,
  WorkflowInstance,
  ApprovalDelegation,
  CompanyAnnouncement,
  AnnouncementAcknowledgement,
  SavedBiReport,
  BiAlertRule,
  AnalyticsSnapshot,
  RequestItem,
  RequestField,
  Assignment,
  RecordItem,
  NotificationItem,
  DeviceBinding,
  PasswordResetRequest,
  WebhookSubscription,
  WebhookDelivery,
  ApiKeyRecord,
} from "../types";
import { useUIStore } from "../stores/uiStore";
import { resolveEffectivePermissions } from "../utils/orgPermissions";

export const useFirestoreSync = () => {
  const currentUser = useAuthStore((state) => state.currentUser);
  const roles = useDataStore((state) => state.roles);

  const setUsers = useDataStore((state) => state.setUsers);
  const setRequests = useDataStore((state) => state.setRequests);
  const setFields = useDataStore((state) => state.setFields);
  const setAssignments = useDataStore((state) => state.setAssignments);
  const setRecords = useDataStore((state) => state.setRecords);
  const setRecordResponses = useDataStore((state) => state.setRecordResponses);
  const setBranches = useDataStore((state) => state.setBranches);
  const setRegions = useDataStore((state) => state.setRegions);
  const setDepartments = useDataStore((state) => state.setDepartments);
  const setRoles = useDataStore((state) => state.setRoles);
  const setProcedures = useDataStore((state) => state.setProcedures);
  const setWorkflowInstances = useDataStore(
    (state) => state.setWorkflowInstances,
  );
  const setApprovalDelegations = useDataStore(
    (state) => state.setApprovalDelegations,
  );
  const setAnnouncements = useDataStore((state) => state.setAnnouncements);
  const setAnnouncementAcks = useDataStore(
    (state) => state.setAnnouncementAcks,
  );
  const setSavedReports = useDataStore((state) => state.setSavedReports);
  const setBiAlertRules = useDataStore((state) => state.setBiAlertRules);
  const setAnalyticsSnapshot = useDataStore(
    (state) => state.setAnalyticsSnapshot,
  );
  const setDeviceBindings = useDataStore((state) => state.setDeviceBindings);
  const setPasswordResetRequests = useDataStore(
    (state) => state.setPasswordResetRequests,
  );
  const setWebhookSubscriptions = useDataStore(
    (state) => state.setWebhookSubscriptions,
  );
  const setWebhookDeliveries = useDataStore(
    (state) => state.setWebhookDeliveries,
  );
  const setApiKeys = useDataStore((state) => state.setApiKeys);
  const setNotifications = useUIStore((state) => state.setNotifications);

  useEffect(() => {
    if (!currentUser) {
      setUsers([]);
      setRequests([]);
      setFields([]);
      setAssignments([]);
      setRecords([]);
      setRecordResponses({});
      setNotifications([]);
      setDeviceBindings([]);
      setPasswordResetRequests([]);
      setWebhookSubscriptions([]);
      setWebhookDeliveries([]);
      setApiKeys([]);
      setDepartments([]);
      setRoles([]);
      setProcedures([]);
      setWorkflowInstances([]);
      setSavedReports([]);
      setAnalyticsSnapshot(null);
      return;
    }

    const isAdmin = currentUser.role === "ADMIN";
    const isSupervisor = currentUser.role === "SUPERVISOR";
    const isRep = currentUser.role === "REP";

    const usersQuery = isAdmin
      ? collection(db, "users")
      : query(
          collection(db, "users"),
          where("branchId", "==", currentUser.branchId),
        );

    const requestsCollection = collection(db, "requests");
    const allowedRegionNos = currentUser.allowedRegionNos?.length
      ? Array.from(new Set(currentUser.allowedRegionNos))
      : [currentUser.regionNo];
    const allowedRegionChunks = Array.from(
      { length: Math.ceil(allowedRegionNos.length / 30) },
      (_, index) => allowedRegionNos.slice(index * 30, (index + 1) * 30),
    );
    const requestsQueries = isAdmin
      ? [requestsCollection]
      : isSupervisor
        ? [
            query(
              requestsCollection,
              where("branchId", "==", currentUser.branchId),
            ),
            query(
              requestsCollection,
              where("targetBranches", "array-contains", currentUser.branchId),
            ),
          ]
        : [
            ...allowedRegionChunks.map((regionNos) =>
              query(
                requestsCollection,
                where("targetRegions", "array-contains-any", regionNos),
                where("status", "in", ["Published", "Closed", "Archived"]),
              ),
            ),
            query(
              requestsCollection,
              where("targetRegions", "==", []),
              where("status", "in", ["Published", "Closed", "Archived"]),
            ),
          ];

    const assignmentsQuery = isAdmin
      ? collection(db, "assignments")
      : isSupervisor
        ? query(
            collection(db, "assignments"),
            where("branchId", "==", currentUser.branchId),
          )
        : query(
            collection(db, "assignments"),
            where("userId", "==", currentUser.userId),
          );

    const recordsQuery = isAdmin
      ? collection(db, "records")
      : isSupervisor
        ? query(
            collection(db, "records"),
            where("branchId", "==", currentUser.branchId),
          )
        : query(
            collection(db, "records"),
            where("assignedUserId", "==", currentUser.userId),
          );

    const responsesQuery = isAdmin
      ? collection(db, "responses")
      : isSupervisor
        ? query(
            collection(db, "responses"),
            where("branchId", "==", currentUser.branchId),
          )
        : query(
            collection(db, "responses"),
            where("submittedBy", "==", currentUser.userId),
          );

    const notificationsQuery = isAdmin
      ? collection(db, "notifications")
      : query(
          collection(db, "notifications"),
          where("userId", "==", currentUser.userId),
        );

    const unsubUsers = isRep
      ? onSnapshot(
          doc(db, "users", currentUser.userId),
          (snapshot) => {
            setUsers(snapshot.exists() ? [snapshot.data() as User] : []);
          },
          (error) => console.error("Error listening to users:", error),
        )
      : onSnapshot(
          usersQuery,
          (snapshot) => {
            const firestoreUsers: User[] = [];
            snapshot.forEach((docSnap) =>
              firestoreUsers.push(docSnap.data() as User),
            );
            if (firestoreUsers.length > 0) setUsers(firestoreUsers);
          },
          (error) => console.error("Error listening to users:", error),
        );

    const requestSnapshots = new Map<number, RequestItem[]>();
    const unsubRequests = requestsQueries.map((requestsQuery, index) =>
      onSnapshot(
        requestsQuery,
        (snapshot) => {
          const data: RequestItem[] = [];
          snapshot.forEach((docSnap) =>
            data.push(docSnap.data() as RequestItem),
          );
          requestSnapshots.set(index, data);
          const mergedRequests = new Map<string, RequestItem>();
          requestSnapshots.forEach((requests) =>
            requests.forEach((request) =>
              mergedRequests.set(request.requestId, request),
            ),
          );
          setRequests(Array.from(mergedRequests.values()));
        },
        (error) => console.error("Error listening to requests:", error),
      ),
    );

    const unsubFields = onSnapshot(
      collection(db, "request_fields"),
      (snapshot) => {
        const data: RequestField[] = [];
        snapshot.forEach((docSnap) =>
          data.push(docSnap.data() as RequestField),
        );
        setFields(data);
      },
      (error) => console.error("Error listening to fields:", error),
    );

    const unsubAssignments = onSnapshot(
      assignmentsQuery,
      (snapshot) => {
        const data: Assignment[] = [];
        snapshot.forEach((docSnap) => data.push(docSnap.data() as Assignment));
        setAssignments(data);
      },
      (error) => console.error("Error listening to assignments:", error),
    );

    const unsubRecords = onSnapshot(
      recordsQuery,
      (snapshot) => {
        const data: RecordItem[] = [];
        snapshot.forEach((docSnap) => data.push(docSnap.data() as RecordItem));
        setRecords(data);
      },
      (error) => console.error("Error listening to records:", error),
    );

    const unsubResponses = onSnapshot(
      responsesQuery,
      (snapshot) => {
        const data: Record<string, Record<string, any>> = {};
        snapshot.forEach((docSnap) => {
          const resp = docSnap.data();
          const recordId = resp.recordId || docSnap.id;
          const answers = resp.data || resp.answers;
          if (recordId && answers) {
            data[recordId] = answers;
          }
        });
        setRecordResponses(data);
      },
      (error) => console.error("Error listening to responses:", error),
    );

    const unsubNotifications = onSnapshot(
      notificationsQuery,
      (snapshot) => {
        const data: NotificationItem[] = [];
        snapshot.forEach((docSnap) =>
          data.push(docSnap.data() as NotificationItem),
        );
        setNotifications(
          data.sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          ),
        );
      },
      (error) => console.error("Error listening to notifications:", error),
    );

    const unsubBranches = onSnapshot(
      collection(db, "branches"),
      (snapshot) => {
        const data: Branch[] = [];
        snapshot.forEach((docSnap) => data.push(docSnap.data() as Branch));
        setBranches(data);
      },
      (error) => console.error("Error listening to branches:", error),
    );

    const unsubRegions = onSnapshot(
      collection(db, "regions"),
      (snapshot) => {
        const data: Region[] = [];
        snapshot.forEach((docSnap) => data.push(docSnap.data() as Region));
        setRegions(data);
      },
      (error) => console.error("Error listening to regions:", error),
    );

    const unsubDepartments = onSnapshot(
      collection(db, "departments"),
      (snapshot) => {
        const data: Department[] = [];
        snapshot.forEach((docSnap) => data.push(docSnap.data() as Department));
        setDepartments(data);
      },
      (error) => console.error("Error listening to departments:", error),
    );

    const unsubRoles = onSnapshot(
      collection(db, "roles"),
      (snapshot) => {
        const data: CustomRole[] = [];
        snapshot.forEach((docSnap) => data.push(docSnap.data() as CustomRole));
        setRoles(data);
      },
      (error) => console.error("Error listening to roles:", error),
    );

    const unsubDeviceBindings = isAdmin
      ? onSnapshot(
          collection(db, "deviceBindings"),
          (snapshot) => {
            const data: DeviceBinding[] = [];
            snapshot.forEach((docSnap) =>
              data.push(docSnap.data() as DeviceBinding),
            );
            setDeviceBindings(data);
          },
          (error) => console.error("Error listening to deviceBindings:", error),
        )
      : () => {};

    const unsubPasswordResets = isAdmin
      ? onSnapshot(
          collection(db, "passwordResetRequests"),
          (snapshot) => {
            const data: PasswordResetRequest[] = [];
            snapshot.forEach((docSnap) =>
              data.push(docSnap.data() as PasswordResetRequest),
            );
            setPasswordResetRequests(data);
          },
          (error) =>
            console.error("Error listening to passwordResetRequests:", error),
        )
      : () => {};

    return () => {
      unsubUsers();
      unsubRequests.forEach((unsubscribe) => unsubscribe());
      unsubFields();
      unsubAssignments();
      unsubRecords();
      unsubResponses();
      unsubNotifications();
      unsubBranches();
      unsubRegions();
      unsubDepartments();
      unsubRoles();
      unsubDeviceBindings();
      unsubPasswordResets();
    };
  }, [
    currentUser,
    setAssignments,
    setBranches,
    setDepartments,
    setDeviceBindings,
    setFields,
    setNotifications,
    setPasswordResetRequests,
    setProcedures,
    setRecordResponses,
    setRecords,
    setRegions,
    setRequests,
    setRoles,
    setSavedReports,
    setAnalyticsSnapshot,
    setUsers,
    setWorkflowInstances,
  ]);

  // Dedicated permission-aware listener for Procedures, Workflows & BI collections
  // so custom role grants match Firestore Rules without re-subscribing core collections.
  const effectivePerms = resolveEffectivePermissions(currentUser, roles);
  const canManageProcedures = effectivePerms.canManageProcedures;
  const canViewAllDepartments = effectivePerms.canViewAllDepartments;
  const canApproveDept = effectivePerms.canApprove;
  const canViewBi = effectivePerms.canViewBi;

  useEffect(() => {
    if (!currentUser) return;

    const proceduresQuery = canManageProcedures
      ? collection(db, "procedures")
      : query(collection(db, "procedures"), where("status", "==", "Published"));

    const unsubProcedures = onSnapshot(
      proceduresQuery,
      (snapshot) => {
        const data: ProcedureDefinition[] = [];
        snapshot.forEach((docSnap) =>
          data.push(docSnap.data() as ProcedureDefinition),
        );
        setProcedures(data);
      },
      (error) => console.error("Error listening to procedures:", error),
    );

    const workflowCol = collection(db, "workflowInstances");
    const workflowQueries = canViewAllDepartments
      ? [workflowCol]
      : [
          query(workflowCol, where("requesterId", "==", currentUser.userId)),
          query(
            workflowCol,
            where("participantIds", "array-contains", currentUser.userId),
          ),
          ...(canApproveDept && currentUser.departmentId
            ? [
                query(
                  workflowCol,
                  where("departmentId", "==", currentUser.departmentId),
                ),
              ]
            : []),
        ];

    const workflowSnapshots = new Map<number, WorkflowInstance[]>();
    const unsubWorkflows = workflowQueries.map((wfQuery, idx) =>
      onSnapshot(
        wfQuery,
        (snapshot) => {
          const list: WorkflowInstance[] = [];
          snapshot.forEach((docSnap) =>
            list.push(docSnap.data() as WorkflowInstance),
          );
          workflowSnapshots.set(idx, list);
          const merged = new Map<string, WorkflowInstance>();
          workflowSnapshots.forEach((items) =>
            items.forEach((inst) => merged.set(inst.instanceId, inst)),
          );
          setWorkflowInstances(
            Array.from(merged.values()).sort(
              (a, b) =>
                new Date(b.submittedAt || b.createdAt).getTime() -
                new Date(a.submittedAt || a.createdAt).getTime(),
            ),
          );
        },
        (error) =>
          console.error("Error listening to workflowInstances:", error),
      ),
    );

    const savedReportsCol = collection(db, "savedReports");
    const savedReportQueries = canViewAllDepartments
      ? [savedReportsCol]
      : [
          query(savedReportsCol, where("createdBy", "==", currentUser.userId)),
          query(savedReportsCol, where("visibility", "==", "COMPANY")),
          ...(currentUser.departmentId
            ? [
                query(
                  savedReportsCol,
                  where("visibility", "==", "DEPARTMENT"),
                  where("departmentId", "==", currentUser.departmentId),
                ),
              ]
            : []),
        ];

    const reportSnapshots = new Map<number, SavedBiReport[]>();
    const unsubSavedReports = savedReportQueries.map((repQuery, idx) =>
      onSnapshot(
        repQuery,
        (snapshot) => {
          const list: SavedBiReport[] = [];
          snapshot.forEach((docSnap) =>
            list.push(docSnap.data() as SavedBiReport),
          );
          reportSnapshots.set(idx, list);
          const merged = new Map<string, SavedBiReport>();
          reportSnapshots.forEach((items) =>
            items.forEach((rep) => merged.set(rep.reportId, rep)),
          );
          setSavedReports(Array.from(merged.values()));
        },
        (error) => console.error("Error listening to savedReports:", error),
      ),
    );

    const unsubSnapshot = canViewBi
      ? onSnapshot(
          doc(db, "analyticsSnapshots", "latest"),
          (snap) => {
            setAnalyticsSnapshot(
              snap.exists() ? (snap.data() as AnalyticsSnapshot) : null,
            );
          },
          (error) =>
            console.error("Error listening to analyticsSnapshots:", error),
        )
      : () => {};

    const unsubBiAlerts = canViewBi
      ? onSnapshot(
          collection(db, "biAlertRules"),
          (snapshot) => {
            const list: BiAlertRule[] = [];
            snapshot.forEach((docSnap) =>
              list.push(docSnap.data() as BiAlertRule),
            );
            setBiAlertRules(list);
          },
          (error) => console.error("Error listening to biAlertRules:", error),
        )
      : () => {};

    const delegationsCol = collection(db, "approvalDelegations");
    const delegationQueries =
      currentUser.role === "ADMIN"
        ? [delegationsCol]
        : [
            query(
              delegationsCol,
              where("delegatorUserId", "==", currentUser.userId),
            ),
            query(
              delegationsCol,
              where("delegateUserId", "==", currentUser.userId),
            ),
          ];

    const delegationSnapshots = new Map<number, ApprovalDelegation[]>();
    const unsubDelegations = delegationQueries.map((delQuery, idx) =>
      onSnapshot(
        delQuery,
        (snapshot) => {
          const list: ApprovalDelegation[] = [];
          snapshot.forEach((docSnap) =>
            list.push(docSnap.data() as ApprovalDelegation),
          );
          delegationSnapshots.set(idx, list);
          const merged = new Map<string, ApprovalDelegation>();
          delegationSnapshots.forEach((items) =>
            items.forEach((d) => merged.set(d.delegationId, d)),
          );
          setApprovalDelegations(Array.from(merged.values()));
        },
        (error) =>
          console.error("Error listening to approvalDelegations:", error),
      ),
    );

    const announcementsQuery = canManageProcedures
      ? collection(db, "announcements")
      : query(
          collection(db, "announcements"),
          where("status", "==", "Published"),
        );

    const unsubAnnouncements = onSnapshot(
      announcementsQuery,
      (snapshot) => {
        const list: CompanyAnnouncement[] = [];
        snapshot.forEach((docSnap) =>
          list.push(docSnap.data() as CompanyAnnouncement),
        );
        setAnnouncements(
          list.sort((a, b) => {
            if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
            return (
              Date.parse(b.publishedAt || b.createdAt || "") -
              Date.parse(a.publishedAt || a.createdAt || "")
            );
          }),
        );
      },
      (error) => console.error("Error listening to announcements:", error),
    );

    const acksQuery =
      canManageProcedures || canViewAllDepartments
        ? collection(db, "announcementAcks")
        : query(
            collection(db, "announcementAcks"),
            where("userId", "==", currentUser.userId),
          );

    const unsubAnnouncementAcks = onSnapshot(
      acksQuery,
      (snapshot) => {
        const list: AnnouncementAcknowledgement[] = [];
        snapshot.forEach((docSnap) =>
          list.push(docSnap.data() as AnnouncementAcknowledgement),
        );
        setAnnouncementAcks(list);
      },
      (error) => console.error("Error listening to announcementAcks:", error),
    );

    const isAdminUser = currentUser.role === "ADMIN";
    const unsubWebhooks = isAdminUser
      ? onSnapshot(
          collection(db, "webhookSubscriptions"),
          (snapshot) => {
            const list: WebhookSubscription[] = [];
            snapshot.forEach((docSnap) =>
              list.push(docSnap.data() as WebhookSubscription),
            );
            setWebhookSubscriptions(
              list.sort((a, b) =>
                String(b.createdAt || "").localeCompare(
                  String(a.createdAt || ""),
                ),
              ),
            );
          },
          (error) =>
            console.error("Error listening to webhookSubscriptions:", error),
        )
      : () => {};

    const unsubWebhookDeliveries = isAdminUser
      ? onSnapshot(
          collection(db, "webhookDeliveries"),
          (snapshot) => {
            const list: WebhookDelivery[] = [];
            snapshot.forEach((docSnap) =>
              list.push(docSnap.data() as WebhookDelivery),
            );
            setWebhookDeliveries(
              list
                .sort((a, b) =>
                  String(b.createdAt || "").localeCompare(
                    String(a.createdAt || ""),
                  ),
                )
                .slice(0, 50),
            );
          },
          (error) =>
            console.error("Error listening to webhookDeliveries:", error),
        )
      : () => {};

    const unsubApiKeys = isAdminUser
      ? onSnapshot(
          collection(db, "apiKeys"),
          (snapshot) => {
            const list: ApiKeyRecord[] = [];
            snapshot.forEach((docSnap) =>
              list.push(docSnap.data() as ApiKeyRecord),
            );
            setApiKeys(
              list.sort((a, b) =>
                String(b.createdAt || "").localeCompare(
                  String(a.createdAt || ""),
                ),
              ),
            );
          },
          (error) => console.error("Error listening to apiKeys:", error),
        )
      : () => {};

    return () => {
      unsubProcedures();
      unsubWorkflows.forEach((unsub) => unsub());
      unsubSavedReports.forEach((unsub) => unsub());
      unsubDelegations.forEach((unsub) => unsub());
      unsubAnnouncements();
      unsubAnnouncementAcks();
      unsubSnapshot();
      unsubBiAlerts();
      unsubWebhooks();
      unsubWebhookDeliveries();
      unsubApiKeys();
    };
  }, [
    currentUser,
    canManageProcedures,
    canViewAllDepartments,
    canApproveDept,
    canViewBi,
    setProcedures,
    setWorkflowInstances,
    setApprovalDelegations,
    setAnnouncements,
    setAnnouncementAcks,
    setSavedReports,
    setBiAlertRules,
    setAnalyticsSnapshot,
    setWebhookSubscriptions,
    setWebhookDeliveries,
    setApiKeys,
  ]);
};
